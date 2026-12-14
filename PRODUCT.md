# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Private Tutors & Coaching Teachers (Primary):** Independent tutors and small-batch instructors managing multiple students across subjects, assigning daily study checklists, and running timed assessments.
- **Students (Primary):** Learners studying daily on mobile phones or laptops, including students without personal email addresses who sign in using their full name and a teacher-issued 8-digit access code.

## Product Purpose

TuitionLMS is a multi-tenant private tuition management platform (Mini LMS) that gives independent teachers a structured workspace to manage student rosters, assign subjects, track daily study tasks, and administer timed exams—while giving students a calm, mobile-first portal for daily checklists and distraction-free timed tests.

## Positioning

Unlike bloated institutional LMS platforms or generic chat groups, TuitionLMS is built specifically for 1-to-1 and small-batch private tuition:
- **Zero-email student access:** Teachers can onboard students with a Name + 8-digit access code (`TCH-XXXX` invite codes or direct 8-digit student codes), removing email/password friction on mobile.
- **Strict multi-tenant isolation:** Every roster, subject, checklist, and exam is scoped to the verified teacher-student link.
- **Built for daily study and timed exams:** High-contrast, low-glare surfaces with tabular numerals for countdown timers, access codes, and scores.

## Operating Context

- **Devices:** Mobile-first (375px phone screens used by students for daily checklists, photo/work uploads, and timed MCQs) and desktop/tablet (1280px+ used by teachers for roster management, exam authoring, and grading).
- **Lighting & Session Length:** Extended daily study sessions and focused timed exams requiring calm paper-like surfaces, high contrast, and zero visual noise.

## Capabilities and Constraints

- **Authentication (Phase 1):** Dual Auth.js v5 flow—Google OAuth for teachers and email-enabled students, plus Name + 8-digit numeric access code for email-less students.
- **Portals (Phases 1–5):**
  - Public & Auth routes: `/`, `/login`, `/login/student-code`, `/onboarding`
  - Teacher Portal (`/teacher/*`): Roster & invite codes, subject assignments, daily checklists, exam builder, grading.
  - Student Portal (`/student/*`): Assigned subjects, daily checklist completion, timed exam runner, results.
- **Technical Stack:** Next.js 16 (App Router), React 19, TypeScript (`strict`, `noUncheckedIndexedAccess`), Tailwind CSS v4, Shadcn UI (`@base-ui/react`), PostgreSQL + Prisma ORM v6, Cloudflare R2, Zod.
- **Touch & Readability Constraints:** Minimum 44px touch targets on interactive controls; `tabular-nums` on all timers, scores, and access codes; no unverified marketing claims or fabricated metrics.

## Brand Commitments

- **Name:** TuitionLMS
- **Voice:** Plain, direct, calm, and academic. Controls name their exact action ("Teacher Sign In", "Student Portal"). No hype copy, no exclamation marks in UI labels, no emoji icons.
- **Visual Guardrails:** No purple/indigo SaaS gradients, no decorative glowing blobs, no low-contrast pastel text, no generic AI templates.

## Evidence on Hand

- Architecture and phase specifications in `implementation.md`.
- Foundation & tooling status in `progress.md`.
- Note: Live student counts, testimonials, and pricing are intentionally absent and must not be fabricated.

## Product Principles

1. **Calm focus over spectacle:** Interfaces stay quiet during daily study and timed exams.
2. **Mobile-first ergonomics:** Every student action works cleanly with one thumb on a 375px screen.
3. **Zero-friction student entry:** Name + 8-digit code works without an email address.
4. **Tenant isolation by default:** Teacher and student data boundaries are enforced at the server and reflected clearly in the UI.
5. **Honest clarity:** Show real status, real time remaining, and real actions without decorative clutter.

## Accessibility & Inclusion

- WCAG AA contrast (4.5:1 minimum for body and muted text, 3:1 for large display text).
- Minimum 44×44px touch targets for all primary buttons, navigation links, and form inputs.
- Visible keyboard focus rings (`--ring`) and semantic HTML landmarks (`header`, `main`, `nav`, `footer`).
- `prefers-reduced-motion` respected on all transitions.
