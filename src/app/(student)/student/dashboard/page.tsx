import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  Clock,
  FileText,
  Trophy,
  UserPlus,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { getStudentDashboardSummary } from "@/server/dal/dashboards";

export const metadata: Metadata = {
  title: "Student Dashboard",
};

function formatExamDeadline(date: Date | null): string | null {
  if (!date) return null;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export default async function StudentDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ teacher?: string }>;
}) {
  const params = await searchParams;
  const summary = await getStudentDashboardSummary(params.teacher);

  const displayName = summary.studentName.trim() || "Student";
  const checklistPct =
    summary.todayTotalItems > 0
      ? Math.round((summary.todayCompletedItems / summary.todayTotalItems) * 100)
      : null;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {displayName}
            </h1>
            <Badge
              variant="secondary"
              className="rounded-sm border border-border bg-muted px-2 py-0.5 text-xs font-medium text-foreground"
            >
              Student
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Today&apos;s checklist focus, upcoming exams, and recent scores
          </p>
        </div>

        <Link
          href="/student/join"
          className="inline-flex min-h-11 w-fit items-center gap-2 rounded-md border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <UserPlus
            className="size-4 text-muted-foreground"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>Join Teacher</span>
        </Link>
      </div>

      {/* Teacher Switcher Pill Bar (multi-teacher) */}
      {summary.approvedTeachers.length > 1 && summary.activeTeacher && (
        <section aria-label="Switch active teacher" className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            Active Teacher
          </p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {summary.approvedTeachers.map((link) => {
              const isSelected =
                link.teacher.id === summary.activeTeacher?.teacher.id;
              return (
                <Link
                  key={link.linkId}
                  href={`/student/dashboard?teacher=${encodeURIComponent(link.teacher.id)}`}
                  scroll={false}
                  aria-current={isSelected ? "true" : undefined}
                  className={cn(
                    "inline-flex min-h-11 shrink-0 touch-manipulation items-center gap-2 rounded-md border px-3.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:bg-muted",
                  )}
                >
                  <span className="truncate">{link.teacher.name}</span>
                  {link.teacher.teacherCode && (
                    <span
                      translate="no"
                      className={cn(
                        "font-mono text-xs tabular-nums",
                        isSelected
                          ? "text-primary-foreground/80"
                          : "text-muted-foreground",
                      )}
                    >
                      {link.teacher.teacherCode}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Active Teacher Workspace or Empty State */}
      {!summary.activeTeacher ? (
        <Card className="border border-border bg-card shadow-xs ring-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 font-heading text-lg font-semibold text-foreground">
              <Users
                className="size-4 text-accent-brand"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>No Approved Teachers Yet</span>
            </CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              Link with your teacher using their{" "}
              <span
                translate="no"
                className="font-mono font-medium text-foreground tabular-nums"
              >
                TCH-XXXX
              </span>{" "}
              invite code to unlock your subjects, checklists, and exams.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {summary.pendingTeachersCount > 0 && (
              <div className="flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning/10 p-3.5 text-sm text-foreground">
                <Clock
                  className="mt-0.5 size-4 shrink-0 text-warning"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <p>
                  You have{" "}
                  <span className="font-mono font-medium tabular-nums">
                    {summary.pendingTeachersCount}
                  </span>{" "}
                  pending join request
                  {summary.pendingTeachersCount === 1 ? "" : "s"} awaiting
                  teacher approval.
                </p>
              </div>
            )}

            <Link
              href="/student/join"
              className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <UserPlus className="size-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Enter Teacher Code</span>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Today's Focus Card */}
          <Card className="border border-border bg-card shadow-xs ring-0">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="flex items-center gap-2 font-heading text-lg font-semibold text-foreground">
                  <CheckSquare
                    className="size-4 text-accent-brand"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>Today&apos;s Focus</span>
                </CardTitle>
                <CardDescription className="mt-1 text-sm text-muted-foreground">
                  Daily study checklist progress with{" "}
                  <span className="font-medium text-foreground">
                    {summary.activeTeacher.teacher.name}
                  </span>
                  .
                </CardDescription>
              </div>

              <Link
                href="/student/checklists"
                className="inline-flex min-h-11 w-fit items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span>Open Today&apos;s Tasks</span>
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </CardHeader>

            <CardContent className="space-y-4">
              {summary.todayTotalItems === 0 ? (
                <div className="rounded-lg border border-dashed border-border bg-muted/40 p-4">
                  <p className="text-sm font-medium text-foreground">
                    No tasks scheduled for today
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Check Yesterday or Tomorrow in your checklists, or wait for your teacher to post today&apos;s tasks.
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-foreground">
                        Overall Completion
                      </span>
                      <span className="font-mono font-semibold text-foreground tabular-nums">
                        {summary.todayCompletedItems}/{summary.todayTotalItems}{" "}
                        <span className="text-muted-foreground">
                          ({checklistPct}%)
                        </span>
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-valuenow={checklistPct ?? 0}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="Today's checklist completion"
                      className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
                    >
                      <div
                        className="h-full rounded-full bg-success transition-[width] duration-200"
                        style={{ width: `${checklistPct ?? 0}%` }}
                      />
                    </div>
                  </div>

                  <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {summary.todaySubjectProgress.map((subject) => {
                      const allDone =
                        subject.totalItems > 0 &&
                        subject.completedItems === subject.totalItems;
                      return (
                        <li key={subject.checklistId}>
                          <Link
                            href="/student/checklists"
                            className="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3.5 py-2.5 transition-colors hover:bg-muted/60"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                aria-hidden="true"
                                className="size-2.5 shrink-0 rounded-full"
                                style={{
                                  backgroundColor: subject.subjectColorHex,
                                }}
                              />
                              <span className="truncate text-sm font-medium text-foreground">
                                {subject.subjectName}
                              </span>
                            </div>
                            <span
                              className={cn(
                                "inline-flex shrink-0 items-center gap-1 font-mono text-xs font-medium tabular-nums",
                                allDone
                                  ? "text-success"
                                  : "text-muted-foreground",
                              )}
                            >
                              {allDone && (
                                <CheckCircle2
                                  className="size-3.5"
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                              )}
                              {subject.completedItems}/{subject.totalItems}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </CardContent>
          </Card>

          {/* Active & Upcoming Exams + Recent Results */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Active & Upcoming Exams */}
            <Card className="border border-border bg-card shadow-xs ring-0">
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 font-heading text-lg font-semibold text-foreground">
                    <FileText
                      className="size-4 text-accent-brand"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>Active &amp; Upcoming Exams</span>
                  </CardTitle>
                  <CardDescription className="mt-1 text-sm text-muted-foreground">
                    Timed tests assigned by your teacher
                  </CardDescription>
                </div>
                <Link
                  href="/student/exams"
                  className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                >
                  <span>All Exams</span>
                  <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </CardHeader>
              <CardContent>
                {summary.activeAndUpcomingExams.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border bg-muted/40 p-5">
                    <p className="text-sm font-medium text-foreground">
                      No pending exams right now
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      New MCQ and Written CQ exams will appear here when published.
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-2.5">
                    {summary.activeAndUpcomingExams.map((exam) => {
                      const isInProgress = exam.attemptStatus === "IN_PROGRESS";
                      const href = isInProgress
                        ? `/student/exams/${exam.examId}/room`
                        : `/student/exams/${exam.examId}`;
                      const deadline = formatExamDeadline(exam.availableUntil);

                      return (
                        <li key={exam.examId}>
                          <Link
                            href={href}
                            className={cn(
                              "flex flex-col gap-2.5 rounded-lg border p-3.5 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between",
                              isInProgress
                                ? "border-warning/40 bg-warning/5"
                                : "border-border bg-card",
                            )}
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  aria-hidden="true"
                                  className="size-2.5 shrink-0 rounded-full"
                                  style={{ backgroundColor: exam.subjectColorHex }}
                                />
                                <span className="text-xs font-medium text-muted-foreground">
                                  {exam.subjectName}
                                </span>
                                <Badge
                                  variant="outline"
                                  className="rounded-sm border-border bg-muted px-1.5 py-0 text-[11px] font-medium text-foreground"
                                >
                                  {exam.type === "MCQ" ? "MCQ" : "Written CQ"}
                                </Badge>
                                {isInProgress && (
                                  <Badge
                                    variant="outline"
                                    className="rounded-sm border-warning/30 bg-warning/10 px-1.5 py-0 text-[11px] font-medium text-warning"
                                  >
                                    In Progress
                                  </Badge>
                                )}
                              </div>
                              <p className="truncate text-sm font-semibold text-foreground">
                                {exam.title}
                              </p>
                              <p className="font-mono text-xs text-muted-foreground tabular-nums">
                                {exam.durationMinutes} min · {exam.totalMarks} marks
                                {deadline ? ` · Due ${deadline}` : ""}
                              </p>
                            </div>

                            <span className="inline-flex min-h-11 w-fit shrink-0 items-center gap-1 rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground">
                              <span>{isInProgress ? "Resume" : "Open"}</span>
                              <ArrowRight
                                className="size-3.5"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>

            {/* Recent Results */}
            <Card className="border border-border bg-card shadow-xs ring-0">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 font-heading text-lg font-semibold text-foreground">
                  <Trophy
                    className="size-4 text-accent-brand"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>Recent Results</span>
                </CardTitle>
                <CardDescription className="mt-1 text-sm text-muted-foreground">
                  Latest graded MCQ breakdowns and Written CQ scores
                </CardDescription>
              </CardHeader>
              <CardContent>
                {summary.recentResults.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border bg-muted/40 p-5">
                    <p className="text-sm font-medium text-foreground">
                      No completed exams yet
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Your submitted exam scores and teacher feedback will appear here.
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-border rounded-lg border border-border">
                    {summary.recentResults.map((result) => {
                      const targetHref =
                        result.type === "MCQ"
                          ? `/student/exams/${result.examId}/result`
                          : `/student/exams/${result.examId}`;
                      const isMissed = result.status === "MISSED";
                      const isGraded = result.score !== null;

                      return (
                        <li key={result.attemptId}>
                          <Link
                            href={targetHref}
                            className="flex min-h-11 items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/40"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-2">
                                <span
                                  aria-hidden="true"
                                  className="size-2 shrink-0 rounded-full"
                                  style={{
                                    backgroundColor: result.subjectColorHex,
                                  }}
                                />
                                <span className="truncate text-xs text-muted-foreground">
                                  {result.subjectName} ·{" "}
                                  {result.type === "MCQ" ? "MCQ" : "Written CQ"}
                                </span>
                              </div>
                              <p className="truncate text-sm font-medium text-foreground">
                                {result.title}
                              </p>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              {isMissed ? (
                                <Badge
                                  variant="outline"
                                  className="rounded-sm border-destructive/30 bg-destructive/10 text-destructive"
                                >
                                  Missed
                                </Badge>
                              ) : isGraded ? (
                                <span className="rounded-sm border border-success/30 bg-success/10 px-2 py-0.5 font-mono text-xs font-semibold text-success tabular-nums">
                                  {result.score}/{result.totalMarks}
                                </span>
                              ) : (
                                <Badge
                                  variant="outline"
                                  className="rounded-sm border-warning/30 bg-warning/10 text-warning"
                                >
                                  Pending Grade
                                </Badge>
                              )}
                              <ArrowRight
                                className="size-4 text-muted-foreground"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            </div>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Assigned Subjects Scoped to Active Teacher */}
          <Card className="border border-border bg-card shadow-xs ring-0">
            <CardHeader>
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2 font-heading text-lg font-semibold text-foreground">
                    <BookOpen
                      className="size-4 text-accent-brand"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>Assigned Subjects</span>
                  </CardTitle>
                  <CardDescription className="mt-1 text-sm text-muted-foreground">
                    Subjects assigned by{" "}
                    <span className="font-medium text-foreground">
                      {summary.activeTeacher.teacher.name}
                    </span>
                    {summary.activeTeacher.teacher.teacherCode && (
                      <>
                        {" "}
                        (
                        <span
                          translate="no"
                          className="font-mono text-xs tabular-nums"
                        >
                          {summary.activeTeacher.teacher.teacherCode}
                        </span>
                        )
                      </>
                    )}
                    .
                  </CardDescription>
                </div>

                <Badge
                  variant="outline"
                  className="w-fit rounded-sm border-success/30 bg-success/10 text-success"
                >
                  Approved
                </Badge>
              </div>
            </CardHeader>

            <CardContent>
              {summary.activeTeacher.assignedSubjects.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border bg-muted/40 p-5">
                  <p className="text-sm font-medium text-foreground">
                    No subjects assigned yet
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {summary.activeTeacher.teacher.name} hasn&apos;t assigned
                    any subjects to you yet. Once assigned, your subjects will
                    appear here.
                  </p>
                </div>
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {summary.activeTeacher.assignedSubjects.map((subject) => (
                    <li
                      key={subject.id}
                      className="flex flex-col justify-between gap-2 rounded-lg border border-border bg-muted/30 p-4"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className="size-3 shrink-0 rounded-full"
                          style={{ backgroundColor: subject.colorHex }}
                        />
                        <h3 className="truncate font-heading text-base font-semibold text-foreground">
                          {subject.name}
                        </h3>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Assigned subject
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
