"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { AttemptStatus, ExamType } from "@prisma/client";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  Play,
  RefreshCw,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { SubjectPill } from "@/components/shared/subject-pill";
import { AuthoritativeTimer } from "@/components/student/AuthoritativeTimer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { startExamAttempt } from "@/server/actions/exams";

interface StudentExamBriefingData {
  assignmentId: string;
  assignedAt: Date;
  dueAt: Date | null;
  exam: {
    id: string;
    title: string;
    topic: string | null;
    instructions: string | null;
    type: ExamType;
    durationMinutes: number;
    totalMarks: number;
    availableFrom: Date | null;
    availableUntil: Date | null;
    subject: {
      id: string;
      name: string;
      colorHex: string;
    };
    teacher: {
      id: string;
      name: string;
    };
  };
  attempt: {
    id: string;
    status: AttemptStatus;
    startedAt: Date;
    endsAt: Date;
    submittedAt: Date | null;
    score: number | null;
    gradedAt: Date | null;
    teacherFeedback: string | null;
  } | null;
}

interface StudentExamBriefingClientProps {
  briefing: StudentExamBriefingData;
  serverNowMs: number;
}

function formatDateTime(date: Date | string | null): string {
  if (!date) return "—";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(typeof date === "string" ? new Date(date) : date);
}

export function StudentExamBriefingClient({
  briefing,
  serverNowMs,
}: StudentExamBriefingClientProps) {
  const router = useRouter();
  const { exam, attempt } = briefing;

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [starting, setStarting] = useState(false);

  const isInProgress = attempt?.status === "IN_PROGRESS";
  const isInProgressExpired =
    isInProgress && attempt !== null && attempt.endsAt.getTime() <= serverNowMs;

  async function handleStartExam() {
    setStarting(true);
    try {
      const res = await startExamAttempt(exam.id);
      if (!res.ok) {
        toast.error(res.message);
        setConfirmOpen(false);
        return;
      }
      router.push(`/student/exams/${exam.id}/room`);
    } finally {
      setStarting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          href="/student/exams"
          className="inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to Exams</span>
        </Link>
      </div>

      {/* Exam Overview */}
      <Card className="border border-border bg-card shadow-xs ring-0">
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <SubjectPill
              name={exam.subject.name}
              colorHex={exam.subject.colorHex}
            />
            <Badge variant="outline" className="border-border bg-muted/60">
              {exam.type === "WRITTEN_CQ" ? "Written CQ" : "MCQ"}
            </Badge>
          </div>

          <div>
            <CardTitle className="font-heading text-xl font-semibold text-foreground text-balance sm:text-2xl">
              {exam.title}
            </CardTitle>
            {exam.topic && (
              <CardDescription className="mt-1 text-sm text-muted-foreground">
                Topic: {exam.topic}
              </CardDescription>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 rounded-lg border border-border bg-muted/40 p-3 text-sm sm:grid-cols-3">
            <div className="flex items-center gap-2 text-foreground">
              <User className="size-4 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
              <span className="truncate">{exam.teacher.name}</span>
            </div>
            <div className="flex items-center gap-2 font-mono text-foreground tabular-nums">
              <Clock className="size-4 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
              <span>{exam.durationMinutes}&nbsp;min</span>
            </div>
            <div className="flex items-center gap-2 font-mono text-foreground tabular-nums">
              <FileText className="size-4 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
              <span>{exam.totalMarks}&nbsp;marks</span>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-5 border-t border-border pt-4">
          {exam.instructions && (
            <div className="space-y-1.5">
              <h2 className="text-xs font-medium text-muted-foreground">
                Instructions
              </h2>
              <p className="max-w-prose whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                {exam.instructions}
              </p>
            </div>
          )}

          {/* Rules */}
          <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-4">
            <h2 className="font-heading text-sm font-semibold text-foreground">
              Exam Rules
            </h2>
            <ul className="space-y-1.5 text-sm text-muted-foreground">
              <li>
                1. The countdown timer starts as soon as you begin and{" "}
                <strong className="font-medium text-foreground">
                  cannot be paused or reset
                </strong>
                .
              </li>
              <li>
                2. Refreshing the page or switching devices keeps your exact server
                end time.
              </li>
              {exam.type === "WRITTEN_CQ" ? (
                <li>
                  3. Upload clear photos of your written answer pages before{" "}
                  <span className="font-mono tabular-nums">00:00</span> and tap{" "}
                  <strong className="font-medium text-foreground">
                    Submit Answer Sheet
                  </strong>
                  .
                </li>
              ) : (
                <li>
                  3. Select one option per question; unanswered questions receive
                  zero marks.
                </li>
              )}
            </ul>
          </div>

          {/* Attempt State CTA */}
          {attempt === null && (
            <Button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="min-h-11 w-full touch-manipulation gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <Play className="size-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Start Exam</span>
            </Button>
          )}

          {isInProgress && !isInProgressExpired && attempt && (
            <div className="flex flex-col gap-3 rounded-lg border border-accent-brand/40 bg-accent/40 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  Exam in progress
                </p>
                <AuthoritativeTimer endsAt={attempt.endsAt} size="compact" />
              </div>
              <Link
                href={`/student/exams/${exam.id}/room`}
                className="inline-flex min-h-11 shrink-0 touch-manipulation items-center justify-center gap-2 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                <span>Resume Exam Room</span>
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          )}

          {isInProgress && isInProgressExpired && (
            <div className="flex flex-col gap-3 rounded-lg border border-warning/40 bg-warning/10 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5 text-sm text-warning">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Time Expired — Finalizing Submission</p>
                  <p className="text-xs text-muted-foreground">
                    Allowing a few seconds for any in-flight uploads to finish confirming.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => router.refresh()}
                className="min-h-11 shrink-0 touch-manipulation gap-2 bg-card"
              >
                <RefreshCw className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Refresh Status</span>
              </Button>
            </div>
          )}

          {attempt && attempt.status !== "IN_PROGRESS" && (
            <div className="space-y-3 rounded-lg border border-border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {attempt.status === "MISSED" ? (
                    <AlertCircle className="size-5 text-destructive" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="size-5 text-success" aria-hidden="true" />
                  )}
                  <span className="font-heading text-base font-semibold text-foreground">
                    {attempt.status === "SUBMITTED"
                      ? "Submitted"
                      : attempt.status === "AUTO_SUBMITTED"
                        ? "Auto-Submitted"
                        : "Missed"}
                  </span>
                </div>

                <span className="font-mono text-base font-semibold text-foreground tabular-nums">
                  {attempt.score !== null
                    ? `${attempt.score} / ${exam.totalMarks}`
                    : attempt.status === "MISSED"
                      ? `0 / ${exam.totalMarks}`
                      : "Pending grade"}
                </span>
              </div>

              <p className="text-xs text-muted-foreground">
                {attempt.submittedAt
                  ? `Submitted at ${formatDateTime(attempt.submittedAt)}`
                  : `Ended at ${formatDateTime(attempt.endsAt)}`}
              </p>

              {attempt.teacherFeedback && (
                <div className="rounded-md border border-border bg-muted/40 p-3 text-sm">
                  <p className="text-xs font-medium text-muted-foreground">
                    Teacher Feedback
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-foreground">
                    {attempt.teacherFeedback}
                  </p>
                </div>
              )}

              {exam.type === "MCQ" && (
                <Link
                  href={`/student/exams/${exam.id}/result`}
                  className="inline-flex min-h-11 w-full touch-manipulation items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:w-auto"
                >
                  <span>View Detailed Results &amp; Answer Key</span>
                  <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Start Exam Confirmation Dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="max-w-md overscroll-contain">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-semibold">
              Start Timed Exam?
            </DialogTitle>
            <DialogDescription>
              You have{" "}
              <span className="font-mono font-semibold text-foreground tabular-nums">
                {exam.durationMinutes} minutes
              </span>{" "}
              to complete &ldquo;{exam.title}&rdquo;. Once started, the timer{" "}
              <strong>cannot be paused or reset</strong>.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={starting}
              onClick={() => setConfirmOpen(false)}
              className="min-h-11 touch-manipulation"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={starting}
              onClick={() => void handleStartExam()}
              className="min-h-11 touch-manipulation gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {starting && (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              )}
              <span>{starting ? "Starting…" : "Confirm & Start"}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
