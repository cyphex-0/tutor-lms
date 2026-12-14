"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  LayoutGrid,
  Loader2,
  Lock,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { SubjectPill } from "@/components/shared/subject-pill";
import { AuthoritativeTimer } from "@/components/student/AuthoritativeTimer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { finalizeMcqAttempt, lockMcqAnswer } from "@/server/actions/mcq-exams";
import type {
  ActiveMcqAttemptData,
  ActiveMcqQuestion,
} from "@/server/dal/mcq-exams";

interface StudentMcqRoomClientProps {
  attempt: ActiveMcqAttemptData;
}

const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

export function StudentMcqRoomClient({ attempt }: StudentMcqRoomClientProps) {
  const router = useRouter();
  const lockingSetRef = useRef<Set<string>>(new Set());
  const expireTriggeredRef = useRef(false);

  const [questions, setQuestions] = useState<ActiveMcqQuestion[]>(
    attempt.questions,
  );
  const [currentIndex, setCurrentIndex] = useState<number>(() => {
    const firstUnanswered = attempt.questions.findIndex((q) => !q.locked);
    return firstUnanswered >= 0 ? firstUnanswered : 0;
  });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [savingQuestionId, setSavingQuestionId] = useState<string | null>(null);
  const [isExpired, setIsExpired] = useState(false);
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [finalizing, setFinalizing] = useState(false);

  const answeredCount = useMemo(
    () => questions.filter((q) => q.locked).length,
    [questions],
  );
  const unansweredCount = Math.max(0, questions.length - answeredCount);
  const currentQuestion = questions[currentIndex] ?? null;

  const finishAndRedirect = useCallback(
    async (trigger: "MANUAL" | "EXPIRED") => {
      setFinalizing(true);
      try {
        const res = await finalizeMcqAttempt(attempt.attemptId, trigger);
        if (!res.ok) {
          toast.error(res.message);
          setFinalizing(false);
          return;
        }
        router.replace(`/student/exams/${attempt.exam.id}/result`);
        router.refresh();
      } catch {
        toast.error("Could not submit exam. Please tap Finish again.");
        setFinalizing(false);
      }
    },
    [attempt.attemptId, attempt.exam.id, router],
  );

  const handleExpire = useCallback(() => {
    if (expireTriggeredRef.current) return;
    expireTriggeredRef.current = true;
    setIsExpired(true);
    setSubmitDialogOpen(false);
    void finishAndRedirect("EXPIRED");
  }, [finishAndRedirect]);

  async function handleSelectOption(questionId: string, optionIndex: number) {
    if (isExpired || finalizing) return;
    if (lockingSetRef.current.has(questionId)) return;

    const target = questions.find((q) => q.id === questionId);
    if (!target || target.locked) return;

    // Synchronous guard against rapid double-taps (< 50ms)
    lockingSetRef.current.add(questionId);
    setSavingQuestionId(questionId);

    // Optimistic lock
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === questionId
          ? { ...q, selectedOptionIndex: optionIndex, locked: true }
          : q,
      ),
    );

    try {
      const res = await lockMcqAnswer({
        attemptId: attempt.attemptId,
        questionId,
        selectedOptionIndex: optionIndex,
      });

      if (!res.ok) {
        if (res.code === "ALREADY_LOCKED") {
          toast.info("Answer is already locked.");
          return;
        }
        if (res.code === "EXAM_EXPIRED") {
          handleExpire();
          return;
        }

        // Revert optimistic lock on transient/validation error
        lockingSetRef.current.delete(questionId);
        setQuestions((prev) =>
          prev.map((q) =>
            q.id === questionId
              ? { ...q, selectedOptionIndex: null, locked: false }
              : q,
          ),
        );
        toast.error(res.message);
      }
    } catch {
      lockingSetRef.current.delete(questionId);
      setQuestions((prev) =>
        prev.map((q) =>
          q.id === questionId
            ? { ...q, selectedOptionIndex: null, locked: false }
            : q,
        ),
      );
      toast.error("Network error while locking answer. Please try again.");
    } finally {
      setSavingQuestionId((prev) => (prev === questionId ? null : prev));
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-8">
      {/* Sticky Exam Bar */}
      <div className="sticky top-16 z-20 space-y-3 rounded-xl border border-border bg-card/95 p-4 shadow-xs backdrop-blur-xs">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <SubjectPill
                name={attempt.exam.subject.name}
                colorHex={attempt.exam.subject.colorHex}
              />
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {attempt.exam.totalMarks}&nbsp;marks
              </span>
            </div>
            <h1 className="mt-1 truncate font-heading text-base font-semibold text-foreground sm:text-lg">
              {attempt.exam.title}
            </h1>
          </div>

          <AuthoritativeTimer endsAt={attempt.endsAt} onExpire={handleExpire} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="border-border bg-muted/60 font-mono text-xs text-foreground tabular-nums"
            >
              {answeredCount} / {questions.length} Answered
            </Badge>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={paletteOpen}
            onClick={() => setPaletteOpen((open) => !open)}
            className="min-h-11 touch-manipulation gap-1.5 text-xs font-medium"
          >
            <LayoutGrid className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Questions</span>
            {paletteOpen ? (
              <ChevronUp className="size-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="size-3.5" aria-hidden="true" />
            )}
          </Button>
        </div>

        {/* Collapsible Question Navigator Palette */}
        {paletteOpen && (
          <div
            className="grid grid-cols-5 gap-2 border-t border-border pt-3 sm:grid-cols-8"
            role="navigation"
            aria-label="Question navigator"
          >
            {questions.map((q, idx) => {
              const isCurrent = idx === currentIndex;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    setCurrentIndex(idx);
                    setPaletteOpen(false);
                  }}
                  aria-label={`Question ${idx + 1}, ${q.locked ? "locked" : "unanswered"}`}
                  aria-current={isCurrent ? "step" : undefined}
                  className={cn(
                    "relative inline-flex min-h-11 touch-manipulation items-center justify-center gap-1 rounded-md border font-mono text-xs font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    q.locked
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:bg-muted",
                    isCurrent && "ring-2 ring-accent-brand ring-offset-1",
                  )}
                >
                  <span>{idx + 1}</span>
                  {q.locked && (
                    <Lock className="size-2.5 opacity-80" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Expiry Banner */}
      {isExpired && (
        <div
          role="alert"
          aria-live="assertive"
          className="flex items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-destructive"
        >
          <Loader2 className="mt-0.5 size-5 shrink-0 animate-spin" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-heading text-sm font-semibold sm:text-base">
              Time Expired — Grading Your Exam
            </p>
            <p className="text-xs leading-relaxed sm:text-sm">
              All locked answers are saved. Calculating your instant result…
            </p>
          </div>
        </div>
      )}

      {/* Active Question Sheet */}
      {currentQuestion && (
        <Card className="border border-border bg-card shadow-xs ring-0">
          <CardHeader className="space-y-3 border-b border-border px-4 pb-4 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-muted-foreground tabular-nums">
                  Question {currentIndex + 1} of {questions.length}
                </span>
                <Badge
                  variant="outline"
                  className="border-border bg-muted/60 font-mono text-xs tabular-nums"
                >
                  {currentQuestion.marks}{" "}
                  {currentQuestion.marks === 1 ? "mark" : "marks"}
                </Badge>
              </div>

              {currentQuestion.locked ? (
                <Badge
                  variant="outline"
                  className="gap-1 border-primary/40 bg-primary/10 text-primary"
                >
                  <Lock className="size-3" aria-hidden="true" />
                  <span>Locked</span>
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="border-border bg-muted text-muted-foreground"
                >
                  Single-select
                </Badge>
              )}
            </div>

            <p className="break-words text-base font-medium leading-relaxed text-foreground sm:text-lg">
              {currentQuestion.questionText}
            </p>
          </CardHeader>

          <CardContent className="space-y-3 px-4 pt-4 sm:px-6">
            {currentQuestion.options.map((optionText, optIdx) => {
              const isSelected = currentQuestion.selectedOptionIndex === optIdx;
              const isSavingThis =
                savingQuestionId === currentQuestion.id && isSelected;
              const disabled =
                currentQuestion.locked || isExpired || finalizing;

              return (
                <button
                  key={optIdx}
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    void handleSelectOption(currentQuestion.id, optIdx)
                  }
                  aria-pressed={isSelected}
                  className={cn(
                    "flex min-h-12 w-full touch-manipulation items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    isSelected
                      ? "border-primary bg-primary/5 text-foreground"
                      : currentQuestion.locked
                        ? "border-border bg-muted/30 text-muted-foreground opacity-70"
                        : "border-border bg-card text-foreground hover:border-primary/50 hover:bg-muted/40 active:bg-muted",
                    disabled && "cursor-default",
                  )}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span
                      className={cn(
                        "mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-semibold",
                        isSelected
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-foreground",
                      )}
                    >
                      {OPTION_LETTERS[optIdx]}
                    </span>
                    <span className="min-w-0 flex-1 whitespace-normal break-words text-sm leading-snug sm:text-base">
                      {optionText}
                    </span>
                  </div>

                  {isSavingThis ? (
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary">
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      <span>Locking</span>
                    </span>
                  ) : isSelected && currentQuestion.locked ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-primary/10 px-2 py-1 text-xs font-medium text-primary">
                      <Lock className="size-3.5" aria-hidden="true" />
                      <span>Locked</span>
                    </span>
                  ) : null}
                </button>
              );
            })}

            <p className="pt-1 text-xs text-muted-foreground">
              {currentQuestion.locked
                ? "Selection permanently locked for this question"
                : "Tap an option to lock your answer (cannot be changed once locked)"}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Prev / Next + Finish Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid grid-cols-2 gap-3 sm:flex sm:items-center">
          <Button
            type="button"
            variant="outline"
            disabled={currentIndex === 0 || finalizing}
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            className="min-h-11 touch-manipulation gap-1.5"
          >
            <ChevronLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Previous</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={currentIndex >= questions.length - 1 || finalizing}
            onClick={() =>
              setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))
            }
            className="min-h-11 touch-manipulation gap-1.5"
          >
            <span>Next</span>
            <ChevronRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
          </Button>
        </div>

        <Button
          type="button"
          disabled={isExpired || finalizing}
          onClick={() => setSubmitDialogOpen(true)}
          className="min-h-11 w-full touch-manipulation gap-2 sm:w-auto"
        >
          {finalizing ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="size-4" strokeWidth={1.75} aria-hidden="true" />
          )}
          <span>{finalizing ? "Submitting…" : "Finish & Submit Exam"}</span>
        </Button>
      </div>

      {/* Finish Confirmation Dialog */}
      <Dialog open={submitDialogOpen} onOpenChange={setSubmitDialogOpen}>
        <DialogContent className="max-w-md overscroll-contain">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-semibold">
              Finish &amp; Submit Exam?
            </DialogTitle>
            <DialogDescription>
              You have answered{" "}
              <strong className="font-mono text-foreground tabular-nums">
                {answeredCount}
              </strong>{" "}
              of{" "}
              <strong className="font-mono text-foreground tabular-nums">
                {questions.length}
              </strong>{" "}
              questions.
              {unansweredCount > 0 ? (
                <>
                  {" "}
                  <span className="font-medium text-warning">
                    {unansweredCount} question
                    {unansweredCount === 1 ? " is" : "s are"} unanswered
                  </span>{" "}
                  and will receive 0 marks.
                </>
              ) : (
                " All questions are answered."
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              disabled={finalizing}
              onClick={() => setSubmitDialogOpen(false)}
              className="min-h-11 touch-manipulation"
            >
              Return to Exam
            </Button>
            <Button
              type="button"
              disabled={finalizing}
              onClick={() => void finishAndRedirect("MANUAL")}
              className="min-h-11 touch-manipulation gap-2"
            >
              {finalizing ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="size-4" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{finalizing ? "Grading…" : "Confirm Submit"}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
