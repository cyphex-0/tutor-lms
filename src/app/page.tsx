import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  GraduationCap,
  KeyRound,
  ShieldCheck,
  Users,
} from "lucide-react";

const SAMPLE_STUDENTS = [
  { name: "Aarav Mehta", method: "8-Digit Code", subject: "Physics, Math", status: "Approved" },
  { name: "Sara Khan", method: "Google OAuth", subject: "Chemistry", status: "Approved" },
  { name: "Rohan Das", method: "Invite TCH-4829", subject: "Physics", status: "Pending" },
] as const;

const SAMPLE_CHECKLIST = [
  {
    subject: "Physics",
    task: "Ch. 4 Kinematics worksheet (12 problems)",
    done: true,
    meta: "Submitted 18:40",
  },
  {
    subject: "Mathematics",
    task: "Quadratic equations timed drill",
    done: false,
    meta: "Due today · 25 min",
  },
] as const;

const MCQ_OPTIONS = [
  { label: "A", text: "20 m/s upward", selected: false },
  { label: "B", text: "0 m/s", selected: true },
  { label: "C", text: "9.8 m/s downward", selected: false },
  { label: "D", text: "10 m/s upward", selected: false },
] as const;

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md font-heading text-base font-semibold tracking-tight text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:gap-2.5 sm:px-1 sm:text-lg"
          >
            <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground sm:size-8">
              <GraduationCap className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span>TuitionLMS</span>
          </Link>

          <nav aria-label="Primary" className="flex shrink-0 items-center gap-1 sm:gap-3">
            <Link
              href="/login/student-code"
              className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-3 sm:text-sm"
            >
              Student Portal
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-4 sm:text-sm"
            >
              Teacher Sign In
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-border bg-background">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-8 lg:py-20">
            {/* Hero Copy & Dual CTAs */}
            <div className="flex flex-col items-start gap-6 lg:col-span-6">
              <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]">
                Private tuition, structured for daily study and timed exams
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Manage student rosters, assign subjects, and run timed assessments in one calm
                workspace. Students sign in with Google or a teacher-issued 8-digit access code—no
                personal email required.
              </p>

              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
                <Link
                  href="/login"
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:w-auto"
                >
                  <span>Teacher Sign In</span>
                  <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>

                <Link
                  href="/login/student-code"
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-border bg-card px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:w-auto"
                >
                  <KeyRound className="size-4 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
                  <span>Student Portal</span>
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="size-4 text-success" strokeWidth={1.75} aria-hidden="true" />
                  <span>Isolated teacher rosters</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-4 text-accent-brand" strokeWidth={1.75} aria-hidden="true" />
                  <span>Server-verified exam timers</span>
                </span>
              </div>
            </div>

            {/* Hero Product Preview: Timed Exam Runner */}
            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
                {/* Preview Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/60 px-4 py-3 sm:px-5">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex items-center rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground">
                      Physics · Unit 2
                    </span>
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">
                      Q 4 / 15
                    </span>
                  </div>

                  <div className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 font-mono text-xs font-medium text-foreground tabular-nums">
                    <Clock className="size-3.5 text-accent-brand" strokeWidth={1.75} aria-hidden="true" />
                    <span>42:18</span>
                  </div>
                </div>

                {/* Preview Body */}
                <div className="space-y-4 p-4 sm:p-5">
                  <p className="text-sm font-medium leading-relaxed text-foreground sm:text-base">
                    A ball is thrown vertically upward at 20 m/s. Ignoring air resistance, what is
                    its instantaneous velocity at the highest point?
                  </p>

                  <div className="space-y-2" role="list" aria-label="Sample exam options">
                    {MCQ_OPTIONS.map((option) => (
                      <div
                        key={option.label}
                        role="listitem"
                        className={
                          option.selected
                            ? "flex min-h-11 items-center justify-between rounded-lg border border-accent-brand bg-accent/60 px-3.5 py-2.5 text-sm font-medium text-foreground"
                            : "flex min-h-11 items-center justify-between rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm text-secondary-foreground"
                        }
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={
                              option.selected
                                ? "flex size-6 shrink-0 items-center justify-center rounded-md bg-primary font-mono text-xs font-medium text-primary-foreground tabular-nums"
                                : "flex size-6 shrink-0 items-center justify-center rounded-md border border-border bg-muted font-mono text-xs font-medium text-muted-foreground tabular-nums"
                            }
                          >
                            {option.label}
                          </span>
                          <span>{option.text}</span>
                        </div>
                        {option.selected ? (
                          <Check className="size-4 shrink-0 text-accent-brand" strokeWidth={1.75} aria-hidden="true" />
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Preview Footer Strip */}
                <div className="flex items-center justify-between border-t border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground sm:px-5">
                  <span>Auto-saved to server</span>
                  <span className="font-mono tabular-nums">Attempt #1 · Timed</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Platform Previews: Teacher Roster & Student Daily Workflow */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="mb-8 max-w-2xl space-y-2 sm:mb-10">
            <h2 className="font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Built for both sides of private tuition
            </h2>
            <p className="text-base text-muted-foreground">
              Teachers organize batches, subjects, and assessments from one roster. Students get a
              focused mobile view for daily tasks and exams.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Teacher Workspace Preview */}
            <div className="flex flex-col justify-between rounded-xl border border-border bg-card p-5 sm:p-6 lg:col-span-7">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex size-9 items-center justify-center rounded-lg bg-muted text-foreground">
                      <Users className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-heading text-base font-semibold text-foreground">
                        Teacher Roster &amp; Access Codes
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        Approve invite requests or issue 8-digit student codes
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted px-2.5 py-1 font-mono text-xs font-medium text-foreground tabular-nums">
                    Invite: TCH-4829
                  </span>
                </div>

                <div className="overflow-hidden rounded-lg border border-border">
                  <div className="grid grid-cols-12 border-b border-border bg-muted/60 px-3.5 py-2 text-xs font-medium text-muted-foreground">
                    <span className="col-span-8 sm:col-span-5">Student</span>
                    <span className="hidden sm:col-span-4 sm:inline">Access</span>
                    <span className="col-span-4 text-right sm:col-span-3">Status</span>
                  </div>
                  <div className="divide-y divide-border bg-card">
                    {SAMPLE_STUDENTS.map((student) => (
                      <div
                        key={student.name}
                        className="grid grid-cols-12 items-center gap-2 px-3.5 py-3 text-sm"
                      >
                        <div className="col-span-8 min-w-0 sm:col-span-5">
                          <p className="truncate font-medium text-foreground">{student.name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {student.subject}
                            <span className="sm:hidden"> · {student.method}</span>
                          </p>
                        </div>
                        <span className="hidden truncate font-mono text-xs text-muted-foreground tabular-nums sm:col-span-4 sm:block">
                          {student.method}
                        </span>
                        <div className="col-span-4 flex justify-end sm:col-span-3">
                          <span
                            className={
                              student.status === "Approved"
                                ? "inline-flex items-center rounded-md border border-success/25 bg-success/10 px-2 py-0.5 text-xs font-medium text-success"
                                : "inline-flex items-center rounded-md border border-warning/25 bg-warning/10 px-2 py-0.5 text-xs font-medium text-warning"
                            }
                          >
                            {student.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                <span className="text-sm text-muted-foreground">
                  Sign in with Google to create your teacher workspace
                </span>
                <Link
                  href="/login"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-accent-brand transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <span>Open Teacher Sign In</span>
                  <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* Student Daily Study & Code Login Preview */}
            <div className="flex flex-col justify-between rounded-xl border border-border bg-card p-5 sm:p-6 lg:col-span-5">
              <div className="space-y-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-muted text-foreground">
                    <BookOpen className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-heading text-base font-semibold text-foreground">
                      Student Daily Checklist
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      Mobile-ready tasks and instant 8-digit sign-in
                    </p>
                  </div>
                </div>

                {/* 8-Digit Code Chip */}
                <div className="flex items-center justify-between rounded-lg border border-border bg-muted/50 px-3.5 py-3">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Student access code</p>
                    <p className="text-sm font-medium text-foreground">Aarav Mehta</p>
                  </div>
                  <span className="rounded-md border border-border bg-card px-2.5 py-1 font-mono text-sm font-medium tracking-wider text-foreground tabular-nums">
                    4920 8174
                  </span>
                </div>

                {/* Checklist Items */}
                <div className="space-y-2.5">
                  {SAMPLE_CHECKLIST.map((item) => (
                    <div
                      key={item.task}
                      className="flex min-h-11 items-start gap-3 rounded-lg border border-border bg-card p-3"
                    >
                      <CheckCircle2
                        className={
                          item.done
                            ? "mt-0.5 size-4 shrink-0 text-success"
                            : "mt-0.5 size-4 shrink-0 text-muted-foreground"
                        }
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground">{item.task}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.subject} · {item.meta}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                <span className="text-sm text-muted-foreground">Have an 8-digit code?</span>
                <Link
                  href="/login/student-code"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-accent-brand transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <span>Enter Student Portal</span>
                  <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <GraduationCap className="size-4 text-foreground" strokeWidth={1.75} aria-hidden="true" />
            <span className="font-medium text-foreground">TuitionLMS</span>
            <span>· Private tuition &amp; exam workspace</span>
          </div>

          <div className="flex items-center gap-4">
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Teacher Sign In
            </Link>
            <Link
              href="/login/student-code"
              className="inline-flex min-h-11 items-center hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Student Portal
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
