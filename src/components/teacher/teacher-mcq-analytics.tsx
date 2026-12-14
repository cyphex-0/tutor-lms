"use client";

import Link from "next/link";
import {
  BarChart3,
  CheckCircle2,
  Clock,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { TeacherMcqAnalyticsData } from "@/server/dal/mcq-exams";

interface TeacherMcqAnalyticsProps {
  analytics: TeacherMcqAnalyticsData;
  unassignedStudentsCount: number;
  onOpenAssignDialog: () => void;
}

const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

const STATUS_META = {
  NOT_STARTED: {
    label: "Not Started",
    className: "border-border bg-muted text-muted-foreground",
  },
  IN_PROGRESS: {
    label: "In Progress",
    className: "border-accent-brand/40 bg-accent text-accent-brand",
  },
  SUBMITTED: {
    label: "Submitted",
    className: "border-success/40 bg-success/10 text-success",
  },
  AUTO_SUBMITTED: {
    label: "Auto-Submitted",
    className: "border-warning/40 bg-warning/10 text-warning",
  },
  MISSED: {
    label: "Missed",
    className: "border-destructive/40 bg-destructive/10 text-destructive",
  },
} as const;

function formatDurationSeconds(seconds: number | null): string {
  if (seconds === null) return "—";
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

export function TeacherMcqAnalytics({
  analytics,
  unassignedStudentsCount,
  onOpenAssignDialog,
}: TeacherMcqAnalyticsProps) {
  const { exam, summary, scoreboard, questionBreakdown } = analytics;

  const avgPercent =
    summary.averageScore !== null && exam.totalMarks > 0
      ? Math.round((summary.averageScore / exam.totalMarks) * 1000) / 10
      : null;

  return (
    <div className="space-y-6">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="border border-border bg-card shadow-xs ring-0">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <TrendingUp className="size-3.5" aria-hidden="true" />
              <span>Average Score</span>
            </CardDescription>
            <CardTitle className="font-mono text-xl font-semibold text-foreground tabular-nums sm:text-2xl">
              {summary.averageScore !== null
                ? `${summary.averageScore} / ${exam.totalMarks}`
                : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-muted-foreground">
            {avgPercent !== null ? (
              <span className="font-mono tabular-nums">{avgPercent}% avg</span>
            ) : (
              <span>No completed attempts</span>
            )}
          </CardContent>
        </Card>

        <Card className="border border-border bg-card shadow-xs ring-0">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <BarChart3 className="size-3.5" aria-hidden="true" />
              <span>High / Low</span>
            </CardDescription>
            <CardTitle className="font-mono text-xl font-semibold text-foreground tabular-nums sm:text-2xl">
              {summary.highestScore !== null && summary.lowestScore !== null
                ? `${summary.highestScore} / ${summary.lowestScore}`
                : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-muted-foreground">
            Out of{" "}
            <span className="font-mono tabular-nums">{exam.totalMarks}</span>{" "}
            marks
          </CardContent>
        </Card>

        <Card className="border border-border bg-card shadow-xs ring-0">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Users className="size-3.5" aria-hidden="true" />
              <span>Completion Rate</span>
            </CardDescription>
            <CardTitle className="font-mono text-xl font-semibold text-foreground tabular-nums sm:text-2xl">
              {summary.completionRate}%
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-muted-foreground">
            <span className="font-mono tabular-nums">
              {summary.completedCount} / {summary.totalAssigned}
            </span>{" "}
            completed
          </CardContent>
        </Card>

        <Card className="border border-border bg-card shadow-xs ring-0">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Clock className="size-3.5" aria-hidden="true" />
              <span>Avg. Time Taken</span>
            </CardDescription>
            <CardTitle className="font-mono text-xl font-semibold text-foreground tabular-nums sm:text-2xl">
              {formatDurationSeconds(summary.averageTimeSeconds)}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-muted-foreground">
            Limit{" "}
            <span className="font-mono tabular-nums">
              {exam.durationMinutes} min
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Student Scoreboard */}
      <Card className="border border-border bg-card shadow-xs ring-0">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="font-heading text-lg font-semibold">
              Student Scoreboard
            </CardTitle>
            <CardDescription>
              <span className="font-mono tabular-nums">
                {summary.totalAssigned}
              </span>{" "}
              assigned &middot;{" "}
              <span className="font-mono tabular-nums">
                {summary.completedCount}
              </span>{" "}
              graded &middot;{" "}
              <span className="font-mono tabular-nums">
                {summary.inProgressCount}
              </span>{" "}
              in progress
            </CardDescription>
          </div>

          {unassignedStudentsCount > 0 && (
            <Button
              type="button"
              variant="outline"
              onClick={onOpenAssignDialog}
              className="min-h-11 touch-manipulation gap-2"
            >
              <UserPlus className="size-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Assign Students</span>
            </Button>
          )}
        </CardHeader>

        <CardContent>
          {scoreboard.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border bg-muted/40 p-5 text-sm text-muted-foreground">
              No students assigned yet.
            </p>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="space-y-3 md:hidden">
                {scoreboard.map((row) => {
                  const meta = STATUS_META[row.status];
                  return (
                    <div
                      key={row.studentId}
                      className="space-y-2.5 rounded-lg border border-border bg-card p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/teacher/students/${row.studentId}`}
                          className="min-w-0 truncate font-medium text-foreground hover:text-primary"
                        >
                          {row.studentName}
                        </Link>
                        <Badge variant="outline" className={meta.className}>
                          {meta.label}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 text-xs">
                        <span className="font-mono font-semibold text-foreground tabular-nums">
                          {row.score !== null
                            ? `${row.score} / ${exam.totalMarks} (${row.percentage ?? 0}%)`
                            : "—"}
                        </span>
                        <span className="font-mono text-muted-foreground tabular-nums">
                          +{row.correctCount} / -{row.wrongCount} /{" "}
                          {row.unansweredCount} skip &middot;{" "}
                          {formatDurationSeconds(row.timeTakenSeconds)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                      <th className="py-2.5 pr-4">Student</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5">Score</th>
                      <th className="px-3 py-2.5">Accuracy</th>
                      <th className="px-3 py-2.5">Correct / Wrong / Skip</th>
                      <th className="py-2.5 pl-3 text-right">Time Taken</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {scoreboard.map((row) => {
                      const meta = STATUS_META[row.status];
                      return (
                        <tr key={row.studentId} className="hover:bg-muted/30">
                          <td className="py-3 pr-4 font-medium text-foreground">
                            <Link
                              href={`/teacher/students/${row.studentId}`}
                              className="hover:text-primary hover:underline"
                            >
                              {row.studentName}
                            </Link>
                          </td>
                          <td className="px-3 py-3">
                            <Badge variant="outline" className={meta.className}>
                              {meta.label}
                            </Badge>
                          </td>
                          <td className="px-3 py-3 font-mono font-medium text-foreground tabular-nums">
                            {row.score !== null
                              ? `${row.score} / ${exam.totalMarks}`
                              : "—"}
                          </td>
                          <td className="px-3 py-3 font-mono text-muted-foreground tabular-nums">
                            {row.percentage !== null ? `${row.percentage}%` : "—"}
                          </td>
                          <td className="px-3 py-3 font-mono text-xs tabular-nums">
                            <span className="text-success">
                              {row.correctCount}
                            </span>
                            {" / "}
                            <span className="text-destructive">
                              {row.wrongCount}
                            </span>
                            {" / "}
                            <span className="text-muted-foreground">
                              {row.unansweredCount}
                            </span>
                          </td>
                          <td className="py-3 pl-3 text-right font-mono text-xs text-muted-foreground tabular-nums">
                            {formatDurationSeconds(row.timeTakenSeconds)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Question Difficulty Breakdown */}
      <Card className="border border-border bg-card shadow-xs ring-0">
        <CardHeader>
          <CardTitle className="font-heading text-lg font-semibold">
            Question Difficulty Breakdown
          </CardTitle>
          <CardDescription>
            Accuracy percentage per question across{" "}
            <span className="font-mono tabular-nums">
              {summary.completedCount}
            </span>{" "}
            completed attempt{summary.completedCount === 1 ? "" : "s"}.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {questionBreakdown.map((q, idx) => {
            const hasAttempts = summary.completedCount > 0;
            const tier = !hasAttempts
              ? "neutral"
              : q.accuracyPercent >= 75
                ? "strong"
                : q.accuracyPercent >= 40
                  ? "moderate"
                  : "weak";

            return (
              <div
                key={q.id}
                className="space-y-3 rounded-lg border border-border bg-card p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-muted-foreground tabular-nums">
                      Q{idx + 1}
                    </span>
                    <Badge
                      variant="outline"
                      className="border-border bg-muted/60 font-mono text-xs tabular-nums"
                    >
                      {q.marks} {q.marks === 1 ? "mark" : "marks"}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">
                      {q.correctCount}/{summary.completedCount} correct
                    </span>
                    <Badge
                      variant="outline"
                      className={cn(
                        "font-mono text-xs tabular-nums",
                        tier === "strong" &&
                          "border-success/40 bg-success/10 text-success",
                        tier === "moderate" &&
                          "border-warning/40 bg-warning/10 text-warning",
                        tier === "weak" &&
                          "border-destructive/40 bg-destructive/10 text-destructive",
                        tier === "neutral" &&
                          "border-border bg-muted text-muted-foreground",
                      )}
                    >
                      {hasAttempts
                        ? `${q.accuracyPercent}%${tier === "weak" ? " · Needs Review" : ""}`
                        : "No Data"}
                    </Badge>
                  </div>
                </div>

                {/* Accuracy Bar */}
                {hasAttempts && (
                  <div
                    className="h-2 w-full overflow-hidden rounded-full bg-muted"
                    aria-hidden="true"
                  >
                    <div
                      className={cn(
                        "h-full rounded-full transition-[width] duration-300",
                        tier === "strong" && "bg-success",
                        tier === "moderate" && "bg-warning",
                        tier === "weak" && "bg-destructive",
                      )}
                      style={{
                        width: `${Math.min(100, Math.max(0, q.accuracyPercent))}%`,
                      }}
                    />
                  </div>
                )}

                <p className="break-words text-sm font-medium leading-relaxed text-foreground">
                  {q.questionText}
                </p>

                <div className="grid gap-1.5 sm:grid-cols-2">
                  {q.options.map((opt, optIdx) => {
                    const isCorrect = optIdx === q.correctOptionIndex;
                    return (
                      <div
                        key={optIdx}
                        className={cn(
                          "flex items-start justify-between gap-2 rounded-md border px-2.5 py-2 text-xs",
                          isCorrect
                            ? "border-success/50 bg-success/10 text-foreground"
                            : "border-border bg-muted/20 text-muted-foreground",
                        )}
                      >
                        <div className="flex min-w-0 items-start gap-2">
                          <span
                            className={cn(
                              "mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded font-mono text-[11px] font-semibold",
                              isCorrect
                                ? "bg-success text-white"
                                : "bg-muted text-foreground",
                            )}
                          >
                            {OPTION_LETTERS[optIdx]}
                          </span>
                          <span className="break-words leading-snug">{opt}</span>
                        </div>
                        {isCorrect && (
                          <CheckCircle2
                            className="mt-0.5 size-3.5 shrink-0 text-success"
                            aria-label="Correct option"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                {q.explanation && (
                  <p className="rounded-md border border-border bg-muted/30 px-3 py-2 text-xs leading-relaxed text-muted-foreground break-words">
                    <strong className="font-medium text-foreground">
                      Explanation:
                    </strong>{" "}
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
