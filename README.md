# TuitionLMS

A calm, mobile-first, multi-tenant Learning Management System (LMS) built for private tutors and their students. Teachers manage rosters, subjects, daily study checklists, written CQ exams, and JSON-ingested MCQ exams; students sign in with either Google OAuth or an email-less 8-digit access code to complete tasks, upload compressed proof photos, and take server-timed exams.

---

## Core Features

### Dual-Portal Authentication & Multi-Tenancy
- **Teacher Portal (`/teacher/*`)**: Google OAuth via Auth.js v5 with one-time onboarding (`TCH-XXXX` invite code generation) and strict `requireTeacher()` DAL isolation.
- **Student Portal (`/student/*`)**: Supports both Google OAuth (join via `TCH-XXXX` invite code with teacher approval) and **email-less 8-digit Student Access Codes** (HMAC-SHA256 digest + constant-time name comparison + IP rate limiting).
- **Multi-Teacher Support**: Students linked to multiple approved teachers can switch context on `/student/dashboard`.

### Daily Study Checklists & Proof Uploads
- **Teacher Checklist Builder (`/teacher/checklists`)**: Create/update daily tasks per student and subject, copy unfinished items from yesterday, and review uploaded proof photos in a zoomable lightbox.
- **Student Agenda (`/student/checklists`)**: Mobile-first `Yesterday | Today | Tomorrow` view with optimistic task toggles, task detail drawers, and client-side WebP compression (`browser-image-compression`) uploaded directly to Cloudflare R2 via presigned `PUT` URLs.

### Timed Written CQ & MCQ Exams
- **Authoritative Server Timer**: `AuthoritativeTimer` syncs against `/api/time` (`clockOffsetMs`) and handles `visibilitychange` re-syncs.
- **Written CQ (`/teacher/exams/new`, `/student/exams/[examId]/room`)**: Upload question papers (PDF/image), capture multi-page handwritten answer sheets with page reordering, and grade attempts in a split-pane grading drawer. Expired attempts with 0 uploaded pages transition idempotently to `MISSED` and dispatch a single `MISSED_SUBMISSION` alert.
- **MCQ JSON Ingestion Studio (`/teacher/exams/new-mcq`)**: Paste or upload `.json` question banks (up to 512 KB / 200 questions) with live Zod validation and preview.
- **Zero-Leakage MCQ Exam Room**: Active attempts strip `correctOptionIndex`, `explanation`, and `isCorrect` at the Prisma `select` level. Answers are locked atomically (`@@unique([attemptId, questionId])` / `P2002`), auto-graded on submit or `00:00` expiry, and surfaced in `/student/exams/[examId]/result` and `/teacher/exams/[examId]` analytics.

### Dashboards, Notifications & Cron Maintenance
- **Unified Dashboards**: Teacher KPI strip, `MISSED_SUBMISSION` alert feed, and pending CQ grading queue; Student "Today's Focus", active/upcoming exams, and recent results.
- **Top-Bar Notification Bell**: Unread badge with `markNotificationRead` / `markAllNotificationsRead` scoped to `session.user.id`.
- **Scheduled Cron Jobs (`vercel.json`)**:
  - `/api/cron/expire-attempts` (every 1 minute): Sweeps expired `IN_PROGRESS` attempts.
  - `/api/cron/cleanup-r2` (daily at 03:00 UTC): Removes orphaned R2 objects older than 24 hours.

---

## Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack, `cacheComponents`, Partial Prerendering)
- **Language**: TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`)
- **UI & Styling**: React 19, Tailwind CSS v4, Shadcn UI (`@base-ui/react`), `lucide-react`, `sonner`
- **Database & ORM**: PostgreSQL (Neon) + Prisma 6
- **Authentication**: Auth.js v5 (`next-auth@beta`) with JWT sessions & `@auth/prisma-adapter`
- **Storage**: Cloudflare R2 (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`)
- **Rate Limiting**: Upstash Redis REST sliding-window (with in-memory fallback for local dev)
- **Testing**: Vitest (unit & integration) + Playwright (E2E)

---

## Project Structure

```text
├── prisma/
│   ├── schema.prisma          # Multi-tenant PostgreSQL schema & composite indexes
│   └── seed.ts                # Idempotent seed for Teacher (TCH-4829) & Student (49208174)
├── src/
│   ├── app/
│   │   ├── (auth)/            # /login, /login/student-code, /onboarding
│   │   ├── (teacher)/teacher/ # Dashboard, students, subjects, checklists, exams
│   │   ├── (student)/student/ # Dashboard, checklists, exams, exam room, results, join
│   │   └── api/               # /api/health, /api/time, /api/auth/*, /api/cron/*
│   ├── components/
│   │   ├── auth/              # Segmented 8-digit access code input, login tabs, onboarding
│   │   ├── shared/            # ImageUploader, ProofLightbox, NotificationBell, badges
│   │   ├── student/           # AuthoritativeTimer, checklists, CQ/MCQ rooms, results
│   │   ├── teacher/           # Roster, checklists, CQ/MCQ builders, analytics, grading
│   │   └── ui/                # Shadcn UI primitives
│   ├── lib/                   # env, prisma, auth, r2, rate-limit, access-code, date-utils
│   ├── server/
│   │   ├── actions/           # Server Actions (Zod-validated & session-scoped)
│   │   ├── dal/               # Data Access Layer & multi-tenant auth guards
│   │   └── validators/        # Shared Zod schemas
│   └── middleware.ts          # Edge RBAC route protection
├── tests/
│   ├── unit/                  # Zod validator unit tests
│   ├── integration/           # Tenant isolation, P2002 lock, finalizer & cron auth tests
│   └── e2e/                   # Playwright E2E specs (375px mobile & 1280px desktop)
├── DESIGN.md                  # "The Desk & Exam Booklet" design system tokens
├── PRODUCT.md                 # Product scope & accessibility constraints
└── vercel.json                # Vercel Cron schedules
```

---

## Getting Started

### 1. Prerequisites
- Node.js 20+
- PostgreSQL database (e.g. Neon)
- Google OAuth credentials (for Teacher sign-in)
- Cloudflare R2 bucket with S3-compatible API keys

### 2. Environment Variables
Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

Required variables (validated at startup by `src/lib/env.ts`):
- `DATABASE_URL` & `DIRECT_URL`
- `AUTH_SECRET` (min 32 chars)
- `AUTH_GOOGLE_ID` & `AUTH_GOOGLE_SECRET`
- `ACCESS_CODE_PEPPER` (min 32 chars)
- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_BASE_URL`
- `CRON_SECRET` (min 32 chars)
- `NEXT_PUBLIC_APP_URL`
- Optional for production multi-instance rate limiting: `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`

### 3. Database Setup & Seed

```bash
npm install
npx prisma generate
npx prisma db push
npx prisma db seed
```

#### Seeded Local Test Credentials
- **Teacher**: `Dr. Tariq Rahman` (`teacher@tuitionlms.local`) — Invite Code: `TCH-4829`
- **Student (email-less)**: `Arafat Hossain` — 8-Digit Access Code: `49208174`

### 4. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Verification & Testing

```bash
npx prisma validate   # Validate Prisma schema
npm test              # Run Vitest unit & integration tests (21 tests)
npx tsc --noEmit      # TypeScript strict typecheck
npm run build         # Production Next.js build
npm run test:e2e      # Run Playwright E2E specs (requires running app)
```

---

## Deployment (Vercel)

1. Configure all required environment variables in your Vercel Project Settings.
2. Run `npx prisma migrate deploy` (or `npx prisma db push`) against `DIRECT_URL`.
3. Configure Cloudflare R2 CORS to allow `PUT` from your `NEXT_PUBLIC_APP_URL` and keep `ListObjects` private.
4. Deploy to Vercel; [vercel.json](vercel.json) automatically registers `/api/cron/expire-attempts` (every minute) and `/api/cron/cleanup-r2` (daily) with `Authorization: Bearer <CRON_SECRET>`.
