# End-to-End Implementation Plan: Multi-Tenant Private Tuition Management Platform (Mini LMS)

This implementation blueprint defines a production-grade, multi-tenant Mini LMS built on **Next.js (App Router) + TypeScript**, **Tailwind CSS + Shadcn UI**, **PostgreSQL + Prisma ORM**, **Auth.js (NextAuth v5)**, **Cloudflare R2** (S3-compatible object storage with client-side image compression), and **Zod**.

---

## Global Architecture & Engineering Standards

Before executing Phase 0, establish these cross-cutting invariants across the entire codebase:

* **Data Access Layer (DAL) Pattern:** All database reads and writes live inside `src/server/dal/*`. Pages, Route Handlers, and Server Actions never call `prisma` directly without passing through a tenant-scoped DAL helper.
* **Zero Client Trust for Tenant Context:** `teacherId` and `studentId` are always extracted from the verified server session (`auth()`). Any resource ID supplied by the client is checked against ownership relations in the same Prisma query (e.g., `where: { id: examId, teacherId: session.user.id }`).


* **Standardized Action Contract:** Every Server Action returns a discriminated union:
```ts
export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; code: string; message: string; fieldErrors?: Record<string, string[]> };

```


* **Route Topology:**
* Public / Auth: `/`, `/login`, `/login/student-code`, `/onboarding`
* Teacher Portal: `/teacher/*` (strictly requires `role === 'TEACHER'`)
* Student Portal: `/student/*` (strictly requires `role === 'STUDENT'`)
* System / Cron / Webhooks: `/api/auth/[...nextauth]`, `/api/time`, `/api/cron/expire-attempts`





---

## Phase 0: Project Foundation, Infrastructure & Core Tooling

### 1. Phase Goal & Scope

Bootstrap the Next.js App Router repository, configure strict TypeScript, Tailwind CSS, Shadcn UI, PostgreSQL with Prisma ORM, runtime environment validation, and shared utility contracts. This phase creates the clean structural bedrock upon which authentication and all domain features will sit.

### 2. Database Schema Updates

Initialize `prisma/schema.prisma` with the datasource, generator, and a health-check baseline (domain models begin in Phase 1):

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")      // Pooled connection (Neon/Supabase PgBouncer)
  directUrl = env("DIRECT_URL")        // Direct connection for migrations
}

```

### 3. Backend Architecture & APIs / Server Actions

* **Environment Validation (`src/lib/env.ts`):** Validate all server and client environment variables at boot using Zod so misconfigurations fail fast.
```ts
import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  DIRECT_URL: z.string().url(),
  AUTH_SECRET: z.string().min(32),
  AUTH_GOOGLE_ID: z.string().min(1),
  AUTH_GOOGLE_SECRET: z.string().min(1),
  ACCESS_CODE_PEPPER: z.string().min(32),
  R2_ACCOUNT_ID: z.string().min(1),
  R2_ACCESS_KEY_ID: z.string().min(1),
  R2_SECRET_ACCESS_KEY: z.string().min(1),
  R2_BUCKET_NAME: z.string().min(1),
  R2_PUBLIC_BASE_URL: z.string().url(),
  CRON_SECRET: z.string().min(32),
  NEXT_PUBLIC_APP_URL: z.string().url(),
});

export const env = envSchema.parse(process.env);

```


* **Prisma Singleton (`src/lib/prisma.ts`):** Instantiate `PrismaClient` cached on `globalThis` in development to prevent connection pool exhaustion during Hot Module Replacement (HMR).
* **Health & Server Time Endpoint (`GET /api/health`):** Executes `SELECT 1` via Prisma and returns `{ status: "ok", serverTime: new Date().toISOString() }`.
* **Directory Structure:**
```text
src/
├── app/
│   ├── (auth)/
│   ├── (teacher)/teacher/
│   ├── (student)/student/
│   └── api/
├── components/
│   ├── ui/               # Shadcn primitives
│   ├── shared/
│   ├── teacher/
│   └── student/
├── lib/                  # env.ts, prisma.ts, auth.ts, r2.ts, utils.ts
└── server/
    ├── actions/          # Next.js Server Actions grouped by domain
    ├── dal/              # Tenant-scoped data access functions
    └── validators/       # Shared Zod schemas

```



### 4. Frontend UI/UX & Routing

* Install Tailwind CSS and initialize Shadcn UI (`button`, `card`, `input`, `label`, `badge`, `dialog`, `drawer`, `tabs`, `toast`/`sonner`, `skeleton`, `avatar`, `dropdown-menu`, `separator`).
* Configure mobile-first viewport settings and typography (`Inter` via `next/font/google`) in `src/app/layout.tsx`, wrapping children with `<Toaster/>`.
* Build a minimal landing page (`src/app/page.tsx`) with clear dual entry CTAs: **Teacher Sign In** and **Student Portal**.

### 5. Edge Cases & Security Considerations

* **Strict TypeScript:** Enable `"strict": true`, `"noUncheckedIndexedAccess": true` in `tsconfig.json` to eliminate accidental undefined array access (especially critical later in MCQ option indexing).
* **Security Headers (`next.config.ts`):** Configure `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and strict `images.remotePatterns` whitelisting only Google avatars and the configured R2 bucket domain.

### 6. Phase Verification & Acceptance Criteria

* [ ] `npx prisma validate` and `npx prisma db push` succeed against the PostgreSQL instance.
* [ ] `GET /api/health` returns HTTP `200` with valid DB connectivity and ISO timestamp.
* [ ] `npm run build` and `tsc --noEmit` pass with zero errors.
* [ ] Missing any required environment variable throws an immediate, readable Zod error on startup.

---

## Phase 1: Dual Authentication, RBAC & Multi-Tenant Architecture

### 1. Phase Goal & Scope

Implement Auth.js (NextAuth v5) supporting both **Google OAuth** and **Name + 8-Digit Access Code** (no email required). Introduce the core `User`, OAuth account tables, and `TeacherStudent` join table, enforce strict RBAC in Next.js Middleware, and build reusable server-side tenant isolation guards.

### 2. Database Schema Updates

Add the authentication and multi-tenant relational models to `prisma/schema.prisma`:

```prisma
enum Role {
  TEACHER
  STUDENT
}

enum LinkStatus {
  PENDING
  APPROVED
  REJECTED
  ARCHIVED
}

model User {
  id               String    @id @default(cuid())
  name             String
  normalizedName   String?   // Lowercase, single-spaced for access-code login matching
  email            String?   @unique // Nullable for email-less students
  emailVerified    DateTime?
  image            String?
  role             Role?     // Null until Google OAuth user selects role on /onboarding
  teacherCode      String?   @unique // e.g., "TCH-4829" (populated for TEACHER)
  accessCodeDigest String?   @unique // HMAC-SHA256(pepper, 8-digit code) for O(1) lookup
  createdAt        DateTime  @default(now())
  updatedAt        DateTime  @updatedAt

  // Auth.js relations
  accounts Account[]

  // Multi-tenant Teacher <-> Student links
  teacherLinks TeacherStudent[] @relation("TeacherRelation")
  studentLinks TeacherStudent[] @relation("StudentRelation")

  @@index([role])
  @@index([accessCodeDigest])
}

model Account {
  userId            String
  type              String
  provider          String
  providerAccountId String
  refresh_token     String?
  access_token      String?
  expires_at        Int?
  token_type        String?
  scope             String?
  id_token          String?
  session_state     String?

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([provider, providerAccountId])
}

model TeacherStudent {
  id        String     @id @default(cuid())
  teacherId String
  studentId String
  status    LinkStatus @default(PENDING)
  createdBy Role       // TEACHER (direct code) or STUDENT (invite code)
  createdAt DateTime   @default(now())
  updatedAt DateTime   @updatedAt

  teacher User @relation("TeacherRelation", fields: [teacherId], references: [id], onDelete: Cascade)
  student User @relation("StudentRelation", fields: [studentId], references: [id], onDelete: Cascade)

  @@unique([teacherId, studentId])
  @@index([teacherId, status])
  @@index([studentId, status])
}

```

### 3. Backend Architecture & APIs / Server Actions

* **Auth.js v5 Split Configuration (Edge-Compatible):**
* `src/lib/auth.config.ts`: Edge-safe config declaring `Google` provider and `Credentials` stub plus `jwt`/`session` callbacks injecting `user.id`, `user.role`, and `user.teacherCode` into the JWT. Use `session: { strategy: "jwt" }` because Auth.js `Credentials` provider requires JWT sessions and allows fast edge middleware verification without DB hits.
* `src/lib/auth.ts`: Full Node-runtime config attaching `PrismaAdapter(prisma)` and implementing the `Credentials` `authorize()` logic.


* **Name + 8-Digit Access Code Verification:**
```ts
// src/server/validators/auth.ts
export const studentCodeLoginSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(80),
  accessCode: z.string().trim().regex(/^\d{8}$/, "Access code must be 8 digits"),
});

```


* Normalize `name` via `name.trim().toLowerCase().replace(/\s+/g, " ")`.
* Compute `digest = crypto.createHmac("sha256", env.ACCESS_CODE_PEPPER).update(accessCode).digest("hex")`.
* Query `prisma.user.findUnique({ where: { accessCodeDigest: digest } })`.
* Verify `user.role === "STUDENT"` and perform timing-safe comparison on `user.normalizedName === normalizedInputName` (and verify the student has at least one `APPROVED` `TeacherStudent` record so archived/revoked students cannot sign in).


* **Onboarding Server Action (`src/server/actions/onboarding.ts`):**
* `completeOnboarding(role: "TEACHER" | "STUDENT")`: Only allowed when `session.user.role === null`.
* If `TEACHER`, generates a collision-checked `teacherCode` in format `TCH-XXXX` (4 uppercase alphanumeric excluding ambiguous chars `0, O, 1, I`, or 4–6 digits) using a retry loop on `P2002`.
* Updates `User.role` and triggers client-side `update()` on the session JWT.


* **Tenant Isolation & RBAC Guards (`src/server/dal/auth-guards.ts`):**
* `requireTeacher()`: Verifies session exists and `role === "TEACHER"`; returns `{ teacherId, user }` or throws `UnauthorizedError`.
* `requireStudent()`: Verifies session exists and `role === "STUDENT"`; returns `{ studentId, user }`.
* `assertTeacherHasStudent(teacherId: string, studentId: string)`: Queries `TeacherStudent` with `where: { teacherId_studentId: { teacherId, studentId }, status: "APPROVED" }`; throws `ForbiddenError` if missing.


* **Next.js Middleware (`src/middleware.ts`):**
* Runs Auth.js edge wrapper across `/teacher/:path*`, `/student/:path*`, `/onboarding`, `/login/:path*`.
* Unauthenticated users accessing `/teacher/*` or `/student/*` redirect to `/login`.
* Authenticated users with `role === null` redirect to `/onboarding`.
* `TEACHER` hitting `/student/*` redirects to `/teacher/dashboard`; `STUDENT` hitting `/teacher/*` redirects to `/student/dashboard`.



### 4. Frontend UI/UX & Routing

* `/login`: Unified sign-in page with two tabs:
1. **Google Sign-In** (Teachers & Students with email).
2. **Student Access Code** (Name input + 8-digit segmented numeric input optimized for mobile keyboards with `inputMode="numeric"`).


* `/onboarding`: Role selection cards ("I am a Teacher" vs. "I am a Student") shown once to brand-new Google OAuth users.
* **Portal Shells:**
* `src/app/(teacher)/teacher/layout.tsx`: Responsive sidebar (desktop) + bottom/drawer navigation (mobile) with teacher's `teacherCode` copy badge.
* `src/app/(student)/student/layout.tsx`: Clean, distraction-free mobile-first header + bottom navigation bar (Checklist, Exams, Teachers).



### 5. Edge Cases & Security Considerations

* **Brute-Force Protection on 8-Digit Codes:** Enforce rate limiting on Credentials login (e.g., max 5 failed attempts per IP per 15 minutes) to prevent 8-digit code enumeration, and return generic `"Invalid name or access code"` errors without revealing whether the code exists.
* **Stale JWT Role After Onboarding:** Because JWTs cache `role`, call `useSession().update()` immediately after `completeOnboarding` and re-fetch `role` from DB inside the Auth.js `jwt` callback when `trigger === "update"`.
* **Never Store Plaintext Access Codes:** Storing `accessCodeDigest` via HMAC-SHA256 prevents DB leaks from exposing active logins while preserving instant indexed lookups.

### 6. Phase Verification & Acceptance Criteria

* [ ] A new Google user is routed to `/onboarding`, chooses `TEACHER`, receives a unique `TCH-XXXX` code, and lands on `/teacher/dashboard`.
* [ ] A seeded email-less student logs in via Name + 8-digit code (`email === null` in DB) and lands on `/student/dashboard`.
* [ ] Visiting `/teacher/dashboard` as a `STUDENT` redirects immediately to `/student/dashboard` (and direct Server Action calls to teacher actions return `403/FORBIDDEN`).
* [ ] Entering a mismatched name with a valid 8-digit code fails authentication cleanly.

---

## Phase 2: Student Roster, Onboarding Flows & Subject Assignment

### 1. Phase Goal & Scope

Build on Phase 1's `TeacherStudent` join table to complete both multi-tenant student linking workflows (Teacher Invite Code approval flow and Teacher-Generated 8-Digit Student Code flow) and implement teacher-scoped subjects with per-student subject assignments.

### 2. Database Schema Updates

Add `Subject` and `StudentSubject` models to `prisma/schema.prisma`, linking subjects to a specific teacher and assignments directly to `TeacherStudent`:

```prisma
model Subject {
  id        String   @id @default(cuid())
  teacherId String
  name      String
  colorHex  String   @default("#2563EB")
  createdAt DateTime @default(now())

  teacher            User             @relation("TeacherSubjects", fields: [teacherId], references: [id], onDelete: Cascade)
  studentAssignments StudentSubject[]

  @@unique([teacherId, name])
  @@index([teacherId])
}

model StudentSubject {
  id               String   @id @default(cuid())
  teacherStudentId String
  subjectId        String
  assignedAt       DateTime @default(now())

  teacherStudent TeacherStudent @relation(fields: [teacherStudentId], references: [id], onDelete: Cascade)
  subject        Subject        @relation(fields: [subjectId], references: [id], onDelete: Cascade)

  @@unique([teacherStudentId, subjectId])
  @@index([subjectId])
}

```

*(Add `subjects Subject[] @relation("TeacherSubjects")` to `User` and `assignedSubjects StudentSubject[]` to `TeacherStudent`.)*

### 3. Backend Architecture & APIs / Server Actions

* **Zod Schemas (`src/server/validators/roster.ts`):**
* `joinTeacherSchema`: `{ teacherCode: z.string().trim().toUpperCase().regex(/^TCH-[A-Z0-9]{4,6}$/) }`
* `createManagedStudentSchema`: `{ name: z.string().trim().min(2).max(80), subjectIds: z.array(z.string().cuid()).default([]) }`
* `createSubjectSchema`: `{ name: z.string().trim().min(1).max(60), colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/) }`
* `updateStudentSubjectsSchema`: `{ studentId: z.string().cuid(), subjectIds: z.array(z.string().cuid()) }`


* **Student Linking Actions (`src/server/actions/roster.ts`):**
1. `requestJoinTeacher(input)` *(Student)*: Looks up `User` by `teacherCode` (`role === 'TEACHER'`). Upserts `TeacherStudent` with `status: 'PENDING'`, `createdBy: 'STUDENT'`. Blocks re-requesting if already `APPROVED`.
2. `reviewJoinRequest(linkId, decision: 'APPROVED' | 'REJECTED')` *(Teacher)*: Scoped `where: { id: linkId, teacherId }`. Updates `status`.
3. `createStudentWithAccessCode(input)` *(Teacher)*: Inside `prisma.$transaction`:
* Generates cryptographically random 8-digit code (`crypto.randomInt(10_000_000, 100_000_000).toString()`).
* Computes `accessCodeDigest`.
* Creates `User` (`role: 'STUDENT'`, `email: null`, `normalizedName`, `accessCodeDigest`).
* Creates `TeacherStudent` (`status: 'APPROVED'`, `createdBy: 'TEACHER'`).
* Validates all `subjectIds` belong to `teacherId` and inserts `StudentSubject` rows.
* Returns the **plaintext 8-digit code once** in the action response so the teacher can copy/share it.


4. `regenerateStudentAccessCode(studentId)` *(Teacher)*: Verifies the student is linked (`APPROVED`) and is an access-code-managed account (`email === null` or `createdBy === 'TEACHER'`), rotates `accessCodeDigest`, and returns the new 8-digit code once.
5. `archiveStudentLink(studentId)` *(Teacher)*: Sets `TeacherStudent.status = 'ARCHIVED'` (soft removal preserving historical exam/checklist records).


* **Subject Management Actions (`src/server/actions/subjects.ts`):**
* `createSubject`, `updateSubject`, `deleteSubject` (strictly scoped by `teacherId`).
* `syncStudentSubjects({ studentId, subjectIds })`: Verifies `TeacherStudent` is `APPROVED` for `teacherId` and every `subjectId` belongs to `teacherId`. Inside a transaction, deletes removed `StudentSubject` entries and creates newly added ones.



### 4. Frontend UI/UX & Routing

* **Teacher Portal:**
* `/teacher/students`: Tabbed view (**Active Students**, **Pending Requests** with badge count).
* **Invite Banner:** Displays `TCH-XXXX` and one-click copyable invite URL (`/student/join?code=TCH-XXXX`).
* **Add Student Modal:** Name input + subject multi-select checkboxes. Upon submit, displays a **Credentials Handover Card** with student name, 8-digit code, "Copy Login Details" button, and warning that the code is shown once (with regenerate option available later).


* `/teacher/students/[studentId]`: Student detail hub with inline Subject Assignment toggle pills, access-code reset button, and tabs reserved for Checklists (Phase 3) and Exams (Phase 4–5).
* `/teacher/subjects`: Subject catalog CRUD with color picker badges.


* **Student Portal:**
* `/student/join`: Accepts `?code=TCH-XXXX` query param or manual input; shows current pending/approved teachers.
* `/student/dashboard`: Displays a **Teacher Switcher** pill bar (when linked to multiple teachers) and cards for all assigned subjects under the active teacher.



### 5. Edge Cases & Security Considerations

* **Cross-Tenant Subject Injection:** A malicious teacher passing another teacher's `subjectId` into `syncStudentSubjects` must be blocked by checking `const validCount = await prisma.subject.count({ where: { id: { in: subjectIds }, teacherId } }); if (validCount !== subjectIds.length) throw new ForbiddenError();`.
* **Invite Code Collision & Brute Force:** Rate-limit `requestJoinTeacher` per student account (max 10 requests/hour).
* **Multi-Teacher Students:** Because `TeacherStudent` is many-to-many, a Google student can study Math with Teacher A and Physics with Teacher B; all student queries must filter by both `studentId` and the selected `teacherId` (or list grouped by teacher) so data never bleeds across teachers.

### 6. Phase Verification & Acceptance Criteria

* [ ] Teacher A creates subjects "Bangla", "English", "Math"; Teacher B cannot see or assign Teacher A's subjects.
* [ ] Teacher A creates Student 1 ("Arafat") via direct code, assigns Bangla & English, copies the 8-digit code, and Student 1 successfully logs in and sees only Bangla & English.
* [ ] Student 2 logs in with Google, enters Teacher A's code, appears in Teacher A's Pending tab, cannot see Teacher A's data until approved, and gains access immediately upon approval.
* [ ] Student 2 links to both Teacher A and Teacher B and switches cleanly between both teachers' assigned subjects.

---

## Phase 3: Media Pipeline & Daily Study Checklist System

### 1. Phase Goal & Scope

Build a bandwidth-efficient image upload pipeline (client-side compression + presigned Cloudflare R2 uploads) and implement the **Daily Study Checklist** system where teachers publish per-student, per-subject checkable tasks, students mark items done and upload notebook proof photos, and teachers review completion and proofs.

### 2. Database Schema Updates

Add `DailyChecklist`, `ChecklistItem`, and `TaskProofImage` to `prisma/schema.prisma`:

```prisma
model DailyChecklist {
  id        String   @id @default(cuid())
  teacherId String
  studentId String
  subjectId String
  date      DateTime @db.Date // Stored as YYYY-MM-DD (UTC midnight)
  notes     String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  teacher User            @relation("TeacherChecklists", fields: [teacherId], references: [id], onDelete: Cascade)
  student User            @relation("StudentChecklists", fields: [studentId], references: [id], onDelete: Cascade)
  subject Subject         @relation(fields: [subjectId], references: [id], onDelete: Cascade)
  items   ChecklistItem[]

  @@unique([teacherId, studentId, subjectId, date])
  @@index([teacherId, date])
  @@index([studentId, date])
}

model ChecklistItem {
  id              String    @id @default(cuid())
  checklistId     String
  title           String    // e.g., "Chapter 2: 1 MCQ Set, 3 CQs"
  description     String?
  sortOrder       Int       @default(0)
  isCompleted     Boolean   @default(false)
  completedAt     DateTime?
  teacherReviewed Boolean   @default(false)
  teacherFeedback String?
  createdAt       DateTime  @default(now())

  checklist   DailyChecklist   @relation(fields: [checklistId], references: [id], onDelete: Cascade)
  proofImages TaskProofImage[]

  @@index([checklistId, sortOrder])
}

model TaskProofImage {
  id              String   @id @default(cuid())
  checklistItemId String
  objectKey       String   @unique
  url             String
  mimeType        String
  sizeBytes       Int
  uploadedAt      DateTime @default(now())

  checklistItem ChecklistItem @relation(fields: [checklistItemId], references: [id], onDelete: Cascade)

  @@index([checklistItemId])
}

```

### 3. Backend Architecture & APIs / Server Actions

* **Media Storage & Presigned Upload Pipeline (`src/lib/r2.ts` & `src/server/actions/uploads.ts`):**
* Use `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner` configured for Cloudflare R2.
* `createProofUploadUrl({ checklistItemId, mimeType, sizeBytes })` *(Student)*:
* Validates `mimeType` in `["image/jpeg", "image/webp", "image/png"]` and `sizeBytes <= 2 * 1024 * 1024` (2 MB post-compression cap).
* Verifies `ChecklistItem` belongs to a `DailyChecklist` where `studentId === session.user.id` and the `TeacherStudent` link is still `APPROVED`.
* Enforces max 5 proof images per checklist item.
* Generates tenant-scoped key: `tenants/${checklist.teacherId}/students/${studentId}/proofs/${checklistItemId}/${crypto.randomUUID()}.webp`.
* Returns a 120-second `PutObjectCommand` presigned URL with exact `ContentType` and `ContentLength` locked into the signature.


* `confirmProofUpload({ checklistItemId, objectKey, mimeType, sizeBytes })` *(Student)*:
* Verifies `objectKey` matches the expected tenant/student/item prefix, executes a `HeadObjectCommand` against R2 to confirm the file actually exists and matches size, and writes `TaskProofImage` to PostgreSQL.




* **Checklist Actions (`src/server/actions/checklists.ts`):**
* `upsertDailyChecklist({ studentId, subjectId, date, notes, items })` *(Teacher)*:
* Verifies `assertTeacherHasStudent(teacherId, studentId)` and that `subjectId` is assigned to that student.
* Upserts `DailyChecklist` for `(teacherId, studentId, subjectId, date)` and synchronizes `ChecklistItem` records preserving `isCompleted` and `proofImages` for unchanged existing item IDs.


* `toggleChecklistItem({ itemId, isCompleted })` *(Student)*:
* Verifies ownership via nested `where: { id: itemId, checklist: { studentId } }`. Updates `isCompleted` and `completedAt`.


* `reviewChecklistItem({ itemId, teacherReviewed, teacherFeedback })` *(Teacher)*:
* Verifies ownership via `where: { id: itemId, checklist: { teacherId } }`.


* `deleteProofImage({ proofImageId })` *(Student)*:
* Verifies student ownership, deletes R2 object, and removes DB row.





### 4. Frontend UI/UX & Routing

* **Shared Compression Utility (`src/components/shared/ImageUploader.tsx`):**
* Uses `browser-image-compression` client-side before requesting a presigned URL: resizes to max `1600px` longest edge, converts to `image/webp` at quality `0.78`, target `<= 400KB`.
* Displays compression progress, upload progress bar, retry button on flaky mobile networks, and camera capture support (`accept="image/*" capture="environment"` optional toggle alongside gallery pick).


* **Teacher Portal:**
* `/teacher/checklists`: Date picker (defaults to today) + Student filter + Subject filter.
* **Checklist Builder Drawer/Page:** Add multiple task lines quickly (Enter-to-add-row UX), copy yesterday's unfinished items, and view live completion counters (e.g., `3/5 Done • 2 Proofs`).
* **Proof Review Lightbox:** Click any student task with a photo badge to inspect full-resolution zoomable notebook photos, mark as "Verified", and leave optional short feedback.


* **Student Portal:**
* `/student/checklists`: Mobile-first daily agenda grouped by Subject with date navigation (`Yesterday | Today | Tomorrow`).
* Clicking a checkbox triggers an optimistic toggle (`useOptimistic`) applying strikethrough text and a green `"Done"` badge immediately.
* Tapping a task card opens a bottom sheet (`Drawer`) showing teacher instructions, uploaded proof thumbnails, and the **"Upload Notebook Photo"** button.



### 5. Edge Cases & Security Considerations

* **Direct-to-Storage Abuse Prevention:** Locking `ContentLength` and `ContentType` into the R2 presigned signature prevents clients from requesting a URL for a 200KB image and uploading a 500MB binary.
* **Timezone Date Alignment:** Never pass raw `new Date()` from client browsers directly into `@db.Date` without normalizing to a `YYYY-MM-DD` string in the teacher/user's local calendar date (`dateStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)`), converted explicitly via `new Date(`${dateStr}T00:00:00.000Z`)` on the server.
* **Slow Mobile Uploads:** Run compression inside a Web Worker (`useWebWorker: true`) so low-end Android phones do not freeze the UI; show explicit upload states (`Compressing...` -> `Uploading...` -> `Saved`).

### 6. Phase Verification & Acceptance Criteria

* [ ] Teacher assigns a 3-item checklist for Student A in Math for today.
* [ ] Student A sees the checklist on mobile, checks off item 1 (strikethrough + Done persists across page reload), and uploads a 6MB phone photo that compresses to `< 500KB` WebP before hitting R2.
* [ ] Teacher views Student A's checklist, opens the proof image in the lightbox, and marks it reviewed with feedback.
* [ ] Student B attempting to call `toggleChecklistItem` or `createProofUploadUrl` with Student A's `itemId` receives `403 FORBIDDEN`.

---

## Phase 4: Strictly Timed Exam Engine — Core Timer & Written (CQ) Exams

### 1. Phase Goal & Scope

Build the authoritative server-side timed exam engine and deliver **Written (CQ) Exams**. When a student starts an exam, the server persists `startedAt` and `endsAt`, locking the exam room upon expiry and automatically generating a `MISSED_SUBMISSION` teacher notification if the student fails to upload answer sheet photos before time runs out.

### 2. Database Schema Updates

Add `Exam`, `ExamAssignment`, `ExamAttempt`, `WrittenSubmissionImage`, and `Notification` models to `prisma/schema.prisma`:

```prisma
enum ExamType {
  WRITTEN_CQ
  MCQ
}

enum ExamStatus {
  DRAFT
  PUBLISHED
  ARCHIVED
}

enum AttemptStatus {
  IN_PROGRESS
  SUBMITTED
  AUTO_SUBMITTED
  MISSED
}

enum NotificationType {
  MISSED_SUBMISSION
  EXAM_SUBMITTED
  JOIN_REQUEST
}

model Exam {
  id               String     @id @default(cuid())
  teacherId        String
  subjectId        String
  title            String
  topic            String?
  instructions     String?
  type             ExamType
  durationMinutes  Int        // Strictly positive integer (e.g., 5..240)
  totalMarks       Float
  questionPaperUrl String?    // Optional image/PDF for WRITTEN_CQ
  questionPaperKey String?
  status           ExamStatus @default(DRAFT)
  availableFrom    DateTime?
  availableUntil   DateTime?
  createdAt        DateTime   @default(now())
  updatedAt        DateTime   @updatedAt

  teacher     User             @relation("TeacherExams", fields: [teacherId], references: [id], onDelete: Cascade)
  subject     Subject          @relation(fields: [subjectId], references: [id], onDelete: Cascade)
  assignments ExamAssignment[]
  attempts    ExamAttempt[]

  @@index([teacherId, status])
  @@index([subjectId])
}

model ExamAssignment {
  id         String    @id @default(cuid())
  examId     String
  studentId  String
  assignedAt DateTime  @default(now())
  dueAt      DateTime?

  exam    Exam @relation(fields: [examId], references: [id], onDelete: Cascade)
  student User @relation(fields: [studentId], references: [id], onDelete: Cascade)

  @@unique([examId, studentId])
  @@index([studentId])
}

model ExamAttempt {
  id              String        @id @default(cuid())
  examId          String
  studentId       String
  teacherId       String        // Denormalized from Exam for fast tenant-scoped queries
  startedAt       DateTime      @default(now())
  endsAt          DateTime      // startedAt + exam.durationMinutes * 60_000 (Authoritative)
  submittedAt     DateTime?
  status          AttemptStatus @default(IN_PROGRESS)
  score           Float?
  gradedAt        DateTime?
  teacherFeedback String?

  exam          Exam                     @relation(fields: [examId], references: [id], onDelete: Cascade)
  student       User                     @relation(fields: [studentId], references: [id], onDelete: Cascade)
  writtenImages WrittenSubmissionImage[]

  @@unique([examId, studentId]) // One attempt per student per exam
  @@index([teacherId, status])
  @@index([status, endsAt])     // Optimizes expired-attempt sweeper
}

model WrittenSubmissionImage {
  id         String   @id @default(cuid())
  attemptId  String
  objectKey  String   @unique
  url        String
  pageNumber Int
  uploadedAt DateTime @default(now())

  attempt ExamAttempt @relation(fields: [attemptId], references: [id], onDelete: Cascade)

  @@index([attemptId, pageNumber])
}

model Notification {
  id        String           @id @default(cuid())
  userId    String           // Recipient (Teacher)
  type      NotificationType
  title     String
  message   String
  metadata  Json?            // { examId, attemptId, studentId }
  isRead    Boolean          @default(false)
  createdAt DateTime         @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, isRead, createdAt])
}

```

### 3. Backend Architecture & APIs / Server Actions

* **Constants:** `WRITTEN_UPLOAD_GRACE_MS = 15_000` (15-second network grace buffer strictly for confirming an already-started mobile upload; new presigned upload URLs are rejected strictly at `now > attempt.endsAt`).
* **Clock-Skew Sync (`GET /api/time`):** Returns `{ serverNowMs: Date.now() }` with `Cache-Control: no-store`. The exam client computes `clockOffsetMs = serverNowMs - Date.now()` on mount so inaccurate device clocks cannot skew the countdown display.
* **Authoritative Exam Start (`startExamAttempt(examId)`):**
1. Verifies `ExamAssignment` exists for `(examId, studentId)`, `exam.status === 'PUBLISHED'`, and current time is within `availableFrom`/`availableUntil` (if set).
2. Checks if an `ExamAttempt` already exists for `(examId, studentId)`. If yes, returns the existing attempt unchanged (refreshing or switching devices **never** resets `endsAt`).
3. Otherwise computes `startedAt = new Date()` and `endsAt = new Date(startedAt.getTime() + exam.durationMinutes * 60_000)` and inserts `ExamAttempt` (handling concurrent double-click race via `P2002` fallback fetch).


* **Written (CQ) Upload & Submission Actions (`src/server/actions/written-exams.ts`):**
* `createWrittenAnswerUploadUrl({ attemptId, mimeType, sizeBytes })`: Rejects immediately if `attempt.status !== 'IN_PROGRESS'` or `Date.now() > attempt.endsAt.getTime()`.
* `attachWrittenAnswerImage({ attemptId, objectKey, pageNumber })`: Rejects if `Date.now() > attempt.endsAt.getTime() + WRITTEN_UPLOAD_GRACE_MS`. Verifies R2 `HeadObject` and inserts `WrittenSubmissionImage`.
* `submitWrittenExam({ attemptId })`: Rejects if `Date.now() > attempt.endsAt.getTime() + WRITTEN_UPLOAD_GRACE_MS` or if `writtenImages.length === 0`. Transitions `status` to `SUBMITTED`, sets `submittedAt = new Date()`, and creates an `EXAM_SUBMITTED` notification.
* `gradeWrittenAttempt({ attemptId, score, teacherFeedback })` *(Teacher)*: Scoped to `teacherId`, validates `0 <= score <= exam.totalMarks`, sets `score`, `gradedAt`, and `teacherFeedback`.


* **Missed Submission Finalizer (`src/server/dal/exam-finalizer.ts`):**
* `finalizeExpiredAttempt(attemptId: string)`: Runs inside `prisma.$transaction`:
* Atomically guards state using `updateMany({ where: { id: attemptId, status: "IN_PROGRESS", endsAt: { lt: cutoff } } })` — if `count === 0`, exits immediately (idempotent, zero duplicate alerts).
* For `WRITTEN_CQ`: counts `WrittenSubmissionImage`.
* If `count === 0`: sets `status = "MISSED"` and inserts `Notification` with `type: "MISSED_SUBMISSION"`, detailing student name, exam title, and expiry timestamp.
* If `count > 0`: sets `status = "AUTO_SUBMITTED"` so uploaded pages are preserved for grading even if the student ran out of time before clicking "Final Submit".




* **Dual Trigger Strategy:**
1. **Proactive Cron (`POST /api/cron/expire-attempts`):** Protected by `Authorization: Bearer ${env.CRON_SECRET}`, scheduled every 1 minute (Vercel Cron / QStash / GitHub Actions), sweeps up to 100 expired `IN_PROGRESS` attempts.
2. **Lazy Sweep:** Invoked automatically on teacher dashboard load, exam detail load, and student exam room reload when `Date.now() > attempt.endsAt.getTime() + WRITTEN_UPLOAD_GRACE_MS`. Guarantees zero reliance on cron latency.





### 4. Frontend UI/UX & Routing

* **Teacher Portal:**
* `/teacher/exams`: Filterable exam list (Type: CQ/MCQ, Status: Draft/Published) + "Create Exam" button.
* `/teacher/exams/new`: Wizard to create a Written CQ exam (subject, title, topic, duration in minutes, total marks, rich text prompt and/or question paper image upload, student multi-select assignment).
* `/teacher/exams/[examId]`: Live attempt monitor table showing each assigned student's status (`Not Started`, `In Progress`, `Submitted`, `Auto-Submitted`, `Missed`), uploaded page count, and grading drawer where teachers view answer sheets side-by-side and enter marks/feedback.


* **Student Portal:**
* `/student/exams`: Lists Assigned Exams (Pending, In Progress with active timer badge, Completed/Missed).
* `/student/exams/[examId]` (Exam Briefing): Shows rules, duration, total marks, and **"Start Exam"** confirmation dialog warning that the timer cannot be paused.
* `/student/exams/[examId]/room` (Written CQ Exam Room):
* Sticky top bar with authoritative countdown timer (`MM:SS`, turns amber at `< 5 min`, red + pulsing at `< 1 min`), synced via `clockOffsetMs` against `attempt.endsAt`.
* Zoomable question paper viewer + text prompt.
* Answer sheet upload tray with numbered page cards (`Page 1`, `Page 2`...), reorder/delete before submission, and **"Submit Answer Sheet"** button.
* When countdown hits `00:00`: UI immediately disables file inputs and submit buttons, shows a "Time Expired — Locking Exam Room" banner, triggers finalization check, and redirects to the attempt status screen.





### 5. Edge Cases & Security Considerations

* **Device Clock Tampering:** A student setting their phone clock back by 1 hour sees no extra time because the countdown uses `endsAt - (Date.now() + clockOffsetMs)`, and the server enforces `Date.now() > attempt.endsAt` on all mutations.
* **Tab Sleep / Mobile Backgrounding:** Use `endsAt - correctedNow` recalculated on every `requestAnimationFrame` / `setInterval(250ms)` plus a `document.addEventListener("visibilitychange")` listener so waking a locked phone immediately snaps the timer to true remaining time and locks if expired.
* **Concurrent Finalization Race Condition:** If both the 1-minute cron job and the student's browser call finalization at the exact same millisecond, the atomic `updateMany({ where: { id, status: 'IN_PROGRESS' } })` guarantees exactly one `MISSED_SUBMISSION` notification is ever written.

### 6. Phase Verification & Acceptance Criteria

* [ ] Student starts a 2-minute Written CQ exam, refreshes the browser and opens the same URL in a second device/tab: remaining timer is identical and never resets.
* [ ] Student uploads 2 compressed answer sheet photos and clicks Submit before `endsAt`: teacher sees status `SUBMITTED`, views both pages, and assigns `18 / 20`.
* [ ] Second student starts the same 2-minute CQ exam, uploads nothing, and lets the timer expire: UI locks at `00:00`, backend rejects late upload calls with `403 EXAM_EXPIRED`, attempt transitions to `MISSED`, and exactly one `MISSED_SUBMISSION` alert appears on the teacher's dashboard.

---

## Phase 5: MCQ Exam Engine, JSON Ingestion Pipeline & Instant Grading

### 1. Phase Goal & Scope

Extend the Phase 4 timed exam engine to support **MCQ Exams**, featuring a Zod-validated **JSON Ingestion Pipeline** for teachers to bulk-load questions under a subject and topic, strict database-enforced **Single-Select Answer Locking** during the exam, and **Auto-Submit & Instant Grading** with full teacher analytics.

### 2. Database Schema Updates

Add `McqQuestion` and `McqAnswer` to `prisma/schema.prisma` (extending `Exam` and `ExamAttempt`):

```prisma
model McqQuestion {
  id                 String   @id @default(cuid())
  examId             String
  questionText       String
  options            String[] // Strictly 4 strings validated by Zod
  correctOptionIndex Int      // 0, 1, 2, or 3
  marks              Float    @default(1)
  explanation        String?
  sortOrder          Int

  exam    Exam        @relation(fields: [examId], references: [id], onDelete: Cascade)
  answers McqAnswer[]

  @@index([examId, sortOrder])
}

model McqAnswer {
  id                  String   @id @default(cuid())
  attemptId           String
  questionId          String
  selectedOptionIndex Int      // 0, 1, 2, or 3
  isCorrect           Boolean  // Computed server-side upon selection
  answeredAt          DateTime @default(now())

  attempt  ExamAttempt @relation(fields: [attemptId], references: [id], onDelete: Cascade)
  question McqQuestion @relation(fields: [questionId], references: [id], onDelete: Cascade)

  @@unique([attemptId, questionId]) // Hard DB enforcement of Single-Select Lock
  @@index([attemptId])
}

```

*(Add `mcqQuestions McqQuestion[]` to `Exam` and `mcqAnswers McqAnswer[]` to `ExamAttempt`.)*

### 3. Backend Architecture & APIs / Server Actions

* **Zod JSON Ingestion Schema (`src/server/validators/mcq-json.ts`):**
```ts
import { z } from "zod";

export const mcqQuestionInputSchema = z.object({
  question: z.string().trim().min(3, "Question text is required").max(2000),
  options: z
    .tuple([
      z.string().trim().min(1),
      z.string().trim().min(1),
      z.string().trim().min(1),
      z.string().trim().min(1),
    ])
    .refine((opts) => new Set(opts.map((o) => o.toLowerCase())).size === 4, {
      message: "All 4 options must be distinct",
    }),
  correctAnswerIndex: z.number().int().min(0).max(3),
  marks: z.number().positive().max(100).default(1),
  explanation: z.string().trim().max(1000).optional(),
});

export const mcqExamIngestionSchema = z.object({
  subjectId: z.string().cuid(),
  title: z.string().trim().min(3).max(150),
  topic: z.string().trim().min(1).max(120),
  durationMinutes: z.number().int().min(1).max(180),
  studentIds: z.array(z.string().cuid()).min(1, "Assign at least one student"),
  questions: z.array(mcqQuestionInputSchema).min(1).max(200),
});

```


* **JSON Ingestion Action (`ingestMcqExamFromJson`):** *(Teacher)*
1. Verifies `subjectId` belongs to `teacherId` and all `studentIds` are `APPROVED` students of `teacherId`.
2. Parses and validates raw JSON string safely (`try { JSON.parse } catch` -> clean syntax error with line/column feedback; then `mcqExamIngestionSchema.safeParse` -> exact path errors like `questions[4].correctAnswerIndex`).
3. Calculates `totalMarks = questions.reduce((sum, q) => sum + q.marks, 0)`.
4. Inside `prisma.$transaction`: creates `Exam` (`type: "MCQ"`, `status: "PUBLISHED"`), bulk-inserts `McqQuestion` rows via `createMany`, and creates `ExamAssignment` rows.


* **Sanitized Active Attempt Loader (`getActiveMcqAttempt(examId)`):** *(Student)*
* Explicitly uses Prisma `select` that **never** selects `correctOptionIndex` or `explanation` on `McqQuestion`, and **never** selects `isCorrect` on `McqAnswer` while `attempt.status === "IN_PROGRESS"`. Prevents DevTools / network tab answer-key cheating.


* **Single-Select Atomic Answer Action (`lockMcqAnswer({ attemptId, questionId, selectedOptionIndex })`):** *(Student)*
1. Validates `selectedOptionIndex` is an integer `0..3`.
2. Loads `attempt` (verifying `studentId === session.user.id`, `status === "IN_PROGRESS"`, and `Date.now() <= attempt.endsAt.getTime() + 3_000`).
3. Loads `question` verifying `question.examId === attempt.examId`.
4. Inserts `McqAnswer` with server-computed `isCorrect = selectedOptionIndex === question.correctOptionIndex`.
5. Catches Prisma `P2002` (unique constraint violation on `(attemptId, questionId)`) and returns `{ ok: false, code: "ALREADY_LOCKED", message: "Answer is already locked and cannot be changed." }`.
6. Returns only `{ questionId, selectedOptionIndex, locked: true }` — **never** returns `isCorrect` until the exam is finalized.


* **Auto-Submit & Instant Grading Engine (`finalizeMcqAttempt(attemptId, trigger: "MANUAL" | "EXPIRED")`):**
* Extends Phase 4's `exam-finalizer.ts` so both manual finish, timer expiry, and the 1-minute cron job run the exact same grading transaction:
1. Fetches all `McqAnswer` rows joined with `question.marks`.
2. Computes `score = answers.reduce((acc, a) => acc + (a.isCorrect ? a.question.marks : 0), 0)`.
3. Atomically updates `ExamAttempt` (`where: { id: attemptId, status: "IN_PROGRESS" }`) to `status: trigger === "MANUAL" ? "SUBMITTED" : "AUTO_SUBMITTED"`, `score`, `submittedAt: trigger === "MANUAL" ? new Date() : attempt.endsAt`, `gradedAt: new Date()`.
4. Creates an `EXAM_SUBMITTED` notification for the teacher.
5. Returns the full graded result (score, percentage, correct/wrong/unanswered counts, and per-question review with `correctOptionIndex` and `explanation`).





### 4. Frontend UI/UX & Routing

* **Teacher JSON Ingestion Studio (`/teacher/exams/new-mcq`):**
* Metadata header (Subject dropdown, Topic input, Title, Duration, Student assignment checkboxes).
* Dual-mode JSON loader: **Paste JSON Editor** (monospace textarea + "Upload `.json` File" button + "Load Sample Template" button).
* **Live Validation & Preview Pane:** Parses JSON client-side with the exact same Zod schema before submission, highlighting exact invalid question indices and rendering a formatted preview of parsed questions with the correct option highlighted in green.


* **Student MCQ Exam Room (`/student/exams/[examId]/room`):**
* Top sticky bar: Authoritative countdown timer + progress indicator (`14 / 30 Answered`) + question navigator palette (color-coded: unanswered vs. locked).
* Clicking an option immediately sets optimistic locking state (spinner -> locked badge), calls `lockMcqAnswer`, and permanently disables all 4 buttons for that question (`disabled={isLocked}`).
* Bottom controls: Next/Previous navigation and **"Finish & Submit Exam"** button (with confirmation dialog showing unanswered count).
* When timer hits `00:00`: calls `finalizeMcqAttempt(attemptId, "EXPIRED")` automatically, locks all inputs, and transitions straight to the **Instant Result Screen** (`/student/exams/[examId]/result`) showing score, accuracy ring, and question-by-question answer review.


* **Teacher MCQ Analytics (`/teacher/exams/[examId]`):**
* Summary cards: Average Score, Highest/Lowest Score, Completion Rate, Average Time Taken.
* Student scoreboard table + **Question Difficulty Breakdown** (percentage of students who answered each question correctly so the teacher spots weak topics immediately).



### 5. Edge Cases & Security Considerations

* **Answer Key Leakage:** Audit every RSC prop serialization and API response for active MCQ attempts to verify `correctOptionIndex` is stripped prior to `SUBMITTED`/`AUTO_SUBMITTED`.
* **Rapid Double-Click on Two Options:** Clicking Option A and Option B within 50ms could fire two concurrent requests. Client disables the question immediately on pointer down, and the PostgreSQL `@@unique([attemptId, questionId])` constraint guarantees only the first write commits while the second cleanly fails with `ALREADY_LOCKED`.
* **Partial Completion on Timer Expiry:** If a student answers 20 of 30 questions in 20 minutes and loses internet right before `endsAt`, the server-side cron/lazy sweep grades the 20 persisted `McqAnswer` rows automatically—zero answers are lost because every click was persisted atomically.
* **Malformed / Oversized JSON Payload:** Limit uploaded `.json` file size to `512KB` and cap questions at `200` per exam to prevent DoS / memory spikes during Zod validation.

### 6. Phase Verification & Acceptance Criteria

* [ ] Teacher pastes invalid JSON (missing option or `correctAnswerIndex: 4`): UI displays exact Zod field error and blocks submission.
* [ ] Teacher pastes valid 10-question JSON targeted to "Physics — Optics": exam and all 10 questions persist cleanly in DB.
* [ ] Inspecting network payloads during an active student MCQ attempt confirms `correctOptionIndex` and `isCorrect` are absent.
* [ ] Student selects Option B on Question 1, refreshes the page, and attempts to change to Option C via UI and via crafted API replay: UI remains locked and server rejects with `ALREADY_LOCKED`.
* [ ] Student answers 6 of 10 questions and lets timer expire: exam auto-submits, grades the 6 answered items (treating 4 unanswered as 0), displays instant score + review to student, and updates teacher analytics immediately.

---

## Phase 6: Unified Dashboards, Notifications, Security Hardening & Deployment

### 1. Phase Goal & Scope

Tie all prior phases together into cohesive Teacher and Student dashboards, add a real-time-feeling Notification Center (for `MISSED_SUBMISSION`, `JOIN_REQUEST`, and `EXAM_SUBMITTED`), execute security hardening (rate limiting, IDOR audit, orphan media cleanup), and prepare the production deployment pipeline.

### 2. Database Schema Updates

No new core entities required; perform an **index and constraint optimization migration** on `prisma/schema.prisma`:

* Verify composite indexes exist for all hot dashboard queries:
* `DailyChecklist`: `@@index([teacherId, date, studentId])`
* `ExamAttempt`: `@@index([teacherId, status, startedAt])`
* `Notification`: `@@index([userId, isRead, createdAt(sort: Desc)])`


* Add an optional `MediaGarbageQueue` table (or query orphan R2 objects via lifecycle rules) to track failed uploads or deleted proof/answer images for asynchronous cleanup.

### 3. Backend Architecture & APIs / Server Actions

* **Dashboard Aggregators (`src/server/dal/dashboards.ts`):**
* `getTeacherDashboardSummary(teacherId)`: Runs lazy expired-attempt sweep first, then executes parallel `Promise.all` queries for:
1. Today's checklist completion rate across active students.
2. Pending student join requests count.
3. Unread notifications (highlighting `MISSED_SUBMISSION` alerts in red).
4. Active/recent exam attempts awaiting CQ manual grading.


* `getStudentDashboardSummary(studentId, activeTeacherId?)`: Returns today's checklist progress per subject, active/upcoming exams, and latest graded exam scores.


* **Notification Actions (`src/server/actions/notifications.ts`):**
* `markNotificationRead(id)` and `markAllNotificationsRead()` strictly scoped to `where: { userId: session.user.id }`.


* **Rate Limiting Middleware (`src/lib/rate-limit.ts`):**
* Upstash Redis sliding-window limiter (with clean in-memory fallback for local dev) applied to:
* Credentials login (`5 req / 15 min / IP`)
* Invite code join attempts (`10 req / 60 min / user`)
* Presigned upload URL generation (`30 req / 10 min / user`)




* **Scheduled Maintenance Endpoints:**
* `POST /api/cron/expire-attempts`: Every 1 minute (finalizes expired CQ & MCQ exams and dispatches `MISSED_SUBMISSION` alerts).
* `POST /api/cron/cleanup-r2`: Daily job verifying R2 lifecycle rules remove abandoned multipart/unconfirmed uploads older than 24 hours.



### 4. Frontend UI/UX & Routing

* **Teacher Dashboard (`/teacher/dashboard`):**
* KPI strip (Total Active Students, Today's Homework Completion %, Pending CQ Gradings, Unread Missed Submissions).
* **Alert Feed Panel:** Prominent cards for `MISSED_SUBMISSION` with direct link to the student's profile and exam record.
* **Notification Bell** in top bar with unread count badge (polled gently every 60s or revalidated on focus via `router.refresh()`).


* **Student Dashboard (`/student/dashboard`):**
* "Today's Focus" card showing checklist progress bar + CTA to open today's tasks.
* "Active & Upcoming Exams" section with clear duration badges.
* "Recent Results" list linking directly to graded MCQ breakdowns and graded CQ feedback.


* **Empty States & Error Boundaries:**
* Add `loading.tsx` skeletons and `error.tsx` recovery boundaries inside both `(teacher)` and `(student)` route groups so network hiccups never show raw crash screens.



### 5. Edge Cases & Security Considerations

* **Multi-Tenant IDOR Audit Checklist:** Verify every single Server Action and Route Handler against an automated authorization matrix (Teacher A vs. Teacher B's students, subjects, checklists, exams, attempts, and notifications; Student A vs. Student B's checklists, proof uploads, and exam attempts).
* **R2 Bucket Access Policy:** Keep the R2 bucket non-listable (`ListObjects` disabled publicly); use unguessable UUID object keys (or short-lived signed `GetObject` URLs for maximum privacy of student handwritten notebooks and question papers).
* **Database Connection Pooling:** Ensure production `DATABASE_URL` uses Neon/Supabase pooled endpoints with `connection_limit` tuned for serverless functions, and run `prisma migrate deploy` strictly against `DIRECT_URL` during CI/CD.

### 6. Phase Verification & Acceptance Criteria

* [ ] **Automated Unit & Integration Tests (Vitest):**
* Zod validators (valid/invalid MCQ JSON, 8-digit code format, date parsing).
* Tenant isolation DAL tests confirming Teacher B cannot read/mutate Teacher A's resources.
* Concurrent `lockMcqAnswer` test verifying `P2002` single-select lock.
* Concurrent `finalizeExpiredAttempt` test verifying idempotent grading and single `MISSED_SUBMISSION` alert.


* [ ] **End-to-End Tests (Playwright):**
* Full Teacher onboarding -> Student code generation -> Student login -> Checklist completion + image upload -> CQ exam timeout -> `MISSED_SUBMISSION` alert verification.
* Full MCQ JSON ingestion -> Student active exam (verify no answer key in DOM/network) -> Single-select lock -> Auto-submit on expiry -> Teacher analytics check.


* [ ] **Production Readiness:**
* `npm run build` succeeds with zero TypeScript/ESLint warnings.
* Cron job `/api/cron/expire-attempts` verified returning `401` without `CRON_SECRET` and `200` with valid secret.
* Mobile responsiveness verified at `375px` viewport across all student flows (login, checklist toggle, camera upload, MCQ exam room, CQ exam room).



---

## Execution Dependency Summary

| Phase | Core Deliverable | Depends On | Key Architectural Gate |
| --- | --- | --- | --- |
| **Phase 0** | Next.js, Prisma, Shadcn, Zod Env | — | Green build & DB health check |
| **Phase 1** | Dual Auth, RBAC, `TeacherStudent` | Phase 0 | Middleware + HMAC 8-digit login working |
| **Phase 2** | Invite/Direct Flows & Subjects | Phase 1 | Strict cross-tenant subject isolation |
| **Phase 3** | R2 Compression Pipeline & Checklists | Phase 2 | Client WebP compression + signed R2 puts |
| **Phase 4** | Authoritative Timer & Written CQ | Phase 3 | Server `endsAt` lock + `MISSED_SUBMISSION` |
| **Phase 5** | MCQ JSON Ingestion & Auto-Grading | Phase 4 | DB single-select lock + zero answer leakage |
| **Phase 6** | Dashboards, Rate Limits & Deploy | Phase 5 | Full IDOR audit + E2E test suite passing |