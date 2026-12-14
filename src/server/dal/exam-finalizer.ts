import "server-only";
import type { AttemptStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { WRITTEN_UPLOAD_GRACE_MS } from "@/server/validators/exams";

export interface FinalizeAttemptResult {
  finalized: boolean;
  status: Extract<AttemptStatus, "MISSED" | "AUTO_SUBMITTED"> | null;
}

export interface SweepExpiredAttemptsOptions {
  teacherId?: string;
  studentId?: string;
  examId?: string;
  limit?: number;
}

export interface SweepExpiredAttemptsResult {
  checkedCount: number;
  finalizedCount: number;
  missedCount: number;
  autoSubmittedCount: number;
}

export interface McqQuestionReviewItem {
  id: string;
  sortOrder: number;
  questionText: string;
  options: string[];
  correctOptionIndex: number;
  marks: number;
  explanation: string | null;
  selectedOptionIndex: number | null;
  isCorrect: boolean;
}

export interface McqGradedResult {
  attemptId: string;
  examId: string;
  examTitle: string;
  examTopic: string | null;
  status: AttemptStatus;
  score: number;
  totalMarks: number;
  percentage: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  totalQuestions: number;
  startedAt: Date;
  endsAt: Date;
  submittedAt: Date | null;
  gradedAt: Date | null;
  questions: McqQuestionReviewItem[];
}

export type FinalizeMcqAttemptDalResult =
  | { ok: true; data: McqGradedResult }
  | { ok: false; code: "NOT_FOUND" | "FORBIDDEN" | "NOT_EXPIRED_YET"; message: string };

interface GradeMcqAttemptParams {
  attemptId: string;
  teacherId: string;
  examId: string;
  examTitle: string;
  totalMarks: number;
  studentId: string;
  studentName: string;
  submittedAt: Date;
  gradedAt: Date;
  trigger: "MANUAL" | "EXPIRED";
}

/**
 * Shared transactional MCQ grading helper:
 * sums `question.marks` for all `isCorrect` persisted `McqAnswer` rows,
 * updates `score` + `gradedAt` + `submittedAt`, and notifies the teacher.
 */
async function gradeMcqAttemptInTx(
  tx: Prisma.TransactionClient,
  params: GradeMcqAttemptParams,
): Promise<number> {
  const answers = await tx.mcqAnswer.findMany({
    where: { attemptId: params.attemptId },
    select: {
      isCorrect: true,
      question: {
        select: {
          marks: true,
        },
      },
    },
  });

  const score = answers.reduce(
    (acc, answer) => acc + (answer.isCorrect ? answer.question.marks : 0),
    0,
  );

  await tx.examAttempt.update({
    where: { id: params.attemptId },
    data: {
      score,
      gradedAt: params.gradedAt,
      submittedAt: params.submittedAt,
    },
  });

  const triggerLabel =
    params.trigger === "MANUAL" ? "submitted" : "auto-submitted on timer expiry";

  await tx.notification.create({
    data: {
      userId: params.teacherId,
      type: "EXAM_SUBMITTED",
      title:
        params.trigger === "MANUAL"
          ? "MCQ Exam Submitted"
          : "MCQ Exam Auto-Submitted",
      message: `${params.studentName} ${triggerLabel} "${params.examTitle}" — Score: ${score} / ${params.totalMarks}.`,
      metadata: {
        examId: params.examId,
        attemptId: params.attemptId,
        studentId: params.studentId,
        score,
        totalMarks: params.totalMarks,
        trigger: params.trigger,
      },
    },
  });

  return score;
}

/**
 * Atomically finalizes a single expired `IN_PROGRESS` exam attempt inside a transaction.
 *
 * Uses `updateMany({ where: { id, status: "IN_PROGRESS", endsAt: { lt: cutoff } } })`
 * so concurrent cron + lazy sweeps never produce duplicate notifications.
 *
 * - `WRITTEN_CQ` with 0 uploaded images -> `MISSED` + teacher `MISSED_SUBMISSION` notification.
 * - `WRITTEN_CQ` with >= 1 uploaded image -> `AUTO_SUBMITTED` (preserves uploaded pages).
 * - `MCQ` -> grades persisted `McqAnswer` rows, sets `score` + `gradedAt`, and notifies teacher.
 */
export async function finalizeExpiredAttempt(
  attemptId: string,
  options?: { now?: Date },
): Promise<FinalizeAttemptResult> {
  const now = options?.now ?? new Date();
  const cutoff = new Date(now.getTime() - WRITTEN_UPLOAD_GRACE_MS);

  return prisma.$transaction(async (tx) => {
    const claimed = await tx.examAttempt.updateMany({
      where: {
        id: attemptId,
        status: "IN_PROGRESS",
        endsAt: { lt: cutoff },
      },
      data: {
        status: "AUTO_SUBMITTED",
        submittedAt: now,
      },
    });

    if (claimed.count === 0) {
      return { finalized: false, status: null };
    }

    const attempt = await tx.examAttempt.findUnique({
      where: { id: attemptId },
      select: {
        id: true,
        teacherId: true,
        endsAt: true,
        exam: {
          select: {
            id: true,
            title: true,
            type: true,
            totalMarks: true,
          },
        },
        student: {
          select: {
            id: true,
            name: true,
          },
        },
        _count: {
          select: {
            writtenImages: true,
          },
        },
      },
    });

    if (!attempt) {
      return { finalized: false, status: null };
    }

    if (attempt.exam.type === "WRITTEN_CQ") {
      if (attempt._count.writtenImages === 0) {
        await tx.examAttempt.update({
          where: { id: attempt.id },
          data: {
            status: "MISSED",
            submittedAt: null,
          },
        });

        await tx.notification.create({
          data: {
            userId: attempt.teacherId,
            type: "MISSED_SUBMISSION",
            title: "Missed Exam Submission",
            message: `${attempt.student.name} missed "${attempt.exam.title}" (expired ${attempt.endsAt.toISOString()}).`,
            metadata: {
              examId: attempt.exam.id,
              attemptId: attempt.id,
              studentId: attempt.student.id,
              endsAt: attempt.endsAt.toISOString(),
            },
          },
        });

        return { finalized: true, status: "MISSED" };
      }

      return { finalized: true, status: "AUTO_SUBMITTED" };
    }

    await gradeMcqAttemptInTx(tx, {
      attemptId: attempt.id,
      teacherId: attempt.teacherId,
      examId: attempt.exam.id,
      examTitle: attempt.exam.title,
      totalMarks: attempt.exam.totalMarks,
      studentId: attempt.student.id,
      studentName: attempt.student.name,
      submittedAt: attempt.endsAt,
      gradedAt: now,
      trigger: "EXPIRED",
    });

    return { finalized: true, status: "AUTO_SUBMITTED" };
  });
}

/**
 * Atomically grades and finalizes an MCQ attempt (`MANUAL` submit or `EXPIRED` timer).
 * Idempotent under concurrent calls (e.g. client timer expiry racing the 1-minute cron):
 * if already finalized, returns the persisted graded result.
 */
export async function finalizeMcqAttemptInDal(
  attemptId: string,
  trigger: "MANUAL" | "EXPIRED",
  options?: { studentId?: string; now?: Date },
): Promise<FinalizeMcqAttemptDalResult> {
  const now = options?.now ?? new Date();

  return prisma.$transaction(async (tx) => {
    const attempt = await tx.examAttempt.findUnique({
      where: { id: attemptId },
      select: {
        id: true,
        examId: true,
        studentId: true,
        teacherId: true,
        status: true,
        startedAt: true,
        endsAt: true,
        submittedAt: true,
        score: true,
        gradedAt: true,
        exam: {
          select: {
            id: true,
            title: true,
            topic: true,
            type: true,
            totalMarks: true,
          },
        },
        student: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!attempt || attempt.exam.type !== "MCQ") {
      return {
        ok: false,
        code: "NOT_FOUND",
        message: "MCQ exam attempt not found.",
      };
    }

    if (options?.studentId && attempt.studentId !== options.studentId) {
      return {
        ok: false,
        code: "FORBIDDEN",
        message: "You do not have access to this exam attempt.",
      };
    }

    if (attempt.status === "IN_PROGRESS") {
      if (trigger === "EXPIRED" && now.getTime() < attempt.endsAt.getTime() - 1_500) {
        return {
          ok: false,
          code: "NOT_EXPIRED_YET",
          message: "Exam timer has not expired yet.",
        };
      }

      const targetStatus: AttemptStatus =
        trigger === "MANUAL" ? "SUBMITTED" : "AUTO_SUBMITTED";
      const targetSubmittedAt = trigger === "MANUAL" ? now : attempt.endsAt;

      const claimed = await tx.examAttempt.updateMany({
        where: {
          id: attempt.id,
          status: "IN_PROGRESS",
        },
        data: {
          status: targetStatus,
          submittedAt: targetSubmittedAt,
        },
      });

      if (claimed.count > 0) {
        await gradeMcqAttemptInTx(tx, {
          attemptId: attempt.id,
          teacherId: attempt.teacherId,
          examId: attempt.exam.id,
          examTitle: attempt.exam.title,
          totalMarks: attempt.exam.totalMarks,
          studentId: attempt.student.id,
          studentName: attempt.student.name,
          submittedAt: targetSubmittedAt,
          gradedAt: now,
          trigger,
        });
      }
    }

    const [finalAttempt, questions, answers] = await Promise.all([
      tx.examAttempt.findUnique({
        where: { id: attempt.id },
        select: {
          status: true,
          score: true,
          submittedAt: true,
          gradedAt: true,
        },
      }),
      tx.mcqQuestion.findMany({
        where: { examId: attempt.exam.id },
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          sortOrder: true,
          questionText: true,
          options: true,
          correctOptionIndex: true,
          marks: true,
          explanation: true,
        },
      }),
      tx.mcqAnswer.findMany({
        where: { attemptId: attempt.id },
        select: {
          questionId: true,
          selectedOptionIndex: true,
          isCorrect: true,
        },
      }),
    ]);

    const answerByQuestionId = new Map(
      answers.map((a) => [a.questionId, a]),
    );

    let correctCount = 0;
    let wrongCount = 0;
    let unansweredCount = 0;

    const reviewQuestions: McqQuestionReviewItem[] = questions.map((q) => {
      const answer = answerByQuestionId.get(q.id);
      if (!answer) {
        unansweredCount += 1;
        return {
          id: q.id,
          sortOrder: q.sortOrder,
          questionText: q.questionText,
          options: q.options,
          correctOptionIndex: q.correctOptionIndex,
          marks: q.marks,
          explanation: q.explanation,
          selectedOptionIndex: null,
          isCorrect: false,
        };
      }

      if (answer.isCorrect) {
        correctCount += 1;
      } else {
        wrongCount += 1;
      }

      return {
        id: q.id,
        sortOrder: q.sortOrder,
        questionText: q.questionText,
        options: q.options,
        correctOptionIndex: q.correctOptionIndex,
        marks: q.marks,
        explanation: q.explanation,
        selectedOptionIndex: answer.selectedOptionIndex,
        isCorrect: answer.isCorrect,
      };
    });

    const finalScore = finalAttempt?.score ?? 0;
    const totalMarks = attempt.exam.totalMarks;
    const percentage =
      totalMarks > 0 ? Math.round((finalScore / totalMarks) * 1000) / 10 : 0;

    return {
      ok: true,
      data: {
        attemptId: attempt.id,
        examId: attempt.exam.id,
        examTitle: attempt.exam.title,
        examTopic: attempt.exam.topic,
        status: finalAttempt?.status ?? attempt.status,
        score: finalScore,
        totalMarks,
        percentage,
        correctCount,
        wrongCount,
        unansweredCount,
        totalQuestions: questions.length,
        startedAt: attempt.startedAt,
        endsAt: attempt.endsAt,
        submittedAt: finalAttempt?.submittedAt ?? attempt.submittedAt,
        gradedAt: finalAttempt?.gradedAt ?? attempt.gradedAt,
        questions: reviewQuestions,
      },
    };
  });
}

/**
 * Sweeps expired `IN_PROGRESS` attempts (past `endsAt + WRITTEN_UPLOAD_GRACE_MS`).
 * Can be called globally by `/api/cron/expire-attempts` or scoped by `teacherId`,
 * `studentId`, or `examId` for lazy sweeps in DAL loaders.
 */
export async function sweepExpiredAttempts(
  options?: SweepExpiredAttemptsOptions,
): Promise<SweepExpiredAttemptsResult> {
  const now = new Date();
  const cutoff = new Date(now.getTime() - WRITTEN_UPLOAD_GRACE_MS);
  const limit = Math.min(Math.max(options?.limit ?? 100, 1), 200);

  const expiredAttempts = await prisma.examAttempt.findMany({
    where: {
      status: "IN_PROGRESS",
      endsAt: { lt: cutoff },
      ...(options?.teacherId ? { teacherId: options.teacherId } : {}),
      ...(options?.studentId ? { studentId: options.studentId } : {}),
      ...(options?.examId ? { examId: options.examId } : {}),
    },
    select: { id: true },
    orderBy: { endsAt: "asc" },
    take: limit,
  });

  if (expiredAttempts.length === 0) {
    return {
      checkedCount: 0,
      finalizedCount: 0,
      missedCount: 0,
      autoSubmittedCount: 0,
    };
  }

  let finalizedCount = 0;
  let missedCount = 0;
  let autoSubmittedCount = 0;

  const CHUNK_SIZE = 5;
  for (let i = 0; i < expiredAttempts.length; i += CHUNK_SIZE) {
    const chunk = expiredAttempts.slice(i, i + CHUNK_SIZE);
    const results = await Promise.all(
      chunk.map((item) => finalizeExpiredAttempt(item.id, { now })),
    );

    for (const res of results) {
      if (!res.finalized) continue;
      finalizedCount += 1;
      if (res.status === "MISSED") {
        missedCount += 1;
      } else if (res.status === "AUTO_SUBMITTED") {
        autoSubmittedCount += 1;
      }
    }
  }

  return {
    checkedCount: expiredAttempts.length,
    finalizedCount,
    missedCount,
    autoSubmittedCount,
  };
}
