"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  MinusCircle,
  XCircle,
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
import type { McqGradedResult } from "@/server/dal/exam-finalizer";

interface StudentMcqResultClientProps {
  result: McqGradedResult;
}

type ReviewFilter = "ALL" | "NEEDS_REVIEW" | "CORRECT";

const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

function formatTimeTaken(startedAt: Date, submittedAt: Date | null): string {
  if (!submittedAt) return "—";
  const startMs =
    typeof startedAt === "string" ? new Date(startedAt).getTime() : startedAt.getTime();
  const endMs =
    typeof submittedAt === "string"
      ? new Date(submittedAt).getTime()
      : submittedAt.getTime();
  const totalSec = Math.max(0, Math.round((endMs - startMs) / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

export function StudentMcqResultClient({ result }: StudentMcqResultClientProps) {
  const [filter, setFilter] = useState<ReviewFilter>("ALL");

  const filteredQuestions = useMemo(() => {
    if (filter === "CORRECT") {
      return result.questions.filter((q) => q.isCorrect);
    }
    if (filter === "NEEDS_REVIEW") {
      return result.questions.filter((q) => !q.isCorrect);
    }
    return result.questions;
  }, [filter, result.questions]);

  const statusMeta =
    result.status === "SUBMITTED"
      ? {
          label: "Submitted",
          className: "border-success/40 bg-success/10 text-success",
        }
      : result.status === "AUTO_SUBMITTED"
        ? {
            label: "Auto-Submitted",
            className: "border-warning/40 bg-warning/10 text-warning",
          }
        : {
            label: "Missed",
            className: "border-destructive/40 bg-destructive/10 text-destructive",
          };

  return (
    <div className="mx-auto max-w-2xl space-y-6 pb-8">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/student/exams"
          className="inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to Exams</span>
        </Link>
      </div>

      {/* Score Summary Card */}
      <Card className="border border-border bg-card shadow-xs ring-0">
        <CardHeader className="space-y-3 border-b border-border px-4 pb-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant="outline" className={statusMeta.className}>
              {statusMeta.label}
            </Badge>
            <span className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground tabular-nums">
              <Clock className="size-3.5" aria-hidden="true" />
              {formatTimeTaken(result.startedAt, result.submittedAt)}
            </span>
          </div>

          <div>
            <CardTitle className="font-heading text-xl font-semibold text-foreground text-balance sm:text-2xl">
              {result.examTitle}
            </CardTitle>
            {result.examTopic && (
              <CardDescription className="mt-1 text-sm text-muted-foreground">
                Topic: {result.examTopic}
              </CardDescription>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-4 px-4 pt-4 sm:px-6">
          <div className="flex flex-wrap items-baseline justify-between gap-4 rounded-lg border border-border bg-muted/30 p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Final Score
              </p>
              <p className="mt-1 font-mono text-3xl font-semibold text-foreground tabular-nums sm:text-4xl">
                {result.score}{" "}
                <span className="text-lg font-normal text-muted-foreground">
                  / {result.totalMarks}
                </span>
              </p>
            </div>

            <div className="text-right">
              <p className="text-xs font-medium text-muted-foreground">
                Accuracy
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-foreground tabular-nums sm:text-3xl">
                {result.percentage}%
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <div className="rounded-lg border border-success/30 bg-success/5 p-3">
              <p className="flex items-center gap-1 text-xs font-medium text-success">
                <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
                <span>Correct</span>
              </p>
              <p className="mt-1 font-mono text-lg font-semibold text-foreground tabular-nums">
                {result.correctCount}
              </p>
            </div>

            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3">
              <p className="flex items-center gap-1 text-xs font-medium text-destructive">
                <XCircle className="size-3.5 shrink-0" aria-hidden="true" />
                <span>Wrong</span>
              </p>
              <p className="mt-1 font-mono text-lg font-semibold text-foreground tabular-nums">
                {result.wrongCount}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-muted/40 p-3">
              <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                <MinusCircle className="size-3.5 shrink-0" aria-hidden="true" />
                <span>Skipped</span>
              </p>
              <p className="mt-1 font-mono text-lg font-semibold text-foreground tabular-nums">
                {result.unansweredCount}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Review Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-heading text-lg font-semibold text-foreground">
          Answer Review (
          <span className="font-mono tabular-nums">
            {filteredQuestions.length}
          </span>
          )
        </h2>

        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Filter reviewed questions"
        >
          {(
            [
              { value: "ALL", label: "All" },
              { value: "NEEDS_REVIEW", label: "Wrong & Skipped" },
              { value: "CORRECT", label: "Correct" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFilter(opt.value)}
              aria-pressed={filter === opt.value}
              className={cn(
                "inline-flex min-h-11 touch-manipulation items-center rounded-md border px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-sm",
                filter === opt.value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:bg-muted",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Question-by-Question Review */}
      {filteredQuestions.length === 0 ? (
        <Card className="border border-dashed border-border bg-card shadow-xs ring-0">
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            No questions match this filter.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredQuestions.map((q) => {
            const isUnanswered = q.selectedOptionIndex === null;
            return (
              <Card
                key={q.id}
                className="border border-border bg-card shadow-xs ring-0"
              >
                <CardHeader className="space-y-3 border-b border-border px-4 pb-4 sm:px-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-muted-foreground tabular-nums">
                        Q{q.sortOrder + 1}
                      </span>
                      <span className="font-mono text-xs text-muted-foreground tabular-nums">
                        {q.isCorrect ? `+${q.marks}` : `0`} / {q.marks}{" "}
                        {q.marks === 1 ? "mark" : "marks"}
                      </span>
                    </div>

                    {q.isCorrect ? (
                      <Badge
                        variant="outline"
                        className="gap-1 border-success/40 bg-success/10 text-success"
                      >
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        <span>Correct</span>
                      </Badge>
                    ) : isUnanswered ? (
                      <Badge
                        variant="outline"
                        className="gap-1 border-border bg-muted text-muted-foreground"
                      >
                        <MinusCircle className="size-3.5" aria-hidden="true" />
                        <span>Unanswered</span>
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="gap-1 border-destructive/40 bg-destructive/10 text-destructive"
                      >
                        <XCircle className="size-3.5" aria-hidden="true" />
                        <span>Incorrect</span>
                      </Badge>
                    )}
                  </div>

                  <p className="break-words text-sm font-medium leading-relaxed text-foreground sm:text-base">
                    {q.questionText}
                  </p>
                </CardHeader>

                <CardContent className="space-y-2 px-4 pt-4 sm:px-6">
                  {q.options.map((optText, optIdx) => {
                    const isCorrectOpt = optIdx === q.correctOptionIndex;
                    const isChosenOpt = optIdx === q.selectedOptionIndex;
                    const isWrongChoice = isChosenOpt && !isCorrectOpt;

                    return (
                      <div
                        key={optIdx}
                        className={cn(
                          "flex flex-wrap items-start justify-between gap-2 rounded-lg border px-3 py-2.5 text-sm",
                          isCorrectOpt &&
                            "border-success/50 bg-success/10 text-foreground",
                          isWrongChoice &&
                            "border-destructive/50 bg-destructive/10 text-foreground",
                          !isCorrectOpt &&
                            !isWrongChoice &&
                            "border-border bg-muted/20 text-muted-foreground",
                        )}
                      >
                        <div className="flex min-w-[min(100%,14rem)] flex-1 items-start gap-2.5">
                          <span
                            className={cn(
                              "mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded font-mono text-xs font-semibold",
                              isCorrectOpt
                                ? "bg-success text-white"
                                : isWrongChoice
                                  ? "bg-destructive text-white"
                                  : "bg-muted text-foreground",
                            )}
                          >
                            {OPTION_LETTERS[optIdx]}
                          </span>
                          <span className="min-w-0 flex-1 whitespace-normal break-words leading-snug">
                            {optText}
                          </span>
                        </div>

                        {isCorrectOpt && (
                          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-success">
                            <CheckCircle2 className="size-3.5" aria-hidden="true" />
                            <span>
                              {isChosenOpt ? "Your Answer · Correct" : "Correct"}
                            </span>
                          </span>
                        )}

                        {isWrongChoice && (
                          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-destructive">
                            <XCircle className="size-3.5" aria-hidden="true" />
                            <span>Your Answer</span>
                          </span>
                        )}
                      </div>
                    );
                  })}

                  {q.explanation && (
                    <div className="mt-2 rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground break-words sm:text-sm">
                      <strong className="font-medium text-foreground">
                        Explanation:
                      </strong>{" "}
                      {q.explanation}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
