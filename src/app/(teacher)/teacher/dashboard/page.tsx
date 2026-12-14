import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckSquare,
  ClipboardCheck,
  FileText,
  UserPlus,
  Users,
} from "lucide-react";
import { TeacherCodeBadge } from "@/components/shared/teacher-code-badge";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { getTeacherDashboardSummary } from "@/server/dal/dashboards";

export const metadata: Metadata = {
  title: "Teacher Dashboard",
};

function formatAlertDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export default async function TeacherDashboardPage() {
  const summary = await getTeacherDashboardSummary();
  const displayName = summary.teacherName.trim() || "Teacher";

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
              Teacher
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Daily checklist progress, pending CQ gradings, and submission alerts
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {summary.teacherCode && (
            <TeacherCodeBadge teacherCode={summary.teacherCode} />
          )}
          <Link
            href="/teacher/checklists"
            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-card px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <CheckSquare className="size-4 text-accent-brand" strokeWidth={1.75} aria-hidden="true" />
            <span>Checklists</span>
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <section aria-label="Workspace key metrics">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <Card className="border border-border bg-card shadow-xs ring-0">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 pt-4 pb-2 sm:px-5">
              <CardTitle className="text-xs font-medium text-muted-foreground sm:text-sm">
                Active Students
              </CardTitle>
              <Users
                className="size-4 shrink-0 text-muted-foreground"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </CardHeader>
            <CardContent className="px-4 pb-4 sm:px-5">
              <p className="font-mono text-2xl font-semibold text-foreground tabular-nums">
                {summary.activeStudentsCount}
              </p>
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {summary.pendingRequestsCount > 0 ? (
                  <Link
                    href="/teacher/students?tab=pending"
                    className="font-medium text-warning hover:underline"
                  >
                    {summary.pendingRequestsCount} pending request
                    {summary.pendingRequestsCount === 1 ? "" : "s"}
                  </Link>
                ) : (
                  "Approved roster"
                )}
              </p>
            </CardContent>
          </Card>

          <Card className="border border-border bg-card shadow-xs ring-0">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 pt-4 pb-2 sm:px-5">
              <CardTitle className="text-xs font-medium text-muted-foreground sm:text-sm">
                Today&apos;s Homework
              </CardTitle>
              <CheckSquare
                className="size-4 shrink-0 text-accent-brand"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </CardHeader>
            <CardContent className="px-4 pb-4 sm:px-5">
              <p className="font-mono text-2xl font-semibold text-foreground tabular-nums">
                {summary.todayChecklistCompletionPct !== null
                  ? `${summary.todayChecklistCompletionPct}%`
                  : "—"}
              </p>
              <p className="mt-1 truncate text-xs font-mono text-muted-foreground tabular-nums">
                {summary.todayChecklistTotalItems > 0
                  ? `${summary.todayChecklistCompletedItems}/${summary.todayChecklistTotalItems} tasks done`
                  : "No tasks assigned today"}
              </p>
            </CardContent>
          </Card>

          <Card className="border border-border bg-card shadow-xs ring-0">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 pt-4 pb-2 sm:px-5">
              <CardTitle className="text-xs font-medium text-muted-foreground sm:text-sm">
                Pending CQ Gradings
              </CardTitle>
              <ClipboardCheck
                className={cn(
                  "size-4 shrink-0",
                  summary.pendingCqGradingCount > 0
                    ? "text-warning"
                    : "text-muted-foreground",
                )}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </CardHeader>
            <CardContent className="px-4 pb-4 sm:px-5">
              <p className="font-mono text-2xl font-semibold text-foreground tabular-nums">
                {summary.pendingCqGradingCount}
              </p>
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {summary.publishedExamsCount} published exam
                {summary.publishedExamsCount === 1 ? "" : "s"}
              </p>
            </CardContent>
          </Card>

          <Card className="border border-border bg-card shadow-xs ring-0">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 pt-4 pb-2 sm:px-5">
              <CardTitle className="text-xs font-medium text-muted-foreground sm:text-sm">
                Missed Submissions
              </CardTitle>
              <AlertTriangle
                className={cn(
                  "size-4 shrink-0",
                  summary.unreadMissedSubmissionsCount > 0
                    ? "text-destructive"
                    : "text-muted-foreground",
                )}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </CardHeader>
            <CardContent className="px-4 pb-4 sm:px-5">
              <p
                className={cn(
                  "font-mono text-2xl font-semibold tabular-nums",
                  summary.unreadMissedSubmissionsCount > 0
                    ? "text-destructive"
                    : "text-foreground",
                )}
              >
                {summary.unreadMissedSubmissionsCount}
              </p>
              <p className="mt-1 truncate text-xs text-muted-foreground">
                Unread timeout alerts
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Missed Submission Alert Feed */}
      <Card
        className={cn(
          "border bg-card shadow-xs ring-0",
          summary.unreadMissedSubmissionsCount > 0
            ? "border-destructive/40"
            : "border-border",
        )}
      >
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 font-heading text-lg font-semibold text-foreground">
              <AlertTriangle
                className={cn(
                  "size-4",
                  summary.unreadMissedSubmissionsCount > 0
                    ? "text-destructive"
                    : "text-muted-foreground",
                )}
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>Missed Submission Alerts</span>
            </CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              Students whose exam timer expired without a submitted answer sheet
            </CardDescription>
          </div>
          <Link
            href="/teacher/exams"
            className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-md border border-border bg-card px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span>All Exams</span>
            <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </CardHeader>
        <CardContent>
          {summary.missedSubmissionAlerts.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-muted/40 p-5">
              <p className="text-sm font-medium text-foreground">
                No missed submissions
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                When a student&apos;s written exam expires with zero uploaded pages, an alert appears here.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {summary.missedSubmissionAlerts.map((alert) => (
                <li
                  key={alert.id}
                  className={cn(
                    "flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between",
                    !alert.isRead
                      ? "border-destructive/35 bg-destructive/5"
                      : "border-border bg-muted/25",
                  )}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className="rounded-sm border-destructive/30 bg-destructive/10 text-destructive"
                      >
                        Missed
                      </Badge>
                      {!alert.isRead && (
                        <Badge
                          variant="outline"
                          className="rounded-sm border-border bg-card text-foreground"
                        >
                          Unread
                        </Badge>
                      )}
                      <span className="font-mono text-xs text-muted-foreground tabular-nums">
                        {formatAlertDate(alert.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-foreground">
                      {alert.message}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {alert.metadata?.studentId && (
                      <Link
                        href={`/teacher/students/${alert.metadata.studentId}`}
                        className="inline-flex min-h-11 items-center rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        Student Profile
                      </Link>
                    )}
                    {alert.metadata?.examId && (
                      <Link
                        href={`/teacher/exams/${alert.metadata.examId}`}
                        className="inline-flex min-h-11 items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        <span>Exam Record</span>
                        <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Two-column Workspace Panels: Pending CQ Gradings & Roster */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Pending CQ Gradings */}
        <Card className="border border-border bg-card shadow-xs ring-0">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 font-heading text-lg font-semibold text-foreground">
                <FileText
                  className="size-4 text-accent-brand"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Pending CQ Gradings</span>
              </CardTitle>
              <CardDescription className="mt-1 text-sm text-muted-foreground">
                Written answer sheets ready for marks and feedback
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {summary.pendingCqGradings.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border bg-muted/40 p-5">
                <p className="text-sm font-medium text-foreground">
                  No written scripts waiting
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Submitted Written CQ exams will queue here until graded.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border">
                {summary.pendingCqGradings.map((item) => (
                  <li
                    key={item.attemptId}
                    className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.subjectColorHex }}
                        />
                        <span className="truncate text-sm font-medium text-foreground">
                          {item.studentName}
                        </span>
                        <span className="text-xs text-muted-foreground">·</span>
                        <span className="truncate text-xs text-muted-foreground">
                          {item.subjectName}
                        </span>
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {item.examTitle} ·{" "}
                        <span className="font-mono tabular-nums">
                          {item.pageCount} page{item.pageCount === 1 ? "" : "s"}
                        </span>
                      </p>
                    </div>
                    <Link
                      href={`/teacher/exams/${item.examId}`}
                      className="inline-flex min-h-11 w-fit shrink-0 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <span>Grade Script</span>
                      <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Recent Active Students */}
        <Card className="border border-border bg-card shadow-xs ring-0">
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 font-heading text-lg font-semibold text-foreground">
                <Users
                  className="size-4 text-accent-brand"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Recent Students</span>
              </CardTitle>
              <CardDescription className="mt-1 text-sm text-muted-foreground">
                Quick access to your active roster
              </CardDescription>
            </div>
            <Link
              href="/teacher/students"
              className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-md border border-border bg-card px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span>Manage Roster</span>
              <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </CardHeader>
          <CardContent>
            {summary.recentStudents.length === 0 ? (
              <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed border-border bg-muted/40 p-5">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-foreground">
                    No students linked yet
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Share your invite code or create an 8-digit student account from the Roster page.
                  </p>
                </div>
                <Link
                  href="/teacher/students"
                  className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  <UserPlus className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Add Student</span>
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border">
                {summary.recentStudents.map((student) => (
                  <li key={student.studentId}>
                    <Link
                      href={`/teacher/students/${student.studentId}`}
                      className="flex min-h-11 items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/40"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {student.name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {student.isManagedCodeAccount
                            ? "8-digit access code"
                            : "Google account"}{" "}
                          ·{" "}
                          <span className="font-mono tabular-nums">
                            {student.subjectCount} subject
                            {student.subjectCount === 1 ? "" : "s"}
                          </span>
                        </p>
                      </div>
                      <ArrowRight
                        className="size-4 shrink-0 text-muted-foreground"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
