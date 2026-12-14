# Project Progress — TuitionLMS

## Current Project Snapshot

- **Project Status:** `COMPLETE`
- **Completed Prompts:** Prompt 1 (Phase 0 — Foundation & Tooling), Prompt 2 (Phase 0 — Design System & Landing Page), Prompt 3 (Phase 1 — Dual Auth, RBAC & Guards), Prompt 4 (Phase 1 — Auth UI & Portal Shells), Prompt 5 (Phase 2 — Roster, Codes & Subjects Backend), Prompt 6 (Phase 2 — Roster, Invite/Direct Flows & Subjects UI), Prompt 7 (Phase 3 — R2 Media & Checklists Backend), Prompt 8 (Phase 3 — Frontend Uploader, Checklists & Lightbox), Prompt 9 (Phase 4 — Timer Engine, Written CQ & Finalizer Backend), Prompt 10 (Phase 4 — Frontend Written CQ & Exam Room), Prompt 11 (Phase 5 — MCQ Ingestion & Grading Backend), Prompt 12 (Phase 5 — Frontend MCQ Studio, Room & Results), Prompt 13 (Phase 6 — Dashboards, Rate Limits & IDOR Audit), Prompt 14 (Phase 6 — Final QA, Tests & Production Readiness)
- **Active Tech / Packages:**
  - Next.js `16.5.1` (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`)
  - React `19.3.1`, React DOM `19.3.1`
  - TypeScript `^5` (`"strict": true`, `"noUncheckedIndexedAccess": true`)
  - Tailwind CSS `4.3.3` + `@tailwindcss/turbopack` `4.3.3` + `tw-animate-css` `^1.4.0`
  - Shadcn UI (`shadcn` `^4.24.1`, `@base-ui/react` `^1.9.0`, `lucide-react` `^1.91.0`, `sonner` `^2.0.8`, `class-variance-authority` `^0.7.1`, `cn` `^0.5.2`, `next-themes` `^0.4.6`)
  - Auth.js (`next-auth@beta`, `@auth/prisma-adapter`) with JWT session strategy
  - Prisma `^6` (`@prisma/client` `6.19.3`, `prisma` `6.19.3`) with PostgreSQL + `tsx` (seed runner)
  - Cloudflare R2 / AWS SDK (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`) + `browser-image-compression`
  - Zod `^4.6.7`
- **Current Prisma Models:** `Role` (`TEACHER`, `STUDENT`), `LinkStatus` (`PENDING`, `APPROVED`, `REJECTED`, `ARCHIVED`), `ExamType` (`WRITTEN_CQ`, `MCQ`), `ExamStatus` (`DRAFT`, `PUBLISHED`, `ARCHIVED`), `AttemptStatus` (`IN_PROGRESS`, `SUBMITTED`, `AUTO_SUBMITTED`, `MISSED`), `NotificationType` (`MISSED_SUBMISSION`, `EXAM_SUBMITTED`, `JOIN_REQUEST`), `User`, `Account`, `TeacherStudent`, `Subject`, `StudentSubject`, `DailyChecklist`, `ChecklistItem`, `TaskProofImage`, `Exam`, `ExamAssignment`, `ExamAttempt`, `WrittenSubmissionImage`, `McqQuestion`, `McqAnswer`, `Notification`
- **Routes Implemented:**
  - `/` (`src/app/page.tsx` — Public landing page with "Teacher Sign In" (`/login`) and "Student Portal" (`/login/student-code`) CTAs plus platform UI previews)
  - `/login` (`src/app/(auth)/login/page.tsx` — Dual-tab sign-in: Google Sign-In + Student 8-Digit Access Code)
  - `/login/student-code` (`src/app/(auth)/login/student-code/page.tsx` — Direct Student Access Code tab)
  - `/onboarding` (`src/app/(auth)/onboarding/page.tsx` — One-time role selection cards wired to `completeOnboarding` + `useSession().update()`)
  - `/teacher/dashboard` (`src/app/(teacher)/teacher/dashboard/page.tsx` — Unified Teacher dashboard with KPI strip, `MISSED_SUBMISSION` alert feed, pending CQ gradings queue, and recent students)
  - `/teacher/students` (`src/app/(teacher)/teacher/students/page.tsx` — Tabbed Active Students & Pending Requests roster, Invite Banner, and Add Student modal with Credentials Handover Card)
  - `/teacher/students/[studentId]` (`src/app/(teacher)/teacher/students/[studentId]/page.tsx` — Student detail hub with inline Subject Assignment pills, Checklists tab, Regenerate Access Code, Archive confirmation, and Phase 4–5 Exams tab)
  - `/teacher/subjects` (`src/app/(teacher)/teacher/subjects/page.tsx` — Subject catalog CRUD with curated accessible color swatches and delete confirmation)
  - `/teacher/checklists` (`src/app/(teacher)/teacher/checklists/page.tsx` — Teacher daily checklist workspace with date picker, student/subject filters, Enter-to-add builder, copy yesterday's unfinished items, and Proof Review Lightbox)
  - `/teacher/exams` (`src/app/(teacher)/teacher/exams/page.tsx` — Filterable exam hub by type/status/subject + Create Written Exam & New MCQ (JSON) CTAs)
  - `/teacher/exams/new` (`src/app/(teacher)/teacher/exams/new/page.tsx` — Written CQ creation wizard with prompt, R2 question paper upload, and student multi-select)
  - `/teacher/exams/new-mcq` (`src/app/(teacher)/teacher/exams/new-mcq/page.tsx` — MCQ JSON Ingestion Studio with metadata controls, monospace JSON editor, `.json` file upload, sample template loader, and live Zod validation + preview pane)
  - `/teacher/exams/[examId]` (`src/app/(teacher)/teacher/exams/[examId]/page.tsx` — Written CQ live attempt monitor + Grading Drawer, or MCQ Analytics with KPI summary cards, student scoreboard, and per-question difficulty breakdown)
  - `/student/dashboard` (`src/app/(student)/student/dashboard/page.tsx` — Unified Student dashboard with Teacher Switcher, "Today's Focus" checklist progress, Active & Upcoming Exams, Recent Results, and Assigned Subjects)
  - `/student/checklists` (`src/app/(student)/student/checklists/page.tsx` — Mobile-first student daily agenda grouped by Subject with `Yesterday | Today | Tomorrow` switcher, `useOptimistic` toggles, task detail `Drawer`, and `ImageUploader`)
  - `/student/exams` (`src/app/(student)/student/exams/page.tsx` — Assigned exams grouped by Active/In Progress, Upcoming, and Completed/Missed with teacher filter)
  - `/student/exams/[examId]` (`src/app/(student)/student/exams/[examId]/page.tsx` — Exam Briefing with rules, Start Exam confirmation dialog, post-attempt score/feedback summary, and link to detailed MCQ results)
  - `/student/exams/[examId]/room` (`src/app/(student)/student/exams/[examId]/room/page.tsx` — Timed Exam Room branching cleanly between Written CQ (`ImageUploader` + page reorder) and MCQ (sticky `AuthoritativeTimer`, collapsible Question Navigator Palette, instant optimistic single-select lock, `00:00` auto-submit))
  - `/student/exams/[examId]/result` (`src/app/(student)/student/exams/[examId]/result/page.tsx` — Instant MCQ Result Screen with score summary card, Correct/Wrong/Skipped counts, filterable review, and per-question explanations)
  - `/student/join` (`src/app/(student)/student/join/page.tsx` — Prefilled `?code=TCH-XXXX` join form and Pending vs. Approved teachers list)
  - `/api/health` (`src/app/api/health/route.ts` — `GET` health check running `SELECT 1` via Prisma)
  - `/api/time` (`src/app/api/time/route.ts` — `GET` authoritative server clock `{ serverNowMs }` with `Cache-Control: no-store`)
  - `/api/cron/expire-attempts` (`src/app/api/cron/expire-attempts/route.ts` — `POST` bearer-protected expired-attempt sweeper)
  - `/api/cron/cleanup-r2` (`src/app/api/cron/cleanup-r2/route.ts` — `POST` bearer-protected daily R2 orphan object cleanup)
  - `/api/auth/[...nextauth]` (`src/app/api/auth/[...nextauth]/route.ts` — Auth.js v5 `GET`/`POST` handlers)
- **Design System & Product Docs:**
  - `PRODUCT.md` — Product truth, users, constraints, and accessibility standards
  - `DESIGN.md` — Locked "Desk & Exam Booklet" EdTech design system tokens, typography, and component rules
  - `src/app/globals.css` — Tailwind v4 `@theme inline` + `:root` / `.dark` semantic CSS variables (`--primary`, `--accent-brand`, `--success`, `--warning`, `--destructive`, `--background`, `--card`, `--border`) and `tabular-nums` / `prefers-reduced-motion` rules
- **Key Shared Utilities:**
  - `src/lib/env.ts` — `env` (Zod-validated runtime environment variables)
  - `src/lib/prisma.ts` — `prisma` (HMR-safe `PrismaClient` singleton)
  - `src/lib/action-result.ts` — `ActionResult<T>`, `actionOk<T>()`, `actionErr()`
  - `src/lib/utils.ts` — `cn` (re-exported from `cn`)
  - `src/lib/access-code.ts` — `computeAccessCodeDigest()`, `timingSafeStringEqual()`, `generateTeacherCode()`, `generateStudentAccessCode()`
  - `src/lib/rate-limit.ts` — `checkRateLimit()`, `consumeRateLimit()`, `clearRateLimit()` (Upstash Redis REST sliding-window with in-memory fallback)
  - `src/lib/subject-colors.ts` — `SUBJECT_COLOR_SWATCHES`, `DEFAULT_SUBJECT_COLOR`, `getSubjectColorLabel()`
  - `src/lib/r2.ts` — `PROOF_UPLOAD_EXPIRES_SECONDS`, `getR2PublicUrl()`, `createPresignedPutObjectUrl()`, `headR2Object()`, `deleteR2Object()`, `listR2ObjectsOlderThan()`
  - `src/lib/date-utils.ts` — `getLocalDateString()`, `isValidDateString()`, `shiftDateString()`, `formatDisplayDate()`
  - `src/components/shared/ImageUploader.tsx` — Reusable compound client-side WebP compressor + presigned R2 uploader
  - `src/components/shared/notification-bell.tsx` — Top-bar Notification Bell with unread badge, 60s/focus refresh, and `markNotificationRead` / `markAllNotificationsRead` actions
  - `src/components/shared/ProofLightbox.tsx` — Reusable compound zoomable lightbox with optional teacher review panel
  - `src/components/student/AuthoritativeTimer.tsx` — Reusable server-synced countdown timer (`clockOffsetMs` via `/api/time`, `visibilitychange` + `250ms` interval, `tabular-nums`, non-color-only urgency cues)
  - `src/lib/auth.config.ts` & `src/lib/auth.ts` — Edge-safe + Node-runtime Auth.js v5 split configuration
  - `src/server/validators/auth.ts` — `studentCodeLoginSchema`, `onboardingRoleSchema`, `normalizeName()`
  - `src/server/validators/roster.ts` — `joinTeacherSchema`, `reviewJoinRequestSchema`, `createManagedStudentSchema`, `studentIdSchema`, `createSubjectSchema`, `updateSubjectSchema`, `subjectIdSchema`, `updateStudentSubjectsSchema`
  - `src/server/validators/checklists.ts` — `ALLOWED_PROOF_MIME_TYPES`, `MAX_PROOF_SIZE_BYTES`, `MAX_PROOFS_PER_ITEM`, `parseUtcDateString()`, `formatUtcDateString()`, `dateStringSchema`, `upsertDailyChecklistSchema`, `toggleChecklistItemSchema`, `reviewChecklistItemSchema`, `createProofUploadUrlSchema`, `confirmProofUploadSchema`, `deleteProofImageSchema`
  - `src/server/validators/exams.ts` — `WRITTEN_UPLOAD_GRACE_MS`, `ALLOWED_WRITTEN_ANSWER_MIME_TYPES`, `ALLOWED_QUESTION_PAPER_MIME_TYPES`, `MAX_WRITTEN_ANSWER_SIZE_BYTES`, `MAX_QUESTION_PAPER_SIZE_BYTES`, `MAX_WRITTEN_PAGES_PER_ATTEMPT`, `createQuestionPaperUploadUrlSchema`, `createWrittenExamSchema`, `updateWrittenExamSchema`, `assignExamStudentsSchema`, `createWrittenAnswerUploadUrlSchema`, `attachWrittenAnswerImageSchema`, `deleteWrittenAnswerImageSchema`, `submitWrittenExamSchema`, `gradeWrittenAttemptSchema`
  - `src/server/validators/mcq-json.ts` — `MAX_MCQ_JSON_BYTES` (512KB), `MAX_MCQ_QUESTIONS` (200), `MCQ_ANSWER_GRACE_MS` (3s), `mcqQuestionInputSchema`, `mcqExamIngestionSchema`, `lockMcqAnswerSchema`, `finalizeMcqAttemptSchema`, `formatZodPath()`, `parseMcqJsonString()`
  - `src/server/actions/onboarding.ts` — `completeOnboarding()`
  - `src/server/actions/roster.ts` — `requestJoinTeacher()`, `reviewJoinRequest()`, `createStudentWithAccessCode()`, `regenerateStudentAccessCode()`, `archiveStudentLink()`
  - `src/server/actions/subjects.ts` — `createSubject()`, `updateSubject()`, `deleteSubject()`, `syncStudentSubjects()`
  - `src/server/actions/uploads.ts` — `createProofUploadUrl()`, `confirmProofUpload()`, `deleteProofImage()`
  - `src/server/actions/checklists.ts` — `upsertDailyChecklist()`, `toggleChecklistItem()`, `reviewChecklistItem()`
  - `src/server/actions/exams.ts` — `createQuestionPaperUploadUrl()`, `createWrittenExam()`, `updateWrittenExam()`, `assignExamStudents()`, `deleteWrittenExam()`, `startExamAttempt()`
  - `src/server/actions/written-exams.ts` — `createWrittenAnswerUploadUrl()`, `attachWrittenAnswerImage()`, `deleteWrittenAnswerImage()`, `reorderWrittenAnswerImages()`, `submitWrittenExam()`, `gradeWrittenAttempt()`
  - `src/server/actions/mcq-exams.ts` — `ingestMcqExamFromJson()`, `lockMcqAnswer()`, `finalizeMcqAttempt()`
  - `src/server/actions/notifications.ts` — `markNotificationRead()`, `markAllNotificationsRead()`
  - `src/server/dal/auth-guards.ts` — `requireTeacher()`, `requireStudent()`, `assertTeacherHasStudent()`, `UnauthorizedError`, `ForbiddenError`
  - `src/server/dal/roster.ts` — `getTeacherRoster()`, `getTeacherStudentDetail()`, `getStudentTeachers()`, `requestTeacherLinkForStudent()`, `reviewJoinRequestForTeacher()`, `createManagedStudentForTeacher()`, `regenerateAccessCodeForTeacherStudent()`, `archiveStudentLinkForTeacher()`
  - `src/server/dal/subjects.ts` — `getTeacherSubjects()`, `assertTeacherOwnsSubjects()`, `createSubjectForTeacher()`, `updateSubjectForTeacher()`, `deleteSubjectForTeacher()`, `syncStudentSubjectsForTeacher()`
  - `src/server/dal/checklists.ts` — `getTeacherChecklists()`, `getStudentChecklists()`, `upsertDailyChecklistForTeacher()`, `toggleChecklistItemForStudent()`, `reviewChecklistItemForTeacher()`, `getOwnedChecklistItemForProofUpload()`, `createProofImageRecord()`, `getOwnedProofImageForStudent()`, `deleteProofImageRecord()`
  - `src/server/dal/exam-finalizer.ts` — `finalizeExpiredAttempt()`, `finalizeMcqAttemptInDal()`, `sweepExpiredAttempts()`
  - `src/server/dal/exams.ts` — `assertTeacherHasApprovedStudents()`, `getTeacherExams()`, `getTeacherExamDetail()`, `getTeacherStudentExamHistory()`, `getTeacherNotifications()`, `getStudentExams()`, `getStudentExamBriefing()`, `getStudentExamRoom()`, `startExamAttemptForStudent()`
  - `src/server/dal/mcq-exams.ts` — `getActiveMcqAttempt()`, `getMcqAttemptResult()`, `getTeacherMcqAnalytics()`
  - `src/server/dal/dashboards.ts` — `getTeacherDashboardSummary()`, `getStudentDashboardSummary()`, `getUserNotificationsSummary()`
  - `src/middleware.ts` — Edge RBAC enforcement for `/teacher/*`, `/student/*`, `/onboarding`, `/login/*`

---

## Prompt 1 — Phase 0 (Foundation & Tooling)

### 1. Files Created / Modified

- **Configuration & Root:**
  - `package.json` — Renamed project to `tution-lms`; installed dependencies & devDependencies.
  - `tsconfig.json` — Enabled `"strict": true` and `"noUncheckedIndexedAccess": true`.
  - `next.config.ts` — Added security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`) and `images.remotePatterns` for `lh3.googleusercontent.com` and `R2_PUBLIC_BASE_URL`.
  - `components.json` — Shadcn UI configuration.
  - `.env.example` — Template of all required environment variables.
  - `.env` — Local development placeholder values (gitignored via `.env*`).
  - `prisma/schema.prisma` — PostgreSQL datasource (`DATABASE_URL` + `DIRECT_URL`) and `prisma-client-js` generator.
- **App & API:**
  - `src/app/layout.tsx` — Configured `Inter` via `next/font/google`, mobile `viewport` export, metadata, and `<Toaster />` from `@/components/ui/sonner`.
  - `src/app/globals.css` — Updated by Shadcn UI initialization.
  - `src/app/api/health/route.ts` — `GET /api/health` executing `prisma.$queryRaw\`SELECT 1\``, returning `200` `{ status: "ok", serverTime }` or `503` `{ status: "error", message, serverTime }`.
- **Directory Structure (with `.gitkeep` placeholders for upcoming phases):**
  - `src/app/(auth)/`
  - `src/app/(teacher)/teacher/`
  - `src/app/(student)/student/`
  - `src/components/shared/`
  - `src/components/teacher/`
  - `src/components/student/`
  - `src/server/actions/`
  - `src/server/dal/`
  - `src/server/validators/`
- **Shadcn UI Primitives (`src/components/ui/`):**
  - `button.tsx`, `card.tsx`, `input.tsx`, `label.tsx`, `badge.tsx`, `dialog.tsx`, `drawer.tsx`, `tabs.tsx`, `sonner.tsx`, `skeleton.tsx`, `avatar.tsx`, `dropdown-menu.tsx`, `separator.tsx`
- **Core Utilities (`src/lib/`):**
  - `src/lib/env.ts`
  - `src/lib/prisma.ts`
  - `src/lib/action-result.ts`
  - `src/lib/utils.ts`

### 2. Installed Packages

- **Dependencies:** `next@16.5.1`, `react@19.3.1`, `react-dom@19.3.1`, `@prisma/client@^6` (`6.19.3`), `zod@^4.6.7`, `@base-ui/react@^1.9.0`, `class-variance-authority@^0.7.1`, `cn@^0.5.2`, `lucide-react@^1.91.0`, `next-themes@^0.4.6`, `shadcn@^4.24.1`, `sonner@^2.0.8`, `tw-animate-css@^1.4.0`
- **DevDependencies:** `prisma@^6` (`6.19.3`), `@tailwindcss/turbopack@4.3.3`, `tailwindcss@4.3.3`, `typescript@^5`, `@types/node@^20`, `@types/react@^19`, `@types/react-dom@^19`, `eslint@^10`, `eslint-config-next@16.5.1`

### 3. Environment Variables Configured in `src/lib/env.ts`

- `DATABASE_URL` (`z.string().url()`)
- `DIRECT_URL` (`z.string().url()`)
- `AUTH_SECRET` (`z.string().min(32)`)
- `AUTH_GOOGLE_ID` (`z.string().min(1)`)
- `AUTH_GOOGLE_SECRET` (`z.string().min(1)`)
- `ACCESS_CODE_PEPPER` (`z.string().min(32)`)
- `R2_ACCOUNT_ID` (`z.string().min(1)`)
- `R2_ACCESS_KEY_ID` (`z.string().min(1)`)
- `R2_SECRET_ACCESS_KEY` (`z.string().min(1)`)
- `R2_BUCKET_NAME` (`z.string().min(1)`)
- `R2_PUBLIC_BASE_URL` (`z.string().url()`)
- `CRON_SECRET` (`z.string().min(32)`)
- `NEXT_PUBLIC_APP_URL` (`z.string().url()`)

### 4. Exported Helper Paths & Signatures

- `src/lib/env.ts`:
  - `export const env: Readonly<{ DATABASE_URL: string; DIRECT_URL: string; AUTH_SECRET: string; AUTH_GOOGLE_ID: string; AUTH_GOOGLE_SECRET: string; ACCESS_CODE_PEPPER: string; R2_ACCOUNT_ID: string; R2_ACCESS_KEY_ID: string; R2_SECRET_ACCESS_KEY: string; R2_BUCKET_NAME: string; R2_PUBLIC_BASE_URL: string; CRON_SECRET: string; NEXT_PUBLIC_APP_URL: string }>`
- `src/lib/prisma.ts`:
  - `export const prisma: PrismaClient`
- `src/lib/action-result.ts`:
  - `export type ActionResult<T = void> = { ok: true; data: T } | { ok: false; code: string; message: string; fieldErrors?: Record<string, string[]> }`
  - `export function actionOk<T>(data: T): ActionResult<T>`
  - `export function actionErr(code: string, message: string, fieldErrors?: Record<string, string[]>): ActionResult<never>`
- `src/lib/utils.ts`:
  - `export { cn } from "cn"`

### 5. Verification Command Outputs

- `npx prisma validate`: `The schema at prisma\schema.prisma is valid 🚀` (exit code `0`)
- `npx prisma generate`: `Generated Prisma Client (v6.19.3) to .\node_modules\@prisma\client` (exit code `0`)
- `npx tsc --noEmit`: Passed with zero errors (exit code `0`)
- `npm run build`: Compiled and built routes `/`, `/_not-found`, and `/api/health` with zero errors (exit code `0`)

### 6. Handoff Notes for Prompt 2

- Visual theme, design tokens, and the dual-CTA landing page (`src/app/page.tsx`) were intentionally left as Next.js defaults per Prompt 1 instructions and are ready to be built in Prompt 2.
- `.env` currently holds placeholder values for build/validation; replace `DATABASE_URL` / `DIRECT_URL` (and auth/R2 secrets) with live credentials before running `npx prisma db push` or calling `/api/health` against PostgreSQL.
- `prisma` and `@prisma/client` are pinned to `^6` (`6.19.3`) to match `implementation.md`'s `schema.prisma` (`url` and `directUrl` in `datasource db`) and `new PrismaClient()` usage.

---

## Prompt 2 — Phase 0 (Design System & Landing Page)

### 1. Locked Palette, Tokens & Typography (`DESIGN.md` & `src/app/globals.css`)

- **Theme / North Star:** "The Desk & Exam Booklet" — calm paper surfaces, high-contrast ink-navy primary actions, zero purple/indigo gradients, zero glowing blobs, and `tabular-nums` for timers, scores, and access codes.
- **Fonts (`next/font/google` in `src/app/layout.tsx`, mapped in `src/app/globals.css`):**
  - Headings (`--font-heading`): `Plus Jakarta Sans` (500, 600, 700)
  - Body / UI (`--font-sans`): `Inter`
  - Codes / Timers (`--font-mono`, `font-variant-numeric: tabular-nums`): `JetBrains Mono` (400, 500, 600)
- **Light Mode Tokens (`:root`):**
  - `--background`: `#F8F9FA` (Paper Alabaster) | `--foreground`: `#0F172A`
  - `--card`: `#FFFFFF` | `--muted`: `#EFF2F5` | `--muted-foreground`: `#475569`
  - `--primary`: `#0F2942` (Ink Navy) | `--primary-foreground`: `#FFFFFF`
  - `--accent`: `#E0F2FE` | `--accent-brand`: `#0369A1` | `--border`: `#E2E8F0`
  - `--success`: `#15803D` | `--warning`: `#B45309` | `--destructive`: `#B91C1C` | `--ring`: `#0369A1`
- **Dark Mode Tokens (`.dark`):**
  - `--background`: `#0B1120` | `--card`: `#111827` | `--foreground`: `#F8FAFC` | `--muted-foreground`: `#94A3B8`
  - `--primary`: `#E2E8F0` | `--primary-foreground`: `#0F172A` | `--accent-brand`: `#38BDF8` | `--border`: `#1E293B`
- **Ergonomics & Accessibility:**
  - Minimum `44px` (`min-h-11`) touch targets on all interactive buttons and links.
  - `prefers-reduced-motion` respected globally in `src/app/globals.css`.

### 2. Files Created / Modified

- `PRODUCT.md` — Created durable product identity and constraints (`<!-- impeccable:product-schema 1 -->`).
- `DESIGN.md` — Created locked design system specification (YAML frontmatter tokens + canonical sections).
- `src/app/globals.css` — Replaced default Shadcn grays with the locked light/dark palette, semantic status tokens (`--success`, `--warning`, `--accent-brand`), font mappings (`--font-sans`, `--font-heading`, `--font-mono`), `tabular-nums` for `.font-mono`/code, and `prefers-reduced-motion`.
- `src/app/layout.tsx` — Loaded `Inter`, `Plus_Jakarta_Sans`, and `JetBrains_Mono` via `next/font/google`, configured `Viewport` with `themeColor`, updated metadata, and mounted `<Toaster position="top-center" richColors />`.
- `src/app/page.tsx` — Built the mobile-first public landing page with sticky single-line header (`Student Portal` -> `/login/student-code`, `Teacher Sign In` -> `/login`), asymmetric hero with dual CTAs and timed MCQ exam preview, and 2-up platform previews for Teacher Roster (`TCH-4829` invite code + approval status) and Student Daily Checklist (`4920 8174` 8-digit code).

### 3. Verification Results

- `npx tsc --noEmit`: Passed with zero errors (exit code `0`).
- `npm run build`: Passed cleanly; compiled and prerendered `/` (`○ Static`), `/_not-found` (`○ Static`), and `/api/health` (`ƒ Dynamic`).
- **Responsive Browser Verification (`http://localhost:3099`):**
  - **Mobile (`375x812`):** Zero horizontal overflow (`minLeft = 0`, `maxRight = 360`, `horizontalScrollMoved = false`); header links fit on a single line (`97.72 x 44 px` and `109.03 x 44 px`); all interactive links/buttons >= `44px` height; Teacher Roster card merges access method cleanly into student subtitle without truncation.
  - **Desktop (`1280x800`):** Zero horizontal overflow (`minLeft = 0`, `maxRight = 1265`, `horizontalScrollMoved = false`); 2-column hero and 2-column feature previews align cleanly; all links/buttons >= `44px` height.

### 4. Handoff Notes for Prompt 3

- **Auth Routes Linked from Landing Page:**
  - `Teacher Sign In` links to `/login`
  - `Student Portal` links to `/login/student-code`
  - Ensure Phase 1 implements both `/login` (Google OAuth + Student Access Code tabs) and `/login/student-code` (or redirects cleanly) plus `/onboarding`.
- **Design System Inheritance:** All Phase 1+ pages, layouts, and components must read semantic tokens from `src/app/globals.css` (`bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `bg-primary`, `text-success`, `text-warning`, `text-destructive`) and follow `DESIGN.md` (no hardcoded hex values, `min-h-11` touch targets, `font-mono tabular-nums` for `TCH-XXXX` and 8-digit codes, `lucide-react` icons only).
- **Impeccable Notice:** Telemetry notice was surfaced to the user in Prompt 2 per `impeccable` skill instructions.

---

## Prompt 3 — Phase 1 Backend (Dual Auth, RBAC & Guards)

### 1. Prisma Schema Updates (`prisma/schema.prisma`)

- **Enums Added:**
  - `Role`: `TEACHER`, `STUDENT`
  - `LinkStatus`: `PENDING`, `APPROVED`, `REJECTED`, `ARCHIVED`
- **Models Added:**
  - `User`: `id`, `name`, `normalizedName?`, `email?` (`@unique`, nullable for email-less students), `emailVerified?`, `image?`, `role?` (`null` until `/onboarding`), `teacherCode?` (`@unique`, `TCH-XXXX`), `accessCodeDigest?` (`@unique`, HMAC-SHA256 digest), `accounts`, `teacherLinks`, `studentLinks`, timestamps, and indexes on `[role]` and `[accessCodeDigest]`.
  - `Account`: Auth.js OAuth account model with composite `@@id([provider, providerAccountId])` and cascade delete to `User`.
  - `TeacherStudent`: Multi-tenant join table (`teacherId`, `studentId`, `status` default `PENDING`, `createdBy` `Role`, `@@unique([teacherId, studentId])`, indexes on `[teacherId, status]` and `[studentId, status]`).
- **Database Sync:** Pushed to PostgreSQL via `npx prisma db push` and regenerated `@prisma/client` (`v6.19.3`).

### 2. Auth.js v5 Split Configuration & Security Helpers

- **`src/types/next-auth.d.ts`:** Augments `Session`, `User`, and `JWT` with `id: string`, `role: Role | null`, and `teacherCode: string | null`.
- **`src/lib/auth.config.ts`:** Edge-compatible config (`session: { strategy: "jwt" }`, `pages: { signIn: "/login" }`), declaring `Google` and `Credentials` (`id: "student-code"`) stub plus `jwt` and `session` callbacks without Node-only imports.
- **`src/lib/auth.ts`:** Node-runtime Auth.js config attaching `PrismaAdapter(prisma)`, implementing full `Credentials` (`id: "student-code"`) `authorize()` logic:
  - Per-IP rate limiting (5 failed attempts / 15 min) via `src/lib/rate-limit.ts`
  - Zod validation via `studentCodeLoginSchema`
  - Name normalization (`normalizeName()`) + keyed HMAC-SHA256 digest (`computeAccessCodeDigest()`)
  - Constant-time name comparison (`timingSafeStringEqual()`)
  - Verification that `user.role === "STUDENT"` and at least one `APPROVED` `TeacherStudent` record exists
  - JWT `trigger === "update"` handler re-fetching `role` and `teacherCode` from PostgreSQL
- **`src/app/api/auth/[...nextauth]/route.ts`:** Exports `{ GET, POST } = handlers`.

### 3. Exported Validators, Actions, Guards & Middleware

- **`src/server/validators/auth.ts`:**
  - `export const studentCodeLoginSchema`: `{ name: string (2..80), accessCode: /^\d{8}$/ }`
  - `export const onboardingRoleSchema`: `{ role: "TEACHER" | "STUDENT" }`
  - `export function normalizeName(name: string): string`
- **`src/lib/access-code.ts`:**
  - `export function computeAccessCodeDigest(accessCode: string): string`
  - `export function timingSafeStringEqual(a: string, b: string): boolean`
  - `export function generateTeacherCode(): string` (`TCH-XXXX` excluding `0, O, 1, I`)
- **`src/lib/rate-limit.ts`:**
  - `export function isRateLimited(key: string, maxAttempts?: number): boolean`
  - `export function recordFailedAttempt(key: string, windowMs?: number): void`
  - `export function clearRateLimit(key: string): void`
- **`src/server/actions/onboarding.ts`:**
  - `export async function completeOnboarding(role: "TEACHER" | "STUDENT"): Promise<ActionResult<CompleteOnboardingResult>>` — enforces `session.user.role === null`, generates collision-checked `TCH-XXXX` (retrying on `P2002`) for teachers, and persists `role`.
- **`src/server/dal/auth-guards.ts`:**
  - `export class UnauthorizedError extends Error` (`statusCode = 401`)
  - `export class ForbiddenError extends Error` (`statusCode = 403`)
  - `export const requireTeacher: () => Promise<{ teacherId: string; user: AuthenticatedSessionUser & { role: "TEACHER" } }>` (wrapped in React `cache()`)
  - `export const requireStudent: () => Promise<{ studentId: string; user: AuthenticatedSessionUser & { role: "STUDENT" } }>` (wrapped in React `cache()`)
  - `export async function assertTeacherHasStudent(teacherId: string, studentId: string): Promise<{ linkId: string }>`
- **`src/middleware.ts`:**
  - Matches `/teacher/:path*`, `/student/:path*`, `/onboarding`, `/login/:path*`.
  - Redirects unauthenticated users on protected/onboarding routes to `/login`.
  - Redirects authenticated users with `role === null` to `/onboarding`.
  - Enforces strict `TEACHER` <-> `/teacher/dashboard` and `STUDENT` <-> `/student/dashboard` isolation.

### 4. Seed Script & Test Credentials (`prisma/seed.ts`)

- Configured `"prisma": { "seed": "tsx prisma/seed.ts" }` in `package.json`.
- Idempotent `upsert` fixtures:
  - **Teacher:** `Dr. Tariq Rahman` | Email: `teacher@tuitionlms.local` | Invite Code: `TCH-4829`
  - **Email-less Student:** `Arafat Hossain` | Email: `null` | 8-Digit Access Code: `49208174`
  - **Link:** `TeacherStudent` (`status: "APPROVED"`, `createdBy: "TEACHER"`)

### 5. Verification Results

- `npx prisma db seed`: Seeded Teacher (`TCH-4829`) and Student (`49208174`) cleanly (exit code `0`).
- `npx prisma validate`: `The schema at prisma\schema.prisma is valid 🚀` (exit code `0`).
- `npx tsc --noEmit`: Passed with zero errors (exit code `0`).
- `npm run build`: Compiled and built `/`, `/_not-found`, `/api/auth/[...nextauth]`, `/api/health`, and `Proxy (Middleware)` with zero errors (exit code `0`).

### 6. Handoff Notes for Prompt 4 (Phase 1 Frontend — Auth UI & Portal Shells)

- **Auth Pages to Build:**
  - `/login` (`src/app/(auth)/login/page.tsx`): Two tabs — **Google Sign-In** (`signIn("google")`) and **Student Access Code** (`signIn("student-code", { name, accessCode, redirect: false })` with mobile `inputMode="numeric"` 8-digit input).
  - `/login/student-code` (`src/app/(auth)/login/student-code/page.tsx`): Direct student access-code entry (linked from landing page header "Student Portal" CTA).
  - `/onboarding` (`src/app/(auth)/onboarding/page.tsx`): Role selection cards calling `completeOnboarding(role)`, followed immediately by `await update()` from `useSession()` (`SessionProvider` needed in client wrapper) so the JWT refreshes before redirecting to `/teacher/dashboard` or `/student/dashboard`.
- **Portal Shells & Dashboard Stubs:**
  - `src/app/(teacher)/teacher/layout.tsx` + `/teacher/dashboard` (displays `session.user.teacherCode` copy badge).
  - `src/app/(student)/student/layout.tsx` + `/student/dashboard` (mobile-first header + bottom nav: Checklist, Exams, Teachers).
- **Next.js 16 Note:** `npm run build` emits a deprecation notice for `src/middleware.ts` (`The "middleware" file convention is deprecated. Please use "proxy" instead`). `middleware.ts` was kept per Prompt 3 specification and builds/runs cleanly; migrate to `proxy.ts` only if desired later.


---

## Prompt 4 — Phase 1 Frontend (Auth & Portal Shells)

### 1. Routes & Components Built

- **Shared Auth & Shell Utilities (`src/components/shared/`):**
  - `auth-session-provider.tsx`: Client `SessionProvider` wrapper for `(auth)`, `(teacher)`, and `(student)` route groups.
  - `sign-out-button.tsx`: `SignOutButton` calling `signOut({ redirectTo: "/login" })` with `min-h-11`, `touch-manipulation`, and compact icon mode.
  - `teacher-code-badge.tsx`: One-click copyable `TCH-XXXX` badge (`font-mono tabular-nums`, `translate="no"`) with `navigator.clipboard.writeText`, check confirmation, and `sonner` toast.
- **Auth Flow (`src/app/(auth)/` & `src/components/auth/`):**
  - `src/app/(auth)/layout.tsx`: Centered "Desk & Exam Booklet" auth shell with `<AuthSessionProvider>` and `<Suspense>` boundary for `cacheComponents` compatibility.
  - `src/components/auth/access-code-input.tsx`: 8-digit segmented numeric input (`inputMode="numeric"`, `pattern="[0-9]*"`, `autoComplete="one-time-code"`, `spellCheck={false}`) with auto-advance, Backspace/Arrow navigation, and multi-digit paste support.
  - `src/components/auth/login-tabs.tsx`: Unified dual-tab card (`Google Sign-In` and `Student Code`) wired to `signIn("google", { redirectTo: "/onboarding" })` and `signIn("student-code", { name, accessCode, redirect: false })` with generic `"Invalid name or access code..."` error feedback.
  - `src/app/(auth)/login/page.tsx` & `src/app/(auth)/login/student-code/page.tsx`: Server pages with session-aware redirects and `defaultTab` selection.
  - `src/components/auth/onboarding-role-selector.tsx` & `src/app/(auth)/onboarding/page.tsx`: Accessible `radiogroup` cards ("I am a Teacher" vs. "I am a Student") wired to `completeOnboarding(role)` and `useSession().update()` before redirecting to `/teacher/dashboard` or `/student/dashboard`.
- **Teacher Portal Shell & Starter Dashboard:**
  - `src/app/(teacher)/teacher/layout.tsx`: Enforces `requireTeacher()` inside `<Suspense>` (`TeacherGate`), redirecting `UnauthorizedError` -> `/login` and `ForbiddenError` -> `/student/dashboard`.
  - `src/components/teacher/teacher-shell.tsx`: Collapsible desktop sidebar (`w-64` / `w-[72px]`), mobile left-side `Drawer`, fixed mobile bottom nav, sticky header with copyable `TeacherCodeBadge`, and `SignOutButton`.
  - `src/app/(teacher)/teacher/dashboard/page.tsx`: Displays real teacher name, `TCH-XXXX` invite code, real `TeacherStudent` `APPROVED` / `PENDING` counts, recent linked students, and starter cards.
- **Student Portal Shell & Starter Dashboard:**
  - `src/app/(student)/student/layout.tsx`: Enforces `requireStudent()` inside `<Suspense>` (`StudentGate`), redirecting `UnauthorizedError` -> `/login` and `ForbiddenError` -> `/teacher/dashboard`.
  - `src/components/student/student-shell.tsx`: Distraction-free sticky header with desktop inline nav, student display name, `SignOutButton`, and thumb-friendly fixed mobile bottom nav (`Dashboard`, `Checklists`, `Exams`, `Teachers`).
  - `src/app/(student)/student/dashboard/page.tsx`: Displays real student name, approved `TeacherStudent` teachers (with `TCH-XXXX` codes), and starter checklist/exam cards.

### 2. Navigation Structure & Mobile Ergonomics

- **375px Mobile Ergonomics:**
  - `AccessCodeInput` uses `grid-cols-[repeat(4,minmax(0,1fr))_auto_repeat(4,minmax(0,1fr))]` with `h-12` (48px) digit boxes so all 8 digits fit cleanly within `375px` viewports without horizontal overflow.
  - All primary buttons, inputs, tabs, and nav links enforce `min-h-11` (44px+) or `min-h-14` (56px mobile bottom nav items) with `pb-[env(safe-area-inset-bottom)]` on fixed bottom bars.
  - Upcoming Phase 2–5 nav items (`Roster`, `Subjects`, `Checklists`, `Exams`, `Grading`, `Teachers`) are rendered as non-navigable `aria-disabled="true"` items so users see the portal structure without hitting 404s.

### 3. `web-design-guidelines` Fixes Applied

- Added skip-to-content links (`#main-content`) in `TeacherShell` and `StudentShell`.
- Applied `touch-manipulation` on interactive buttons, role cards, and 8-digit inputs to prevent double-tap zoom delay.
- Added `aria-live="polite"` on error alerts, `spellCheck={false}` on name/code inputs, `translate="no"` on `TCH-XXXX` codes, `text-balance` on card titles, proper ellipsis (`…`) on loading states, and focus-on-first-error handling in `LoginTabs`.

### 4. Verification Results

- `npx prisma validate`: Passed (`The schema at prisma\schema.prisma is valid 🚀`, exit code `0`).
- `npx tsc --noEmit`: Passed with zero errors (exit code `0`).
- `npm run build`: Passed cleanly (exit code `0`); compiled `/`, `/_not-found`, `/api/auth/[...nextauth]`, `/api/health`, `/login` (`◐ Partial Prerender`), `/login/student-code` (`◐ Partial Prerender`), `/onboarding` (`◐ Partial Prerender`), `/student/dashboard` (`◐ Partial Prerender`), and `/teacher/dashboard` (`◐ Partial Prerender`).

### 5. Handoff Notes for Prompt 5 (Phase 2 — Roster, Invite/Direct Flows & Subjects)

- **Enable Phase 2 Navigation:** In `src/components/teacher/teacher-shell.tsx` (`Roster`, `Subjects`) and `src/components/student/student-shell.tsx` (`Teachers`), flip `enabled: true` as those routes are implemented.
- **Next.js `cacheComponents: true` Pattern:** Layouts and pages that call `requireTeacher()`, `requireStudent()`, or `auth()` must remain inside a `<Suspense>` boundary (already configured in `(auth)/layout.tsx`, `(teacher)/teacher/layout.tsx`, and `(student)/student/layout.tsx`).

---

## Prompt 5 — Phase 2 Backend (Roster, Codes & Subjects)

### 1. Prisma Schema Additions (`prisma/schema.prisma`)

- **New Models:**
  - `Subject`: `id` (`cuid`), `teacherId`, `name`, `colorHex` (default `"#2563EB"`), `createdAt`, `teacher` (`User` `@relation("TeacherSubjects", onDelete: Cascade)`), `studentAssignments` (`StudentSubject[]`), `@@unique([teacherId, name])`, `@@index([teacherId])`.
  - `StudentSubject`: `id` (`cuid`), `teacherStudentId`, `subjectId`, `assignedAt`, `teacherStudent` (`TeacherStudent` `@relation(onDelete: Cascade)`), `subject` (`Subject` `@relation(onDelete: Cascade)`), `@@unique([teacherStudentId, subjectId])`, `@@index([subjectId])`.
- **Updated Relations:**
  - `User`: added `subjects Subject[] @relation("TeacherSubjects")`.
  - `TeacherStudent`: added `assignedSubjects StudentSubject[]`.
- **Database Sync:** Pushed to PostgreSQL via `npx prisma db push` and regenerated `@prisma/client` (`v6.19.3`).

### 2. Exported Zod Schemas, DAL Functions & Server Actions

- **`src/lib/access-code.ts`:**
  - `export function generateStudentAccessCode(): string` — CSPRNG 8-digit code (`10000000`–`99999999`).
- **`src/server/validators/roster.ts`:**
  - `export const joinTeacherSchema`: `{ teacherCode: /^TCH-[A-Z0-9]{4,6}$/ }` (trimmed & uppercased)
  - `export const reviewJoinRequestSchema`: `{ linkId: cuid, decision: "APPROVED" | "REJECTED" }`
  - `export const createManagedStudentSchema`: `{ name: string (2..80), subjectIds: cuid[] (default []) }`
  - `export const studentIdSchema`: `{ studentId: cuid }`
  - `export const createSubjectSchema`: `{ name: string (1..60), colorHex: /^#[0-9A-Fa-f]{6}$/ }`
  - `export const updateSubjectSchema`: `createSubjectSchema.extend({ subjectId: cuid })`
  - `export const subjectIdSchema`: `{ subjectId: cuid }`
  - `export const updateStudentSubjectsSchema`: `{ studentId: cuid, subjectIds: cuid[] }`
- **`src/server/dal/subjects.ts`:**
  - `export const getTeacherSubjects: () => Promise<SubjectWithStudentCount[]>` (React `cache()`, calls `requireTeacher()`)
  - `export async function assertTeacherOwnsSubjects(teacherId: string, subjectIds: string[], db?: Prisma.TransactionClient | typeof prisma): Promise<string[]>`
  - `export async function createSubjectForTeacher(teacherId: string, data: { name: string; colorHex: string }): Promise<SubjectRecord>`
  - `export async function updateSubjectForTeacher(teacherId: string, subjectId: string, data: { name: string; colorHex: string }): Promise<SubjectRecord>`
  - `export async function deleteSubjectForTeacher(teacherId: string, subjectId: string): Promise<boolean>`
  - `export async function syncStudentSubjectsForTeacher(teacherId: string, studentId: string, subjectIds: string[]): Promise<{ assignedSubjectIds: string[] }>`
- **`src/server/dal/roster.ts`:**
  - `export const getTeacherRoster: () => Promise<TeacherRosterData>` (React `cache()`, calls `requireTeacher()`)
  - `export const getTeacherStudentDetail: (studentId: string) => Promise<TeacherStudentDetailData | null>` (React `cache()`, parallel `Promise.all` for student link + teacher subjects, calls `requireTeacher()`)
  - `export const getStudentTeachers: () => Promise<StudentTeachersData>` (React `cache()`, calls `requireStudent()`)
  - `export async function requestTeacherLinkForStudent(studentId: string, teacherCode: string): Promise<RequestJoinResult>`
  - `export async function reviewJoinRequestForTeacher(teacherId: string, linkId: string, decision: "APPROVED" | "REJECTED"): Promise<boolean>`
  - `export async function createManagedStudentForTeacher(teacherId: string, input: { name: string; normalizedName: string; accessCodeDigest: string; subjectIds: string[] }): Promise<{ studentId: string; linkId: string; name: string; assignedSubjectIds: string[] }>`
  - `export async function regenerateAccessCodeForTeacherStudent(teacherId: string, studentId: string, accessCodeDigest: string): Promise<{ studentId: string; name: string }>`
  - `export async function archiveStudentLinkForTeacher(teacherId: string, studentId: string): Promise<boolean>`
- **`src/server/actions/roster.ts`:**
  - `export async function requestJoinTeacher(input: JoinTeacherInput): Promise<ActionResult<RequestJoinTeacherResult>>`
  - `export async function reviewJoinRequest(linkId: string, decision: "APPROVED" | "REJECTED"): Promise<ActionResult<{ linkId: string; decision: "APPROVED" | "REJECTED" }>>`
  - `export async function createStudentWithAccessCode(input: CreateManagedStudentInput): Promise<ActionResult<CreateManagedStudentResult>>`
  - `export async function regenerateStudentAccessCode(studentId: string): Promise<ActionResult<RegenerateAccessCodeResult>>`
  - `export async function archiveStudentLink(studentId: string): Promise<ActionResult<{ studentId: string }>>`
- **`src/server/actions/subjects.ts`:**
  - `export async function createSubject(input: CreateSubjectInput): Promise<ActionResult<SubjectRecord>>`
  - `export async function updateSubject(input: UpdateSubjectInput): Promise<ActionResult<SubjectRecord>>`
  - `export async function deleteSubject(subjectId: string): Promise<ActionResult<{ subjectId: string }>>`
  - `export async function syncStudentSubjects(input: UpdateStudentSubjectsInput): Promise<ActionResult<{ assignedSubjectIds: string[] }>>`

### 3. Multi-Tenant Guards Enforced

- **Zero Client Trust:** Every Server Action and DAL read helper extracts `teacherId` via `requireTeacher()` or `studentId` via `requireStudent()` from the verified session.
- **Cross-Tenant Subject Injection Prevention:** Both `createManagedStudentForTeacher` and `syncStudentSubjectsForTeacher` call `assertTeacherOwnsSubjects()`, verifying `prisma.subject.count({ where: { id: { in: uniqueIds }, teacherId } }) === uniqueIds.length` inside the transaction and throwing `ForbiddenError` on mismatch.
- **Scoped Subject & Roster Mutations:** `updateSubjectForTeacher`, `deleteSubjectForTeacher`, `reviewJoinRequestForTeacher`, and `archiveStudentLinkForTeacher` filter directly by `teacherId` in the Prisma `where` clause.
- **Access Code Security:** `createStudentWithAccessCode` and `regenerateStudentAccessCode` generate codes with `crypto.randomInt(10_000_000, 100_000_000)`, store only `computeAccessCodeDigest(code)` (`HMAC-SHA256`), retry on `P2002` collisions, and return the plaintext 8-digit code once; `regenerateStudentAccessCode` strictly restricts rotation to `APPROVED` access-code-managed students (`email === null || createdBy === "TEACHER"`).
- **Join Request Rate Limiting & Duplicate Guards:** `requestJoinTeacher` enforces 10 requests/hour per `studentId` via `isRateLimited`/`recordFailedAttempt`, blocks duplicate `APPROVED`/`PENDING` requests, and allows re-requesting after `REJECTED`/`ARCHIVED`.

### 4. Verification Results

- `npx prisma validate`: Passed (`The schema at prisma\schema.prisma is valid 🚀`, exit code `0`).
- `npx prisma db push` & `npx prisma generate`: Passed (`Your database is now in sync with your Prisma schema` & `Generated Prisma Client (v6.19.3)`, exit code `0`).
- `npx tsc --noEmit`: Passed with zero errors (exit code `0`).
- `npm run build`: Passed cleanly (exit code `0`).

### 5. Handoff Notes for Prompt 6 (Phase 2 Frontend — Roster, Invite/Direct Flows & Subjects UI)

- **Teacher Routes to Build:**
  - `/teacher/students` (`getTeacherRoster()`, `getTeacherSubjects()`): Tabbed **Active Students** & **Pending Requests** view, copyable `TCH-XXXX` invite URL (`/student/join?code=TCH-XXXX`), **Add Student** modal (`createStudentWithAccessCode`) with one-time **Credentials Handover Card**, and pending approval/rejection buttons (`reviewJoinRequest`).
  - `/teacher/students/[studentId]` (`getTeacherStudentDetail(studentId)`): Student detail hub with inline Subject Assignment toggle pills (`syncStudentSubjects`), access-code regeneration (`regenerateStudentAccessCode`, shown when `student.isManagedCodeAccount`), archive action (`archiveStudentLink`), and reserved tabs for Checklists (Phase 3) and Exams (Phase 4–5).
  - `/teacher/subjects` (`getTeacherSubjects()`): Subject catalog CRUD (`createSubject`, `updateSubject`, `deleteSubject`) with color picker badges.
- **Student Routes to Build / Update:**
  - `/student/join` (`getStudentTeachers()`): Reads optional `?code=TCH-XXXX` search param, submits `requestJoinTeacher`, and displays approved/pending teachers.
  - `/student/dashboard` (`getStudentTeachers()`): Teacher Switcher pill bar for multi-teacher students and assigned subject cards per active teacher.
- **Navigation Activation:** Flip `enabled: true` for `Roster` and `Subjects` in `src/components/teacher/teacher-shell.tsx` and `Teachers` in `src/components/student/student-shell.tsx`.


---

## Prompt 6 — Phase 2 Frontend (Roster & Subjects UI)

### 1. Routes & Components Created / Updated

- **Shared Subject & Credential Components:**
  - `src/lib/subject-colors.ts`: Curated, accessible 8-swatch academic color palette (`SUBJECT_COLOR_SWATCHES`, `DEFAULT_SUBJECT_COLOR`, `getSubjectColorLabel()`) aligned with `DESIGN.md` (zero purple/indigo gradients).
  - `src/components/shared/subject-pill.tsx`: `SubjectPill` (colored dot + subject name so status/category never relies on color alone) and `SubjectTogglePill` (`min-h-11` interactive toggle pill with `aria-pressed` and checkmark).
  - `src/components/teacher/credentials-handover-card.tsx`: Reusable `CredentialsHandoverCard` displaying student name, `font-mono tabular-nums` 8-digit code (`4920 8174`), "shown once" warning banner, one-click WhatsApp/SMS-ready **Copy Login Details** button, and **Copy code** button.
- **Teacher Portal (`/teacher/students`, `/teacher/students/[studentId]`, `/teacher/subjects`):**
  - `src/components/teacher/teacher-invite-banner.tsx`: Displays `TeacherCodeBadge` (`TCH-XXXX`) and one-click **Copy Invite Link** (`/student/join?code=TCH-XXXX`).
  - `src/components/teacher/add-student-dialog.tsx`: Modal (`@base-ui/react/dialog`) with student name input and `SubjectTogglePill` multi-select calling `createStudentWithAccessCode()`, transitioning to `CredentialsHandoverCard` upon creation.
  - `src/components/teacher/teacher-roster-client.tsx` & `src/app/(teacher)/teacher/students/page.tsx`: Tabbed **Active Students** (with search filter + subject pills + Manage links) and **Pending Requests** (live badge count + one-tap **Approve** / **Reject** wired to `reviewJoinRequest()`).
  - `src/components/teacher/student-detail-client.tsx` & `src/app/(teacher)/teacher/students/[studentId]/page.tsx`: Student detail hub with inline `SubjectTogglePill` assignment (`syncStudentSubjects()`), **Regenerate Code** confirmation + `CredentialsHandoverCard` (`regenerateStudentAccessCode()`, gated to `isManagedCodeAccount`), **Archive** confirmation (`archiveStudentLink()`), and reserved tabs for **Checklists** (Phase 3) and **Exams** (Phases 4–5).
  - `src/components/teacher/teacher-subjects-client.tsx` & `src/app/(teacher)/teacher/subjects/page.tsx`: Subject catalog CRUD (`createSubject()`, `updateSubject()`, `deleteSubject()`) with `radiogroup` accessible color swatches, live `SubjectPill` preview, and delete confirmation showing assigned student count.
  - `src/app/(teacher)/teacher/dashboard/page.tsx`: Updated Student Roster card to link to `/teacher/students` and individual student detail hubs.
- **Student Portal (`/student/join`, `/student/dashboard`):**
  - `src/components/student/student-join-client.tsx` & `src/app/(student)/student/join/page.tsx`: Prefills `?code=TCH-XXXX`, supports manual code entry (`requestJoinTeacher()`), and lists **Pending Approval** vs. **Approved Teachers** with assigned `SubjectPill`s.
  - `src/app/(student)/student/dashboard/page.tsx`: Added mobile-friendly **Teacher Switcher** pill bar (when linked to multiple approved teachers) and assigned Subject cards scoped to the active teacher.
- **Navigation Activation:**
  - `src/components/teacher/teacher-shell.tsx`: Activated `Roster` (`/teacher/students`) and `Subjects` (`/teacher/subjects`).
  - `src/components/student/student-shell.tsx`: Activated `Teachers` (`/student/join`).

### 2. Teacher Switcher State Mechanism

- **URL Query Parameter (`?teacher=<teacherId>`):**
  - `StudentDashboardPage` reads `searchParams: Promise<{ teacher?: string }>` inside `StudentLayout`'s `<Suspense>` boundary (`cacheComponents: true` compatible).
  - Server-side validation resolves `activeTeacher = approved.find((item) => item.teacher.id === params.teacher) ?? approved[0] ?? null`, preventing cross-tenant or unapproved teacher selection via URL tampering.
  - Switching teachers uses `<Link href="/student/dashboard?teacher=..." scroll={false}>` pills (`min-h-11`), preserving state across refreshes and browser history without client hydration mismatches.

### 3. `unslop` Polish Applied

- Tightened 375px mobile tab ergonomics in `teacher-roster-client.tsx` (`px-2.5 sm:px-4` with truncated labels) and `student-detail-client.tsx` (3-column mobile tab bar with `px-2 text-xs sm:px-4 sm:text-sm` so `Subjects`, `Checklists`, and `Exams` fit cleanly at `375px`).
- Enforced `DESIGN.md` tokens (`bg-card`, `border-border`, `text-foreground`, `text-muted-foreground`), `min-h-11` (44px+) touch targets on all buttons, links, tabs, and color swatches, `font-mono tabular-nums` for codes/counts, and zero gradients or emoji icons.
- Replaced placeholder copy on `/teacher/dashboard` with live links to `/teacher/students` and `/teacher/students/[studentId]`.

### 4. Verification Results

- `npx prisma validate`: Passed (`The schema at prisma\schema.prisma is valid 🚀`, exit code `0`).
- `npx tsc --noEmit`: Passed with zero errors (exit code `0`).
- `npm run build`: Passed cleanly (exit code `0`); compiled and prerendered `/teacher/students` (`◐ Partial Prerender`), `/teacher/students/[studentId]` (`◐ Partial Prerender`), `/teacher/subjects` (`◐ Partial Prerender`), `/student/join` (`◐ Partial Prerender`), `/student/dashboard` (`◐ Partial Prerender`), and all existing routes.

### 5. Handoff Notes for Prompt 7 (Phase 3 — Media Pipeline & Daily Study Checklist System)

- **Navigation Activation:** Enable `Checklists` in `src/components/teacher/teacher-shell.tsx` (`/teacher/checklists`) and `src/components/student/student-shell.tsx` (`/student/checklists`) when Phase 3 routes are built.
- **Student Detail Integration:** The **Checklists** tab in `src/components/teacher/student-detail-client.tsx` is ready to host per-student daily checklist creation/review.
- **Active Teacher Scoping:** Student checklist views can reuse the `?teacher=<teacherId>` query param pattern established on `/student/dashboard` to scope daily tasks to the active approved teacher.

---

## Prompt 7 — Phase 3 Backend (R2 Media & Checklists)

### 1. Prisma Schema Additions (`prisma/schema.prisma`)

- **New Models:**
  - `DailyChecklist`: `id` (`cuid`), `teacherId`, `studentId`, `subjectId`, `date` (`@db.Date`, UTC midnight), `notes?`, `createdAt`, `updatedAt`, relations to `User` (`"TeacherChecklists"`, `"StudentChecklists"`), `Subject`, and `ChecklistItem[]` (`onDelete: Cascade`), `@@unique([teacherId, studentId, subjectId, date])`, `@@index([teacherId, date])`, `@@index([studentId, date])`.
  - `ChecklistItem`: `id` (`cuid`), `checklistId`, `title`, `description?`, `sortOrder` (default `0`), `isCompleted` (default `false`), `completedAt?`, `teacherReviewed` (default `false`), `teacherFeedback?`, `createdAt`, relation to `DailyChecklist` (`onDelete: Cascade`) and `proofImages` (`TaskProofImage[]`), `@@index([checklistId, sortOrder])`.
  - `TaskProofImage`: `id` (`cuid`), `checklistItemId`, `objectKey` (`@unique`), `url`, `mimeType`, `sizeBytes`, `uploadedAt`, relation to `ChecklistItem` (`onDelete: Cascade`), `@@index([checklistItemId])`.
- **Updated Relations:**
  - `User`: added `teacherChecklists DailyChecklist[] @relation("TeacherChecklists")` and `studentChecklists DailyChecklist[] @relation("StudentChecklists")`.
  - `Subject`: added `dailyChecklists DailyChecklist[]`.
- **Database Sync:** Pushed to PostgreSQL via `npx prisma db push` and regenerated `@prisma/client` (`v6.19.3`).

### 2. Cloudflare R2 Helper (`src/lib/r2.ts`) & Key Conventions

- **Installed Packages:** `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`.
- **Exported Constants & Signatures:**
  - `export const PROOF_UPLOAD_EXPIRES_SECONDS = 120`
  - `export function getR2PublicUrl(objectKey: string): string`
  - `export async function createPresignedPutObjectUrl(params: { objectKey: string; contentType: string; contentLength: number; expiresInSeconds?: number }): Promise<string>` — signs `PutObjectCommand` locking exact `ContentType` and `ContentLength` into the signature.
  - `export async function headR2Object(objectKey: string): Promise<{ exists: boolean; contentLength: number | null; contentType: string | null }>` — verifies uploaded object existence and byte size in R2.
  - `export async function deleteR2Object(objectKey: string): Promise<void>` — removes object from R2 via `DeleteObjectCommand`.
- **R2 Key Naming Convention:**
  - `tenants/${teacherId}/students/${studentId}/proofs/${checklistItemId}/${randomUUID()}.${ext}` (`ext` in `webp | png | jpg` derived from whitelisted `mimeType`).

### 3. Validators, DAL & Server Actions

- **`src/server/validators/checklists.ts`:**
  - Constants: `ALLOWED_PROOF_MIME_TYPES = ["image/jpeg", "image/webp", "image/png"]`, `MAX_PROOF_SIZE_BYTES = 2 * 1024 * 1024` (2 MB), `MAX_PROOFS_PER_ITEM = 5`.
  - Date helpers: `parseUtcDateString(dateStr)` (strict `YYYY-MM-DD` calendar validation normalized to `T00:00:00.000Z`), `formatUtcDateString(date)`, `dateStringSchema`.
  - Schemas: `checklistItemInputSchema`, `upsertDailyChecklistSchema` (with optional `copyUnfinishedFromDate`), `toggleChecklistItemSchema`, `reviewChecklistItemSchema`, `createProofUploadUrlSchema`, `confirmProofUploadSchema`, `deleteProofImageSchema`.
- **`src/server/dal/checklists.ts`:**
  - `getTeacherChecklists({ date, studentId?, subjectId? })` (React `cache()`, `requireTeacher()`).
  - `getStudentChecklists({ date, teacherId? })` (React `cache()`, `requireStudent()`, filtered to `APPROVED` `TeacherStudent` links).
  - `upsertDailyChecklistForTeacher(...)`: runs link, subject, and optional `copyUnfinishedFromDate` queries in parallel via `Promise.all` inside `prisma.$transaction`; verifies `StudentSubject` assignment; preserves `isCompleted`, `completedAt`, `teacherReviewed`, `teacherFeedback`, and `proofImages` for unchanged item IDs; deletes removed items and returns `orphanedProofKeys` for best-effort R2 cleanup.
  - `toggleChecklistItemForStudent(studentId, itemId, isCompleted)`: verifies nested `checklist.studentId === studentId` and `APPROVED` link before updating `isCompleted` & `completedAt`.
  - `reviewChecklistItemForTeacher(teacherId, itemId, { teacherReviewed, teacherFeedback })`: verifies nested `checklist.teacherId === teacherId`.
  - `getOwnedChecklistItemForProofUpload()`, `createProofImageRecord()` (atomic max-5-proofs check), `getOwnedProofImageForStudent()`, `deleteProofImageRecord()`.
- **`src/server/actions/uploads.ts`:**
  - `createProofUploadUrl(input)` *(Student)*: enforces mime whitelist, `<= 2 MB`, item ownership, `APPROVED` link, max 5 proofs/item, tenant-scoped R2 key, 120s presigned PUT URL.
  - `confirmProofUpload(input)` *(Student)*: verifies `objectKey` prefix + no `..` traversal, verifies R2 `HeadObject` existence & byte size, writes `TaskProofImage`.
  - `deleteProofImage(input)` *(Student)*: verifies ownership, deletes R2 object, removes DB row.
- **`src/server/actions/checklists.ts`:**
  - `upsertDailyChecklist(input)` *(Teacher)*: creates/updates daily checklist, copies unfinished items when requested, cleans up orphaned R2 objects on item removal.
  - `toggleChecklistItem(input)` *(Student)*: nested ownership check + completion toggle.
  - `reviewChecklistItem(input)` *(Teacher)*: nested ownership check + review/feedback update.

### 4. Verification Results

- `npx prisma validate`: Passed (`The schema at prisma\schema.prisma is valid 🚀`, exit code `0`).
- `npx prisma db push` & `npx prisma generate`: Passed (`Your database is now in sync with your Prisma schema` & `Generated Prisma Client (v6.19.3)`, exit code `0`).
- `npx tsc --noEmit`: Passed with zero errors (exit code `0`).
- `npm run build`: Passed cleanly (exit code `0`).

### 5. Handoff Notes for Prompt 8 (Phase 3 Frontend — ImageUploader & Daily Checklist UI)

- **Shared Component (`src/components/shared/ImageUploader.tsx`):**
  - Install `browser-image-compression` (`useWebWorker: true`, max `1600px` longest edge, `image/webp` at `0.78`, target `<= 400KB`).
  - Upload flow: compress -> call `createProofUploadUrl({ checklistItemId, mimeType, sizeBytes })` -> `PUT` directly to `uploadUrl` with `Content-Type` header -> call `confirmProofUpload({ checklistItemId, objectKey, mimeType, sizeBytes })`.
  - Show explicit states (`Compressing…` -> `Uploading…` -> `Saved`) with retry on network failure and optional camera capture (`accept="image/*" capture="environment"`).
- **Routes & Navigation:**
  - Enable `Checklists` in `src/components/teacher/teacher-shell.tsx` (`/teacher/checklists`) and `src/components/student/student-shell.tsx` (`/student/checklists`).
  - `/teacher/checklists` (and `/teacher/students/[studentId]` Checklists tab): date picker (local `YYYY-MM-DD`), student/subject filters, fast task builder with "Copy yesterday's unfinished items" (`copyUnfinishedFromDate`), and Proof Review Lightbox (`reviewChecklistItem`).
  - `/student/checklists`: mobile-first daily agenda grouped by Subject (`Yesterday | Today | Tomorrow`), optimistic checkbox toggle (`useOptimistic` + `toggleChecklistItem`), and task detail `Drawer` with `ImageUploader` and `deleteProofImage`.


---

## Prompt 8 — Phase 3 Frontend (Uploader, Checklists & Lightbox)

### 1. Reusable Compound Components (`src/components/shared/`)

- **`src/components/shared/ImageUploader.tsx`** *(installed `browser-image-compression`)*:
  - **Compound Exports:** `ImageUploader` (`ImageUploader.Root`, `ImageUploader.Controls`, `ImageUploader.Status`, `ImageUploader.Gallery`).
  - **Interfaces:**
    - `UploadedImageItem`: `{ id: string; url: string; mimeType?: string; sizeBytes?: number }`
    - `RequestUploadUrlPayload`: `{ mimeType: UploadableMimeType; sizeBytes: number }`
    - `RequestUploadUrlResponse`: `{ uploadUrl: string; objectKey: string; publicUrl: string }`
    - `ConfirmUploadPayload`: `{ objectKey: string; mimeType: UploadableMimeType; sizeBytes: number }`
    - `ImageUploaderProps`: `{ images: UploadedImageItem[]; maxImages?: number; disabled?: boolean; onRequestUploadUrl: (payload: RequestUploadUrlPayload) => Promise<ActionResult<RequestUploadUrlResponse>>; onConfirmUpload: (payload: ConfirmUploadPayload) => Promise<ActionResult<UploadedImageItem>>; onDeleteImage?: (imageId: string) => Promise<ActionResult<unknown>>; onUploaded?: (image: UploadedImageItem) => void; onDeleted?: (imageId: string) => void; onImageClick?: (image: UploadedImageItem, index: number) => void; className?: string; children?: ReactNode }`
  - **Compression & Upload Pipeline:** Uses `browser-image-compression` (`useWebWorker: true`, `maxWidthOrHeight: 1600`, `fileType: "image/webp"`, `initialQuality: 0.78`, `maxSizeMB: 0.4`), XHR `PUT` with 60s timeout for byte-level upload progress, explicit states (`Compressing…` -> `Uploading…` -> `Saving…` -> `Saved`), cached compressed-blob **Retry** on network failure, and dual **Camera** (`capture="environment"`) + **Gallery** triggers (`min-h-11`).
- **`src/components/shared/ProofLightbox.tsx`:**
  - **Compound Exports:** `ProofLightbox` (`ProofLightbox.Root`, `ProofLightbox.Header`, `ProofLightbox.Viewer`, `ProofLightbox.ReviewPanel`).
  - **Interfaces:**
    - `ProofLightboxImage`: `{ id: string; url: string; sizeBytes?: number; uploadedAt?: Date | string; caption?: string }`
    - `ProofLightboxProps`: `{ open: boolean; onOpenChange: (open: boolean) => void; images: ProofLightboxImage[]; initialIndex?: number; title?: string; subtitle?: string; children?: ReactNode }`
    - `ProofLightboxReviewPanelProps`: `{ reviewed: boolean; feedback: string; saving?: boolean; onReviewedChange: (reviewed: boolean) => void; onFeedbackChange: (feedback: string) => void; onSave: () => void; className?: string }`
  - **Capabilities:** `1x` / `2x` zoom toggle with scrollable pan container, thumbnail strip, keyboard `ArrowLeft`/`ArrowRight` navigation, `font-mono tabular-nums` image counter & file size, and composable `ReviewPanel` ("Mark Verified" toggle + feedback input + Save).

### 2. Routes & Components Created / Wired

- **`src/lib/date-utils.ts`:** Local `YYYY-MM-DD` date utilities (`getLocalDateString`, `isValidDateString`, `shiftDateString`, `formatDisplayDate`) using UTC calendar math so `@db.Date` values stay aligned across timezones.
- **Teacher Portal:**
  - `src/components/teacher/teacher-shell.tsx`: Activated `Checklists` (`/teacher/checklists`).
  - `src/components/teacher/teacher-checklists-client.tsx` & `src/app/(teacher)/teacher/checklists/page.tsx`: Local `YYYY-MM-DD` date picker + `Yesterday | Today | Tomorrow` presets, Student/Subject filters, fast `Enter`-to-add **Checklist Builder**, **"Copy yesterday's unfinished"** button (`copyUnfinishedFromDate`), live `X/Y Done • Z Proofs` pills (`tabular-nums`), and `ProofLightbox` with `ProofLightbox.ReviewPanel` (`reviewChecklistItem()`).
  - `src/app/(teacher)/teacher/students/[studentId]/page.tsx` & `src/components/teacher/student-detail-client.tsx`: Wired `TeacherChecklistsClient` (`lockedStudentId`) directly into the **Checklists** tab.
- **Student Portal:**
  - `src/components/student/student-shell.tsx`: Activated `Checklists` (`/student/checklists`).
  - `src/components/student/student-checklists-client.tsx` & `src/app/(student)/student/checklists/page.tsx`: Multi-teacher URL switcher (`?teacher=&date=`), `Yesterday | Today | Tomorrow` quick switcher, subject-grouped cards, optimistic (`useOptimistic` + `startTransition`) checkbox toggles with strikethrough + `"Done"` badge (`toggleChecklistItem()`), thumb-friendly bottom `Drawer` per task with instructions, teacher feedback, `ImageUploader` (`createProofUploadUrl`, `confirmProofUpload`, `deleteProofImage`), and `ProofLightbox`.

### 3. `unslop` Refinements Applied

- Toned down the Checklist Builder card border from `border-accent-brand/40` to `border-primary/25` to keep chrome calm and paper-like per `DESIGN.md`.
- Kept `Review (N)` buttons on teacher checklist rows as quiet `outline` controls (`border-primary/30 text-primary`) so proof thumbnails and `Verified` badges lead visually instead of stacked dark buttons.
- Adjusted student task `Done` and `Verified` badges from `py-0 text-[11px]` to `px-2 py-0.5 text-xs` for cleaner 4px-grid vertical rhythm.

### 4. Verification Results

- `npx prisma validate`: Passed (`The schema at prisma\schema.prisma is valid 🚀`, exit code `0`).
- `npx tsc --noEmit`: Passed with zero errors (exit code `0`).
- `npm run build`: Passed cleanly (exit code `0`); compiled and prerendered `/teacher/checklists` (`◐ Partial Prerender`), `/teacher/students/[studentId]` (`◐ Partial Prerender`), `/student/checklists` (`◐ Partial Prerender`), and all existing routes.

### 5. Handoff Notes for Prompt 9 (Phase 4 — Strictly Timed Exam Engine & Written CQ Exams)

- **Reuse `ImageUploader` & `ProofLightbox`:** Both components in `src/components/shared/` are storage-agnostic via callback props; Phase 4 Written CQ student answer uploads (`createWrittenUploadUrl`, `confirmWrittenUpload`, `deleteWrittenImage`) and teacher grading inspection can plug directly into `ImageUploader` and `ProofLightbox`.
- **Navigation Activation:** Enable `Exams` in `src/components/teacher/teacher-shell.tsx` (`/teacher/exams`) and `src/components/student/student-shell.tsx` (`/student/exams`), and `Grading` in `teacher-shell.tsx` (`/teacher/grading`) as Phase 4–5 routes are built.


---

## Prompt 9 — Phase 4 Backend (Timer Engine, Written CQ & Finalizer)

### 1. Prisma Schema Additions (`prisma/schema.prisma`)

- **Enums Added:**
  - `ExamType`: `WRITTEN_CQ`, `MCQ`
  - `ExamStatus`: `DRAFT`, `PUBLISHED`, `ARCHIVED`
  - `AttemptStatus`: `IN_PROGRESS`, `SUBMITTED`, `AUTO_SUBMITTED`, `MISSED`
  - `NotificationType`: `MISSED_SUBMISSION`, `EXAM_SUBMITTED`, `JOIN_REQUEST`
- **Models Added:**
  - `Exam`: `id` (`cuid`), `teacherId`, `subjectId`, `title`, `topic?`, `instructions?`, `type`, `durationMinutes`, `totalMarks`, `questionPaperUrl?`, `questionPaperKey?`, `status` (default `DRAFT`), `availableFrom?`, `availableUntil?`, `createdAt`, `updatedAt`, relations to `User` (`"TeacherExams"`), `Subject`, `ExamAssignment[]`, `ExamAttempt[]`, `@@index([teacherId, status])`, `@@index([subjectId])`.
  - `ExamAssignment`: `id` (`cuid`), `examId`, `studentId`, `assignedAt`, `dueAt?`, `@@unique([examId, studentId])`, `@@index([studentId])`.
  - `ExamAttempt`: `id` (`cuid`), `examId`, `studentId`, `teacherId`, `startedAt`, `endsAt`, `submittedAt?`, `status` (default `IN_PROGRESS`), `score?`, `gradedAt?`, `teacherFeedback?`, `@@unique([examId, studentId])`, `@@index([teacherId, status])`, `@@index([status, endsAt])`.
  - `WrittenSubmissionImage`: `id` (`cuid`), `attemptId`, `objectKey` (`@unique`), `url`, `pageNumber`, `uploadedAt`, `@@index([attemptId, pageNumber])`.
  - `Notification`: `id` (`cuid`), `userId`, `type`, `title`, `message`, `metadata?` (`Json`), `isRead` (default `false`), `createdAt`, `@@index([userId, isRead, createdAt])`.
- **Updated Relations:**
  - `User`: added `teacherExams Exam[] @relation("TeacherExams")`, `examAssignments ExamAssignment[]`, `examAttempts ExamAttempt[]`, `notifications Notification[]`.
  - `Subject`: added `exams Exam[]`.
- **Database Sync:** Pushed to PostgreSQL via `npx prisma db push` and regenerated `@prisma/client` (`v6.19.3`).

### 2. Constants, Clock-Skew Endpoint & Cron Sweeper

- **Grace Window & Upload Constants (`src/server/validators/exams.ts`):**
  - `export const WRITTEN_UPLOAD_GRACE_MS = 15_000` (15-second network grace buffer strictly for confirming an already-started mobile upload via `attachWrittenAnswerImage` or `submitWrittenExam`; new upload URLs via `createWrittenAnswerUploadUrl` are rejected strictly at `Date.now() > attempt.endsAt.getTime()`).
  - `export const ALLOWED_WRITTEN_ANSWER_MIME_TYPES = ["image/jpeg", "image/webp", "image/png"]`
  - `export const ALLOWED_QUESTION_PAPER_MIME_TYPES = ["image/jpeg", "image/webp", "image/png", "application/pdf"]`
  - `export const MAX_WRITTEN_ANSWER_SIZE_BYTES = 2 * 1024 * 1024` (2 MB)
  - `export const MAX_QUESTION_PAPER_SIZE_BYTES = 10 * 1024 * 1024` (10 MB)
  - `export const MAX_WRITTEN_PAGES_PER_ATTEMPT = 20`
- **Clock-Skew Sync (`src/app/api/time/route.ts`):**
  - `export async function GET()`: calls `await connection()` (Next.js 16 `cacheComponents` dynamic opt-in) and returns `{ serverNowMs: Date.now() }` with `Cache-Control: no-store, no-cache, must-revalidate`.
- **Proactive Cron Sweeper (`src/app/api/cron/expire-attempts/route.ts`):**
  - `export async function POST(request: Request)`: validates `Authorization: Bearer ${env.CRON_SECRET}` using `timingSafeStringEqual()`, calls `sweepExpiredAttempts({ limit: 100 })`, and returns `{ ok: true, checkedCount, finalizedCount, missedCount, autoSubmittedCount, serverNowMs }` with `Cache-Control: no-store`.

### 3. Exported DAL & Server Action Signatures

- **`src/server/dal/exam-finalizer.ts`:**
  - `export async function finalizeExpiredAttempt(attemptId: string, options?: { now?: Date }): Promise<FinalizeAttemptResult>` — runs inside `prisma.$transaction`, atomically claims `updateMany({ where: { id: attemptId, status: "IN_PROGRESS", endsAt: { lt: cutoff } } })` (`cutoff = now - WRITTEN_UPLOAD_GRACE_MS`) so concurrent cron + lazy sweeps never produce duplicate `MISSED_SUBMISSION` alerts. For `WRITTEN_CQ`: 0 images -> `MISSED` + `Notification(MISSED_SUBMISSION)`; >= 1 image -> `AUTO_SUBMITTED`.
  - `export async function sweepExpiredAttempts(options?: { teacherId?: string; studentId?: string; examId?: string; limit?: number }): Promise<SweepExpiredAttemptsResult>` — sweeps up to `limit` (default `100`, max `200`) expired `IN_PROGRESS` attempts in chunks of 5.
- **`src/server/dal/exams.ts`:**
  - `export async function assertTeacherHasApprovedStudents(teacherId: string, studentIds: string[], db?: Prisma.TransactionClient | typeof prisma): Promise<string[]>`
  - `export const getTeacherExams: (filters?: { type?: ExamType; status?: ExamStatus; subjectId?: string }) => Promise<TeacherExamListItem[]>` *(runs `sweepExpiredAttempts({ teacherId })`)*
  - `export const getTeacherExamDetail: (examId: string) => Promise<...>` *(runs `sweepExpiredAttempts({ teacherId, examId })`)*
  - `export const getTeacherNotifications: (limit?: number) => Promise<...>` *(runs `sweepExpiredAttempts({ teacherId })`)*
  - `export const getStudentExams: (filters?: { teacherId?: string }) => Promise<StudentExamListItem[]>` *(runs `sweepExpiredAttempts({ studentId })`)*
  - `export const getStudentExamBriefing: (examId: string) => Promise<...>` *(runs `sweepExpiredAttempts({ studentId, examId })`, omits `questionPaperUrl` before start)*
  - `export const getStudentExamRoom: (examId: string) => Promise<...>` *(runs `sweepExpiredAttempts({ studentId, examId })`)*
  - `export async function startExamAttemptForStudent(studentId: string, examId: string): Promise<StartExamAttemptDalResult>` *(returns existing attempt unchanged on refresh/device switch; computes `endsAt = startedAt + durationMinutes * 60_000` with `P2002` concurrency fallback)*
  - **Dashboard Lazy Sweeps Wired:** `src/app/(teacher)/teacher/dashboard/page.tsx` (`sweepExpiredAttempts({ teacherId })`) and `src/app/(student)/student/dashboard/page.tsx` (`sweepExpiredAttempts({ studentId })`).
- **`src/server/actions/exams.ts`:**
  - `export async function createQuestionPaperUploadUrl(input: CreateQuestionPaperUploadUrlInput): Promise<ActionResult<QuestionPaperUploadUrlResult>>`
  - `export async function createWrittenExam(input: CreateWrittenExamInput): Promise<ActionResult<WrittenExamRecord>>`
  - `export async function updateWrittenExam(input: UpdateWrittenExamInput): Promise<ActionResult<WrittenExamRecord>>`
  - `export async function assignExamStudents(input: AssignExamStudentsInput): Promise<ActionResult<{ examId: string; assignedCount: number }>>`
  - `export async function deleteWrittenExam(examId: string): Promise<ActionResult<{ examId: string }>>`
  - `export async function startExamAttempt(examId: string): Promise<ActionResult<StartExamAttemptResult>>`
- **`src/server/actions/written-exams.ts`:**
  - `export async function createWrittenAnswerUploadUrl(input: CreateWrittenAnswerUploadUrlInput): Promise<ActionResult<WrittenAnswerUploadUrlResult>>` *(rejects strictly at `Date.now() > attempt.endsAt.getTime()` or `status !== "IN_PROGRESS"`)*
  - `export async function attachWrittenAnswerImage(input: AttachWrittenAnswerImageInput): Promise<ActionResult<WrittenSubmissionImageRecord>>` *(allows `WRITTEN_UPLOAD_GRACE_MS = 15_000`, verifies R2 `HeadObject`)*
  - `export async function deleteWrittenAnswerImage(input: DeleteWrittenAnswerImageInput): Promise<ActionResult<{ imageId: string }>>`
  - `export async function submitWrittenExam(input: SubmitWrittenExamInput): Promise<ActionResult<SubmitWrittenExamResult>>` *(requires >= 1 image, sets `SUBMITTED`, creates `EXAM_SUBMITTED` notification)*
  - `export async function gradeWrittenAttempt(input: GradeWrittenAttemptInput): Promise<ActionResult<GradeWrittenAttemptResult>>` *(Teacher: scoped by `teacherId`, validates `0 <= score <= totalMarks`)*

### 4. Verification Results

- `npx prisma validate`: Passed (`The schema at prisma\schema.prisma is valid 🚀`, exit code `0`).
- `npx prisma db push` & `npx prisma generate`: Passed (`Your database is now in sync with your Prisma schema` & `Generated Prisma Client (v6.19.3)`, exit code `0`).
- `npx tsc --noEmit`: Passed with zero errors (exit code `0`).
- `npm run build`: Passed cleanly (exit code `0`); compiled `ƒ /api/time`, `ƒ /api/cron/expire-attempts`, and all existing routes.

### 5. Handoff Notes for Prompt 10 (Phase 4 Frontend) & Phase 5

- **Clock-Skew Sync in Exam Room:** Fetch `/api/time` (`cache: "no-store"`) on mount, compute `clockOffsetMs = serverNowMs - Date.now()`, and calculate remaining time as `endsAtMs - (Date.now() + clockOffsetMs)` on a `250ms` interval + `visibilitychange` listener.
- **Written CQ Upload & Lightbox:** Wire `ImageUploader` in `/student/exams/[examId]/room` to `createWrittenAnswerUploadUrl`, `attachWrittenAnswerImage`, and `deleteWrittenAnswerImage` (calling `submitWrittenExam` on final submit), and wire `ProofLightbox` in `/teacher/exams/[examId]` to `gradeWrittenAttempt`.
- **Navigation Activation:** Enable `Exams` in `src/components/teacher/teacher-shell.tsx` (`/teacher/exams`) and `src/components/student/student-shell.tsx` (`/student/exams`).
- **Phase 5 MCQ Extension Hook (`src/server/dal/exam-finalizer.ts`):** `finalizeExpiredAttempt()` already branches on `attempt.exam.type === "WRITTEN_CQ"` vs `MCQ`; Phase 5 should replace the `MCQ` fallback branch inside the same `prisma.$transaction` with `McqAnswer` + `McqOption` auto-grading (`score`, `gradedAt`, and `EXAM_SUBMITTED` notification if appropriate) while keeping the atomic `updateMany({ where: { id, status: "IN_PROGRESS", endsAt: { lt: cutoff } } })` guard unchanged.


---

## Prompt 10 — Phase 4 Frontend (Written CQ & Exam Room)

### 1. `AuthoritativeTimer` Prop API (`src/components/student/AuthoritativeTimer.tsx`)

- **Props (`AuthoritativeTimerProps`):**
  - `endsAt: Date | string` — Authoritative server expiration timestamp.
  - `onExpire?: () => void` — Fired once immediately when corrected remaining time reaches `00:00`.
  - `size?: "default" | "compact"` — `"default"` for sticky Exam Room header (`min-h-10`), `"compact"` for `/student/exams` Active list badges.
  - `className?: string`
- **Exported Helpers:** `formatRemainingMs(remainingMs)`, `getTimerUrgency(remainingMs)`, `TimerUrgency` (`"neutral" | "warning" | "critical" | "expired"`).
- **Clock Sync & Resilience:**
  - Fetches `GET /api/time` (`cache: "no-store"`) on mount and on `document.visibilitychange` (`visible`), compensating for request round-trip midpoint (`offsetRef.current = data.serverNowMs - midpointLocal`).
  - Recalculates `endsAtMs - (Date.now() + offsetRef.current)` on a `250ms` interval, `visibilitychange`, and `window` `focus`.
  - Transitions cleanly with non-color-only cues: neutral (`Clock`), amber `< 5 min` (`AlertTriangle` + `Low time`), red `< 1 min` (`AlertCircle` + `Final min`, `motion-safe:animate-pulse`), and expired (`Time up`).

### 2. Routes & Components Created / Updated

- **Backend Additions for Page Reorder & Student History:**
  - `src/server/validators/exams.ts` & `src/server/actions/written-exams.ts`: Added `reorderWrittenAnswerImagesSchema` and `reorderWrittenAnswerImages()` (`attempt.status === "IN_PROGRESS"` and `Date.now() <= endsAt` enforced inside `prisma.$transaction`).
  - `src/server/dal/exams.ts`: Added `getTeacherStudentExamHistory(studentId)` (with `sweepExpiredAttempts({ teacherId, studentId })`).
- **Navigation Activation:**
  - `src/components/teacher/teacher-shell.tsx`: Enabled `Exams` (`/teacher/exams`).
  - `src/components/student/student-shell.tsx`: Enabled `Exams` (`/student/exams`).
- **Teacher Portal:**
  - `src/app/(teacher)/teacher/exams/page.tsx` & `src/components/teacher/teacher-exams-client.tsx`: Filterable exam hub (`?type=`, `?status=`, `?subject=`) + `Create Exam` CTA.
  - `src/app/(teacher)/teacher/exams/new/page.tsx` & `src/components/teacher/teacher-exam-new-client.tsx`: Written CQ creation flow (Subject, Title, Topic, Duration, Total Marks, Prompt, optional Question Paper upload via `createQuestionPaperUploadUrl()`, Approved Student multi-select with "Select Subject Students" helper, Save Draft / Publish).
  - `src/app/(teacher)/teacher/exams/[examId]/page.tsx` & `src/components/teacher/teacher-exam-detail-client.tsx`: Live attempt monitor (`Not Started`, `In Progress`, `Submitted`, `Auto-Submitted`, `Missed`), Publish/Unpublish, Assign Students modal, Delete confirmation, and side-by-side **Grading Drawer/Modal** reusing `ProofLightbox.Root` + `ProofLightbox.Header` + `ProofLightbox.Viewer` alongside score (`0..totalMarks`) and feedback inputs (`gradeWrittenAttempt()`).
  - `src/app/(teacher)/teacher/students/[studentId]/page.tsx` & `src/components/teacher/student-detail-client.tsx`: Wired `getTeacherStudentExamHistory()` into the **Exams** tab.
- **Student Portal:**
  - `src/app/(student)/student/exams/page.tsx` & `src/components/student/student-exams-client.tsx`: Teacher filter pills (`?teacher=`) and assigned exams grouped by **Active & In Progress** (with live `AuthoritativeTimer`), **Upcoming**, and **Completed & Missed**.
  - `src/app/(student)/student/exams/[examId]/page.tsx` & `src/components/student/student-exam-briefing-client.tsx`: Exam Briefing with rules, `Start Exam` confirmation dialog warning timer cannot be paused (`startExamAttempt()`), resume/finalizing states, and post-attempt score/feedback card.
  - `src/app/(student)/student/exams/[examId]/room/page.tsx` & `src/components/student/student-exam-room-client.tsx`: Sticky `AuthoritativeTimer`, zoomable question paper (`ProofLightbox`) + prompt, `ImageUploader` for compressed answer pages, numbered `Page 1, Page 2…` cards with Up/Down reorder (`reorderWrittenAnswerImages()`) and Delete (`deleteWrittenAnswerImage()`), Submit confirmation (`submitWrittenExam()`), and immediate `00:00` lock banner + redirect to `/student/exams/[examId]`.

### 3. `web-design-guidelines` Audit Fixes

- Added `suppressHydrationWarning` on `AuthoritativeTimer`'s countdown `<span>` to prevent SSR-to-client second-boundary hydration mismatches while preserving `tabular-nums` and `translate="no"`.
- Added explicit `width` and `height` attributes to `<img>` elements in `student-exam-room-client.tsx` (question paper preview `800x600`, answer page thumbnails `64x64`) to prevent CLS.
- Verified `overscroll-contain` on all dialogs and the side-by-side Grading Drawer, `text-base sm:text-sm` on mobile inputs (preventing iOS Safari auto-zoom), `min-h-11` (`44px+`) touch targets, and `motion-safe:animate-pulse` for `prefers-reduced-motion`.

### 4. Verification Results

- `npx tsc --noEmit`: Passed with zero errors (exit code `0`).
- `npm run build`: Passed cleanly (exit code `0`); compiled all routes including `/teacher/exams`, `/teacher/exams/new`, `/teacher/exams/[examId]`, `/student/exams`, `/student/exams/[examId]`, and `/student/exams/[examId]/room` (`◐ Partial Prerender`).

### 5. Handoff Notes for Prompt 11 & Prompt 12 (Phase 5 — MCQ Exam Engine & JSON Ingestion)

- **`/teacher/exams/[examId]` (`src/components/teacher/teacher-exam-detail-client.tsx`):**
  - Currently branches on `exam.type === "WRITTEN_CQ"` for the Publish/Unpublish toggle, `Pages` column in the attempt table, and the `Grade` button opening the `ProofLightbox` Grading Drawer.
  - For Phase 5 `MCQ` exams, add an `exam.type === "MCQ"` section (question list, correct option stats, and per-student MCQ response breakdown) and wire `publishMcqExam` / `deleteMcqExam` actions alongside the existing `WRITTEN_CQ` branch.
- **`/student/exams/[examId]/room` (`src/components/student/student-exam-room-client.tsx`):**
  - Already branches on `room.exam.type === "MCQ"` at the top of `StudentExamRoomClient`, preserving the sticky `AuthoritativeTimer` bar and `handleExpire` lockout.
  - Replace the Phase 5 `MCQ Exam Runner` placeholder card with the single-select radio option cards, auto-save (`selectMcqAnswer`), and instant auto-grading submit (`submitMcqExam`).


---

## Prompt 11 — Phase 5 Backend (MCQ Ingestion & Grading)

### 1. Prisma Schema Additions (`prisma/schema.prisma`)

- **New Models:**
  - `McqQuestion`: `id` (`cuid`), `examId`, `questionText`, `options` (`String[]`, 4 strings validated by Zod), `correctOptionIndex` (`Int`, `0..3`), `marks` (`Float`, default `1`), `explanation?`, `sortOrder` (`Int`), relations to `Exam` (`onDelete: Cascade`) and `McqAnswer[]`, `@@index([examId, sortOrder])`.
  - `McqAnswer`: `id` (`cuid`), `attemptId`, `questionId`, `selectedOptionIndex` (`Int`, `0..3`), `isCorrect` (`Boolean`, computed server-side), `answeredAt` (`DateTime` `@default(now())`), relations to `ExamAttempt` (`onDelete: Cascade`) and `McqQuestion` (`onDelete: Cascade`), `@@unique([attemptId, questionId])` (database-level Single-Select Lock), `@@index([attemptId])`.
- **Updated Relations:**
  - `Exam`: added `mcqQuestions McqQuestion[]`.
  - `ExamAttempt`: added `mcqAnswers McqAnswer[]`.
- **Database Sync:** Pushed to PostgreSQL via `npx prisma db push` and regenerated `@prisma/client` (`v6.19.3`).

### 2. JSON Ingestion Schema & Validators (`src/server/validators/mcq-json.ts`)

- **Constants:**
  - `MAX_MCQ_JSON_BYTES = 512 * 1024` (512 KB payload cap)
  - `MAX_MCQ_QUESTIONS = 200` (max questions per exam)
  - `MCQ_ANSWER_GRACE_MS = 3_000` (3-second network grace for `lockMcqAnswer`)
- **Schemas:**
  - `mcqQuestionInputSchema`: `{ question: string (3..2000), options: tuple of 4 non-empty strings (case-insensitive distinct), correctAnswerIndex: int 0..3, marks: number > 0 && <= 100 (default 1), explanation?: string (<= 1000) }`
  - `mcqExamIngestionSchema`: `{ subjectId: cuid, title: string (3..150), topic: string (1..120), durationMinutes: int 1..180, studentIds: cuid[] (min 1, max 200), questions: mcqQuestionInputSchema[] (min 1, max 200) }`
  - `lockMcqAnswerSchema`: `{ attemptId: cuid, questionId: cuid, selectedOptionIndex: int 0..3 }`
  - `finalizeMcqAttemptSchema`: `{ attemptId: cuid, trigger: "MANUAL" | "EXPIRED" }`
- **Helpers:**
  - `formatZodPath(path)`: formats Zod issue paths into dot/bracket notation (e.g., `questions[4].correctAnswerIndex`).
  - `parseMcqJsonString(rawJson)`: enforces the 512 KB byte cap and parses JSON safely with line/column syntax error reporting.

### 3. Exported DAL, Finalizer & Server Actions

- **`src/server/dal/exam-finalizer.ts`:**
  - `gradeMcqAttemptInTx(tx, params)`: shared internal transactional helper that sums `question.marks` for `isCorrect` persisted `McqAnswer` rows, updates `ExamAttempt` (`score`, `gradedAt`, `submittedAt`), and creates an `EXAM_SUBMITTED` `Notification` for the teacher.
  - `finalizeExpiredAttempt(attemptId, options)`: extended the `MCQ` branch to call `gradeMcqAttemptInTx` with `submittedAt: attempt.endsAt` and `trigger: "EXPIRED"`, ensuring the 1-minute cron (`/api/cron/expire-attempts`) and all DAL lazy sweeps grade MCQ attempts identically.
  - `export async function finalizeMcqAttemptInDal(attemptId: string, trigger: "MANUAL" | "EXPIRED", options?: { studentId?: string; now?: Date }): Promise<FinalizeMcqAttemptDalResult>`: atomically claims `IN_PROGRESS` via `updateMany`, grades via `gradeMcqAttemptInTx`, and returns `McqGradedResult` (`score`, `totalMarks`, `percentage`, `correctCount`, `wrongCount`, `unansweredCount`, and per-question review with `correctOptionIndex` and `explanation`). Idempotent under concurrent timer/cron execution.
- **`src/server/dal/mcq-exams.ts`:**
  - `export const getActiveMcqAttempt: (examId: string) => Promise<ActiveMcqAttemptData | null>` *(React `cache()`, `requireStudent()`, runs `sweepExpiredAttempts({ studentId, examId })`)*
  - `export const getMcqAttemptResult: (examId: string) => Promise<McqGradedResult | null>` *(React `cache()`, `requireStudent()`, runs `sweepExpiredAttempts({ studentId, examId })`, returns `null` if `status === "IN_PROGRESS"`)*
  - `export const getTeacherMcqAnalytics: (examId: string) => Promise<TeacherMcqAnalyticsData | null>` *(React `cache()`, `requireTeacher()`, runs `sweepExpiredAttempts({ teacherId, examId })`, returns summary metrics—average/high/low score, completion rate, average time—plus student scoreboard and per-question accuracy %)*
- **`src/server/actions/mcq-exams.ts`:**
  - `export async function ingestMcqExamFromJson(input: IngestMcqExamInput): Promise<ActionResult<IngestMcqExamResult>>` *(Teacher: accepts raw JSON string or `{ rawJson, ...metadataOverrides }`, validates 512 KB + JSON syntax + `mcqExamIngestionSchema`, verifies `assertTeacherOwnsSubjects` and `assertTeacherHasApprovedStudents`, atomically creates `Exam` (`type: "MCQ"`, `status: "PUBLISHED"`), `McqQuestion[]`, and `ExamAssignment[]`)*
  - `export async function lockMcqAnswer(input: LockMcqAnswerInput): Promise<ActionResult<LockMcqAnswerResult>>` *(Student: verifies ownership, `IN_PROGRESS`, and `Date.now() <= endsAt + 3_000`; computes `isCorrect` server-side; catches Prisma `P2002` and returns `{ ok: false, code: "ALREADY_LOCKED" }`; returns only `{ questionId, selectedOptionIndex, locked: true }`)*
  - `export async function finalizeMcqAttempt(attemptId: string, trigger: "MANUAL" | "EXPIRED"): Promise<ActionResult<McqGradedResult>>` *(Student: delegates to `finalizeMcqAttemptInDal`, revalidates student & teacher exam routes)*

### 4. Answer-Key Sanitization Guarantees

- **`getActiveMcqAttempt(examId)`** queries `McqQuestion` with an explicit `select` containing only `{ id, sortOrder, questionText, options, marks }` and `McqAnswer` with only `{ questionId, selectedOptionIndex }`. Neither `correctOptionIndex`, `explanation`, nor `isCorrect` is fetched from PostgreSQL or serialized in RSC props while `status === "IN_PROGRESS"`.
- **`lockMcqAnswer()`** computes `isCorrect` strictly on the server and returns only `{ questionId, selectedOptionIndex, locked: true }`.
- **`getMcqAttemptResult(examId)`** explicitly filters `status: { not: "IN_PROGRESS" }`, returning `null` if the attempt is still active.

### 5. Verification Results

- `npx prisma validate`: Passed (`The schema at prisma\schema.prisma is valid 🚀`, exit code `0`).
- `npx prisma db push` & `npx prisma generate`: Passed (`Your database is now in sync with your Prisma schema` & `Generated Prisma Client (v6.19.3)`, exit code `0`).
- `npx tsc --noEmit`: Passed with zero errors (exit code `0`).
- `npm run build`: Passed cleanly (exit code `0`).

### 6. Handoff Notes for Prompt 12 (Phase 5 Frontend — MCQ Ingestion Studio, Exam Room & Analytics)

- **Teacher JSON Ingestion Studio (`/teacher/exams/new-mcq`):**
  - Collect metadata (`subjectId`, `title`, `topic`, `durationMinutes`, `studentIds`) and raw JSON (paste editor, `.json` file upload capped at 512 KB, and sample template loader).
  - Run `mcqExamIngestionSchema.safeParse` client-side for live preview & exact path error highlighting (using `formatZodPath`), then submit via `ingestMcqExamFromJson()`.
- **Student MCQ Exam Room (`/student/exams/[examId]/room`) & Result (`/student/exams/[examId]/result`):**
  - Load active attempt via `getActiveMcqAttempt(examId)` alongside `AuthoritativeTimer`.
  - On option click, immediately set optimistic locked state and call `lockMcqAnswer({ attemptId, questionId, selectedOptionIndex })`; handle `ALREADY_LOCKED` gracefully.
  - On manual finish or `AuthoritativeTimer` `onExpire`, call `finalizeMcqAttempt(attemptId, "MANUAL" | "EXPIRED")` and transition to `/student/exams/[examId]/result` (backed by `getMcqAttemptResult(examId)`).
- **Teacher MCQ Analytics (`/teacher/exams/[examId]`):**
  - When `exam.type === "MCQ"`, load `getTeacherMcqAnalytics(examId)` to render summary cards (Average/High/Low Score, Completion Rate, Average Time), Student Scoreboard table, and Per-Question Accuracy Breakdown.

---

## Prompt 12 — Phase 5 Frontend (MCQ Studio, Room & Results)

### 1. Routes & Components Created / Updated

- **Teacher MCQ JSON Ingestion Studio:**
  - `src/app/(teacher)/teacher/exams/new-mcq/page.tsx` & `src/components/teacher/teacher-mcq-new-client.tsx`: Metadata controls (`subjectId`, `durationMinutes`, `title`, `topic`, approved student multi-select with `Subject Students` / `Select All` / `Clear`), monospace JSON editor (`spellCheck={false}`), `.json` file upload (512 KB cap), `Load Sample` template button, and sticky **Live Validation & Preview** pane running `parseMcqJsonString`, per-question `mcqQuestionInputSchema`, and `mcqExamIngestionSchema` with `formatZodPath` error highlighting and green-marked correct options before publishing via `ingestMcqExamFromJson()`.
  - `src/components/teacher/teacher-exams-client.tsx`: Added `New MCQ (JSON)` CTA linking to `/teacher/exams/new-mcq` in both the header and empty state.
- **Teacher MCQ Analytics:**
  - `src/components/teacher/teacher-mcq-analytics.tsx`, `src/app/(teacher)/teacher/exams/[examId]/page.tsx`, & `src/components/teacher/teacher-exam-detail-client.tsx`: When `exam.type === "MCQ"`, fetches `getTeacherMcqAnalytics(examId)` and renders 4 KPI summary cards (Average Score, High/Low, Completion Rate, Avg. Time Taken), responsive Student Scoreboard (cards on mobile, table on desktop with `tabular-nums`), and **Question Difficulty Breakdown** (accuracy %, non-color-only difficulty badge, progress bar, and marked answer key + explanation).
- **Student Mobile MCQ Exam Room:**
  - `src/components/student/student-mcq-room-client.tsx` & `src/app/(student)/student/exams/[examId]/room/page.tsx`: Branches `room.exam.type === "MCQ"` to load `getActiveMcqAttempt(examId)` and render a sticky top bar (`AuthoritativeTimer`, `X / N Answered` badge, collapsible Question Navigator Palette), large thumb-friendly 4-option cards (`min-h-12`, safe wrapping), synchronous `lockingSetRef` + optimistic lock -> `lockMcqAnswer()` with permanent disabled state and `Lock` indicator, Prev/Next navigation, Finish confirmation dialog showing unanswered count, and `00:00` auto-submit via `finalizeMcqAttempt(attemptId, "EXPIRED")` redirecting straight to `/student/exams/[examId]/result`.
- **Student Instant Result Screen:**
  - `src/app/(student)/student/exams/[examId]/result/page.tsx` & `src/components/student/student-mcq-result-client.tsx`: Backed by `getMcqAttemptResult(examId)`, renders score summary (`score / totalMarks`, `percentage%`, Correct/Wrong/Skipped counts with `tabular-nums`), review filter (`All`, `Wrong & Skipped`, `Correct`), and question-by-question answer review with chosen option, correct option, and explanation.
  - `src/components/student/student-exam-briefing-client.tsx`: Added `View Detailed Results & Answer Key` link to `/student/exams/[examId]/result` when an MCQ attempt is completed.

### 2. Answer-Key Privacy Verification

- Verified zero references to `correctOptionIndex`, `correctAnswerIndex`, or `isCorrect` in `src/app/(student)/student/exams/[examId]/room/page.tsx` and `src/components/student/student-mcq-room-client.tsx`.
- Active MCQ rooms exclusively consume `getActiveMcqAttempt(examId)` (which strips `correctOptionIndex`, `explanation`, and `isCorrect` at the Prisma `select` level) and `lockMcqAnswer()` (which returns only `{ questionId, selectedOptionIndex, locked: true }`).

### 3. `unslop` Mobile Refinements Applied

- Aligned `StudentMcqRoomClient` and `StudentMcqResultClient` spacing strictly to the 4px grid (`p-4`, `space-y-3`, `gap-3`, `px-4 py-3`).
- Used `px-4 sm:px-6` on mobile `CardHeader` / `CardContent` containers so long MCQ question and option text gets maximum horizontal width at `375px` without horizontal overflow, and added `min-w-[min(100%,14rem)]` on result option rows so status badges wrap cleanly below long option text.
- Tightened helper copy to calm, period-free concise labels per `unslop` copy guidelines.

### 4. Verification Results

- `npx prisma validate`: Passed (`The schema at prisma\schema.prisma is valid 🚀`, exit code `0`).
- `npx tsc --noEmit`: Passed with zero errors (exit code `0`).
- `npm run build`: Passed cleanly (exit code `0`); compiled `/teacher/exams/new-mcq`, `/teacher/exams/[examId]`, `/student/exams/[examId]/room`, `/student/exams/[examId]/result` (`◐ Partial Prerender`), and all existing routes.

### 5. Handoff Notes for Prompt 13 (Phase 6 — Unified Dashboards, Notifications, Security Hardening & Deployment)

- **Unified Dashboards (`src/server/dal/dashboards.ts`):** Aggregate teacher KPIs (active students, today's checklist completion %, pending CQ gradings, unread `MISSED_SUBMISSION` alerts) and student daily focus / recent graded MCQ & CQ results.
- **Notification Center:** Wire `markNotificationRead` / `markAllNotificationsRead` actions (`where: { userId: session.user.id }`) and a top-bar Notification Bell in `TeacherShell` / `StudentShell`.
- **Resilience & Testing:** Add `loading.tsx` and `error.tsx` boundaries inside `(teacher)` and `(student)` route groups, execute the full multi-tenant IDOR audit, and add Vitest + Playwright verification suites.


---

## Prompt 13 — Phase 6 (Dashboards, Rate Limits & IDOR Audit)

### 1. Database Composite Indexes (`prisma/schema.prisma`)

- **`DailyChecklist`:** Added `@@index([teacherId, date, studentId])` to accelerate per-teacher daily checklist completion queries.
- **`ExamAttempt`:** Added `@@index([teacherId, status, startedAt])` to accelerate teacher pending CQ grading queues and analytics.
- **`Notification`:** Updated to `@@index([userId, isRead, createdAt(sort: Desc)])` to optimize unread notification bell and `MISSED_SUBMISSION` alert feeds.
- **Database Sync:** Ran `npx prisma validate`, `npx prisma db push`, and `npx prisma generate` (`@prisma/client` `v6.19.3`) with zero errors.

### 2. Rate-Limiter Configuration (`src/lib/rate-limit.ts`)

- Implemented distributed sliding-window rate limiting (`checkRateLimit()`, `consumeRateLimit()`, `clearRateLimit()`) backed by Upstash Redis REST `/pipeline` (`ZREMRANGEBYSCORE`, `ZADD`, `ZCARD`, `PEXPIRE`) when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are configured, with automatic fallback to a bounded in-memory sliding-window `Map` for local development.
- **Wired Endpoints:**
  - Credentials student login (`src/lib/auth.ts`): `5 req / 15 min / IP` (`student-login:${ip}`).
  - Invite code join requests (`src/server/actions/roster.ts` -> `requestJoinTeacher`): `10 req / 60 min / user` (`join-teacher:${studentId}`).
  - Presigned R2 upload URL generation (`30 req / 10 min / user`):
    - `src/server/actions/uploads.ts` (`createProofUploadUrl`, `upload-url:${studentId}`)
    - `src/server/actions/written-exams.ts` (`createWrittenAnswerUploadUrl`, `upload-url:${studentId}`)
    - `src/server/actions/exams.ts` (`createQuestionPaperUploadUrl`, `upload-url:${teacherId}`)

### 3. Multi-Tenant IDOR Audit Checklist & Hardening

Audited every file in `src/server/actions/*` and `src/app/api/*`:
- `src/server/actions/onboarding.ts` (`completeOnboarding`): Scoped to `session.user.id` and `role: null` guard. **Passed.**
- `src/server/actions/roster.ts` (`requestJoinTeacher`, `reviewJoinRequest`, `createStudentWithAccessCode`, `regenerateStudentAccessCode`, `archiveStudentLink`): All derive `teacherId`/`studentId` from `requireTeacher()`/`requireStudent()`, verify `assertTeacherOwnsSubjects`, and filter mutations by `teacherId`. **Passed + upgraded `requestJoinTeacher` to sliding-window rate limiter.**
- `src/server/actions/subjects.ts` (`createSubject`, `updateSubject`, `deleteSubject`, `syncStudentSubjects`): All derive `teacherId` from `requireTeacher()`, verify `assertTeacherOwnsSubjects` and `assertTeacherHasStudent`. **Passed.**
- `src/server/actions/checklists.ts` (`upsertDailyChecklist`, `toggleChecklistItem`, `reviewChecklistItem`): All derive `teacherId`/`studentId` from session guards and enforce `APPROVED` `TeacherStudent` link + subject ownership. **Passed.**
- `src/server/actions/uploads.ts` (`createProofUploadUrl`, `confirmProofUpload`, `deleteProofImage`): Enforce `studentId` ownership, `APPROVED` link, `tenants/${teacherId}/students/${studentId}/proofs/${checklistItemId}/` prefix, and `HeadObject` verification. **Passed + added `30 req / 10 min` upload rate limit.**
- `src/server/actions/exams.ts` (`createQuestionPaperUploadUrl`, `createWrittenExam`, `updateWrittenExam`, `assignExamStudents`, `deleteWrittenExam`, `startExamAttempt`): All scope mutations by `teacherId` or `studentId`, verify `assertTeacherOwnsSubjects`, `assertTeacherHasApprovedStudents`, and `ExamAssignment` + `APPROVED` link. **Passed + added `30 req / 10 min` upload rate limit on `createQuestionPaperUploadUrl`.**
- `src/server/actions/written-exams.ts` (`createWrittenAnswerUploadUrl`, `attachWrittenAnswerImage`, `deleteWrittenAnswerImage`, `reorderWrittenAnswerImages`, `submitWrittenExam`, `gradeWrittenAttempt`): Student actions filter by `studentId` and `tenants/${attempt.teacherId}/students/${studentId}/exams/${attempt.id}/` prefix; `gradeWrittenAttempt` filters by `teacherId`. **Passed + added `30 req / 10 min` upload rate limit on `createWrittenAnswerUploadUrl`.**
- `src/server/actions/mcq-exams.ts` (`ingestMcqExamFromJson`, `lockMcqAnswer`, `finalizeMcqAttempt`): `ingestMcqExamFromJson` verifies `assertTeacherOwnsSubjects` and `assertTeacherHasApprovedStudents`; `lockMcqAnswer` and `finalizeMcqAttempt` filter by `studentId` and never leak `correctOptionIndex` or `isCorrect`. **Passed.**
- `src/server/actions/notifications.ts` (`markNotificationRead`, `markAllNotificationsRead`): Newly implemented, strictly scoped to `where: { userId: session.user.id }`. **Passed.**
- `src/app/api/health/route.ts`, `src/app/api/time/route.ts`, `src/app/api/auth/[...nextauth]/route.ts`: Public health/clock/auth endpoints with zero tenant data leakage. **Passed.**
- `src/app/api/cron/expire-attempts/route.ts` & `src/app/api/cron/cleanup-r2/route.ts`: Both protected by `Authorization: Bearer ${env.CRON_SECRET}` via `timingSafeStringEqual()`. **Passed.**

### 4. Backend DAL, Cron & Frontend Components Built

- **Dashboard DAL (`src/server/dal/dashboards.ts`):**
  - `getTeacherDashboardSummary()` (React `cache()`, `requireTeacher()`, runs `sweepExpiredAttempts({ teacherId })` then parallel `Promise.all` for active/pending counts, today's checklist completion %, pending CQ gradings, unread notifications, and `MISSED_SUBMISSION` alerts).
  - `getStudentDashboardSummary(activeTeacherId?)` (React `cache()`, `requireStudent()`, runs `getStudentTeachers()` + `sweepExpiredAttempts({ studentId })`, then parallel `Promise.all` for today's per-subject checklist progress, active/upcoming exams, recent results, and notifications).
  - `getUserNotificationsSummary(userId)` for top-bar Notification Bell in portal layouts.
- **R2 Orphan Cleanup (`src/lib/r2.ts` & `src/app/api/cron/cleanup-r2/route.ts`):**
  - Added `listR2ObjectsOlderThan()` and `POST /api/cron/cleanup-r2` to scan `tenants/` objects older than 24h and delete keys unreferenced by `TaskProofImage`, `WrittenSubmissionImage`, or `Exam.questionPaperKey`.
- **Notifications (`src/server/actions/notifications.ts` & `src/components/shared/notification-bell.tsx`):**
  - Mounted `NotificationBell` in both `TeacherShell` and `StudentShell` (fed by `TeacherLayout` and `StudentLayout`) with unread count badge, 60s/focus `router.refresh()`, optimistic read state, and direct deep-linking.
- **Unified Dashboards:**
  - `src/app/(teacher)/teacher/dashboard/page.tsx`: 4-card KPI strip (Active Students, Today's Homework %, Pending CQ Gradings, Missed Submissions), prominent `MISSED_SUBMISSION` alert feed with direct links to Student Profile & Exam Record, Pending CQ Gradings queue, and Recent Students.
  - `src/app/(student)/student/dashboard/page.tsx`: Preserved multi-teacher Switcher (`?teacher=`), added "Today's Focus" progress bar + per-subject links, "Active & Upcoming Exams", "Recent Results" (linking to MCQ breakdown or CQ briefing), and Assigned Subjects.
- **Loading & Error Boundaries:**
  - Added `src/app/(teacher)/teacher/loading.tsx`, `src/app/(teacher)/teacher/error.tsx`, `src/app/(student)/student/loading.tsx`, and `src/app/(student)/student/error.tsx` (using Next.js 16 `retry()`).

### 5. `impeccable` & `unslop` Refinements Applied

- Removed trailing periods on short dashboard subtitles and card descriptions per `unslop` copy rules.
- Kept KPI stat cards visually quiet (`border-border`) so numeric metrics and semantic icons carry emphasis without noisy colored borders.
- Enforced `min-h-11` (44px) touch targets on `NotificationBell` dropdown action buttons (`Mark all read`, `View dashboard summary`) and constrained dropdown width to `w-[min(22rem,calc(100vw-1.5rem))]` for `375px` mobile safety.

### 6. Verification Results

- `npx prisma validate`: Passed (`The schema at prisma\schema.prisma is valid 🚀`, exit code `0`).
- `npx prisma db push` & `npx prisma generate`: Passed (`Your database is now in sync with your Prisma schema`, exit code `0`).
- `npx tsc --noEmit`: Passed with zero errors (exit code `0`).
- `npm run build`: Passed cleanly (exit code `0`); compiled all routes including `/api/cron/cleanup-r2`, `/teacher/dashboard`, and `/student/dashboard`.

### 7. Handoff Notes for Prompt 14 (Automated Testing & Production Readiness)

- **Vitest Unit & Integration Tests:** Cover Zod validators (`mcqExamIngestionSchema`, `studentCodeLoginSchema`, `parseUtcDateString`), tenant isolation DALs, concurrent `lockMcqAnswer` (`P2002`), and idempotent `finalizeExpiredAttempt` (`MISSED_SUBMISSION`).
- **Playwright E2E Tests:** Cover Teacher onboarding -> Student code creation -> Student login -> Checklist + proof upload -> CQ expiry (`MISSED_SUBMISSION`) and MCQ JSON ingestion -> Room answer-key absence -> Single-select lock -> Auto-submit -> Teacher analytics.
- **Cron & Deployment:** Verify `/api/cron/expire-attempts` and `/api/cron/cleanup-r2` return `401` without `CRON_SECRET` and `200` with valid bearer token.

---

## Prompt 14 — Final QA, Tests & Production Readiness

### 1. Automated Verification Suite Added

- **Test Tooling:** Installed `vitest@^3` and `@playwright/test`; configured `vitest.config.ts`, `tests/mocks/server-only.ts`, `playwright.config.ts` (`desktop-chrome` `1280x800` & `mobile-chrome` `375x812`), and npm scripts (`test`, `test:watch`, `test:e2e`).
- **Vitest Unit & Integration Tests (`21 / 21` passing):**
  - `tests/unit/validators.test.ts` (11 tests): `studentCodeLoginSchema` (8-digit code format), `normalizeName`, `onboardingRoleSchema`, `parseUtcDateString` / `dateStringSchema` (valid & impossible calendar dates), `mcqExamIngestionSchema`, `mcqQuestionInputSchema` (bounds & distinct options), `formatZodPath`, `parseMcqJsonString` (512 KB cap & syntax line/column), and `lockMcqAnswerSchema`.
  - `tests/integration/tenant-isolation.test.ts` (6 tests): `requireTeacher` / `requireStudent` (`UnauthorizedError` 401 & `ForbiddenError` 403), `assertTeacherHasStudent` (Teacher B blocked from Student A), `assertTeacherOwnsSubjects` (Teacher B blocked from Teacher A's subject), `toggleChecklistItemForStudent` (Student B blocked from Student A's checklist item), and `getActiveMcqAttempt` (Student B blocked + `correctOptionIndex`/`isCorrect`/`explanation` stripped from Prisma `select`).
  - `tests/integration/exam-concurrency.test.ts` (4 tests): concurrent `lockMcqAnswer` (`P2002` -> `ALREADY_LOCKED`, zero `isCorrect` leakage), concurrent `finalizeExpiredAttempt` idempotency (exactly 1 `MISSED_SUBMISSION` notification), and `/api/cron/expire-attempts` + `/api/cron/cleanup-r2` `401` vs `200` bearer auth checks.
- **Playwright E2E Specs Written (`tests/e2e/`):**
  - `tests/e2e/written-cq-and-checklist.spec.ts`: Student 8-digit login (`49208174`), `375px` & `1280px` zero-overflow check, `/student/checklists` navigation, console-error check, and unauthenticated `401` cron verification.
  - `tests/e2e/mcq-exam-flow.spec.ts`: Active MCQ exam room network/DOM inspection verifying zero `correctOptionIndex` / `correctAnswerIndex` / `isCorrect` leakage.

### 2. `web-design-guidelines` Accessibility & UI Polish

- `src/components/teacher/teacher-mcq-analytics.tsx`: Replaced `transition-all` on the accuracy bar with `transition-[width] duration-300`.
- `src/components/teacher/teacher-checklists-client.tsx`: Added explicit `width={44} height={44} loading="lazy"` to proof thumbnail `<img>` elements.
- `src/components/shared/ProofLightbox.tsx`: Added `overscroll-contain` and `focus-visible:ring-2 focus-visible:ring-ring` to `DialogPrimitive.Popup`.

### 3. Vercel Cron & Production Configuration

- **`vercel.json`:** Configured scheduled cron jobs:
  - `/api/cron/expire-attempts` (`* * * * *` — every 1 minute)
  - `/api/cron/cleanup-r2` (`0 3 * * *` — daily at 03:00 UTC)
- **Cron Route Handlers (`src/app/api/cron/expire-attempts/route.ts`, `src/app/api/cron/cleanup-r2/route.ts`):** Exported `GET` alongside `POST` (Vercel Cron invokes `GET` with `Authorization: Bearer ${CRON_SECRET}`).
- **Required Production Environment Variables (`src/lib/env.ts` + optional Upstash):**
  - `DATABASE_URL` (pooled Neon/Supabase PostgreSQL URL), `DIRECT_URL` (direct PostgreSQL URL for `prisma migrate deploy`)
  - `AUTH_SECRET` (>= 32 chars), `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `ACCESS_CODE_PEPPER` (>= 32 chars)
  - `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_BASE_URL`
  - `CRON_SECRET` (>= 32 chars), `NEXT_PUBLIC_APP_URL`
  - Optional (recommended for multi-instance rate limiting): `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`

### 4. CLI Verification Results

- `npx prisma validate`: Passed (`The schema at prisma\schema.prisma is valid 🚀`, exit code `0`).
- `npm test`: Passed (`3` test files, `21` tests passed, exit code `0`).
- `npx tsc --noEmit`: Passed with zero errors (exit code `0`).
- `npm run build`: Passed cleanly (exit code `0`, 27 routes compiled).

### 5. Deployment Checklist

1. Set all required environment variables in Vercel Project Settings (Production & Preview).
2. Run `npx prisma migrate deploy` (or `npx prisma db push`) against `DIRECT_URL` before first traffic.
3. Configure Cloudflare R2 CORS policy to allow `PUT` from `NEXT_PUBLIC_APP_URL` for presigned uploads and keep `ListObjects` private.
4. Deploy to Vercel (`vercel --prod` or Git push to `main`) so `vercel.json` registers the 1-minute and daily cron schedules.
5. Verify `/api/health` returns `200 { status: "ok" }` and test `POST`/`GET /api/cron/expire-attempts` returns `401` without `CRON_SECRET`.
