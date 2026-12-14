"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { actionErr, actionOk, type ActionResult } from "@/lib/action-result";
import { prisma } from "@/lib/prisma";
import {
  ForbiddenError,
  requireStudent,
  requireTeacher,
  UnauthorizedError,
} from "@/server/dal/auth-guards";
import {
  finalizeMcqAttemptInDal,
  type McqGradedResult,
} from "@/server/dal/exam-finalizer";
import { assertTeacherHasApprovedStudents } from "@/server/dal/exams";
import { assertTeacherOwnsSubjects } from "@/server/dal/subjects";
import {
  finalizeMcqAttemptSchema,
  formatZodPath,
  type LockMcqAnswerInput,
  lockMcqAnswerSchema,
  MCQ_ANSWER_GRACE_MS,
  mcqExamIngestionSchema,
  parseMcqJsonString,
} from "@/server/validators/mcq-json";

function handleAuthError(error: unknown): ActionResult<never> {
  if (error instanceof UnauthorizedError) {
    return actionErr("UNAUTHORIZED", error.message);
  }
  if (error instanceof ForbiddenError) {
    return actionErr("FORBIDDEN", error.message);
  }
  throw error;
}

export type IngestMcqExamInput =
  | string
  | {
      rawJson: string;
      subjectId?: string;
      title?: string;
      topic?: string;
      durationMinutes?: number;
      studentIds?: string[];
    };

export interface IngestMcqExamResult {
  examId: string;
  title: string;
  topic: string;
  totalMarks: number;
  questionCount: number;
  assignedCount: number;
}

/**
 * Teacher action: parses and validates an MCQ JSON payload (<= 512KB, <= 200 questions),
 * verifies subject and student ownership, and atomically creates `Exam` (`PUBLISHED`),
 * `McqQuestion[]`, and `ExamAssignment[]`.
 */
export async function ingestMcqExamFromJson(
  input: IngestMcqExamInput,
): Promise<ActionResult<IngestMcqExamResult>> {
  let teacherId: string;
  try {
    ({ teacherId } = await requireTeacher());
  } catch (error) {
    return handleAuthError(error);
  }

  const rawJson = typeof input === "string" ? input : input?.rawJson;
  if (typeof rawJson !== "string" || rawJson.trim().length === 0) {
    return actionErr("VALIDATION_ERROR", "JSON payload is required.", {
      rawJson: ["JSON payload is required."],
    });
  }

  const parsedJson = parseMcqJsonString(rawJson);
  if (!parsedJson.ok) {
    return actionErr(parsedJson.code, parsedJson.message, {
      rawJson: [parsedJson.message],
    });
  }

  let candidatePayload: unknown = parsedJson.data;
  if (typeof input === "object" && input !== null) {
    if (Array.isArray(parsedJson.data)) {
      candidatePayload = {
        subjectId: input.subjectId,
        title: input.title,
        topic: input.topic,
        durationMinutes: input.durationMinutes,
        studentIds: input.studentIds,
        questions: parsedJson.data,
      };
    } else if (
      typeof parsedJson.data === "object" &&
      parsedJson.data !== null
    ) {
      const jsonRecord = parsedJson.data as Record<string, unknown>;
      candidatePayload = {
        ...jsonRecord,
        ...(input.subjectId !== undefined ? { subjectId: input.subjectId } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.topic !== undefined ? { topic: input.topic } : {}),
        ...(input.durationMinutes !== undefined
          ? { durationMinutes: input.durationMinutes }
          : {}),
        ...(input.studentIds !== undefined
          ? { studentIds: input.studentIds }
          : {}),
      };
    }
  }

  const validated = mcqExamIngestionSchema.safeParse(candidatePayload);
  if (!validated.success) {
    const fieldErrors: Record<string, string[]> = {};
    let firstMessage = "Invalid MCQ exam JSON payload.";

    for (const issue of validated.error.issues) {
      const pathKey = formatZodPath(issue.path);
      const formatted = `${pathKey}: ${issue.message}`;
      if (firstMessage === "Invalid MCQ exam JSON payload.") {
        firstMessage = formatted;
      }
      const existing = fieldErrors[pathKey] ?? [];
      existing.push(issue.message);
      fieldErrors[pathKey] = existing;
    }

    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  const data = validated.data;
  const uniqueStudentIds = Array.from(new Set(data.studentIds));

  try {
    await assertTeacherOwnsSubjects(teacherId, [data.subjectId]);
    await assertTeacherHasApprovedStudents(teacherId, uniqueStudentIds);
  } catch (error) {
    return handleAuthError(error);
  }

  const rawTotalMarks = data.questions.reduce((sum, q) => sum + q.marks, 0);
  const totalMarks = Math.round(rawTotalMarks * 100) / 100;

  const created = await prisma.$transaction(async (tx) => {
    const exam = await tx.exam.create({
      data: {
        teacherId,
        subjectId: data.subjectId,
        title: data.title,
        topic: data.topic,
        type: "MCQ",
        durationMinutes: data.durationMinutes,
        totalMarks,
        status: "PUBLISHED",
      },
      select: {
        id: true,
        title: true,
        topic: true,
        totalMarks: true,
      },
    });

    await tx.mcqQuestion.createMany({
      data: data.questions.map((q, index) => ({
        examId: exam.id,
        questionText: q.question,
        options: [...q.options],
        correctOptionIndex: q.correctAnswerIndex,
        marks: q.marks,
        explanation: q.explanation ?? null,
        sortOrder: index,
      })),
    });

    await tx.examAssignment.createMany({
      data: uniqueStudentIds.map((studentId) => ({
        examId: exam.id,
        studentId,
      })),
    });

    return exam;
  });

  revalidatePath("/teacher/exams");
  revalidatePath("/student/exams");

  return actionOk({
    examId: created.id,
    title: created.title,
    topic: created.topic ?? data.topic,
    totalMarks: created.totalMarks,
    questionCount: data.questions.length,
    assignedCount: uniqueStudentIds.length,
  });
}

export interface LockMcqAnswerResult {
  questionId: string;
  selectedOptionIndex: number;
  locked: true;
}

/**
 * Student action: atomically locks a single-select MCQ answer.
 * Enforces ownership, `IN_PROGRESS`, and `Date.now() <= endsAt + 3_000`.
 * Catches Prisma `P2002` and returns `{ ok: false, code: "ALREADY_LOCKED" }`.
 * NEVER returns `isCorrect`.
 */
export async function lockMcqAnswer(
  input: LockMcqAnswerInput,
): Promise<ActionResult<LockMcqAnswerResult>> {
  let studentId: string;
  try {
    ({ studentId } = await requireStudent());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = lockMcqAnswerSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Invalid MCQ answer selection.",
      parsed.error.flatten().fieldErrors,
    );
  }

  const attempt = await prisma.examAttempt.findFirst({
    where: {
      id: parsed.data.attemptId,
      studentId,
    },
    select: {
      id: true,
      examId: true,
      status: true,
      endsAt: true,
      exam: {
        select: {
          type: true,
          status: true,
        },
      },
    },
  });

  if (!attempt || attempt.exam.type !== "MCQ") {
    return actionErr("NOT_FOUND", "MCQ exam attempt not found.");
  }

  if (attempt.exam.status !== "PUBLISHED" || attempt.status !== "IN_PROGRESS") {
    return actionErr(
      "ATTEMPT_LOCKED",
      "This exam attempt is already closed.",
    );
  }

  if (Date.now() > attempt.endsAt.getTime() + MCQ_ANSWER_GRACE_MS) {
    return actionErr(
      "EXAM_EXPIRED",
      "Exam time has expired. Answers can no longer be locked.",
    );
  }

  const question = await prisma.mcqQuestion.findFirst({
    where: {
      id: parsed.data.questionId,
      examId: attempt.examId,
    },
    select: {
      id: true,
      correctOptionIndex: true,
    },
  });

  if (!question) {
    return actionErr("NOT_FOUND", "Question not found for this exam.");
  }

  const isCorrect =
    parsed.data.selectedOptionIndex === question.correctOptionIndex;

  try {
    await prisma.mcqAnswer.create({
      data: {
        attemptId: attempt.id,
        questionId: question.id,
        selectedOptionIndex: parsed.data.selectedOptionIndex,
        isCorrect,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return actionErr(
        "ALREADY_LOCKED",
        "Answer is already locked and cannot be changed.",
      );
    }
    throw error;
  }

  return actionOk({
    questionId: question.id,
    selectedOptionIndex: parsed.data.selectedOptionIndex,
    locked: true,
  });
}

/**
 * Student action: manually submits or timer-expires an active MCQ attempt,
 * atomically grading all persisted `McqAnswer` rows and notifying the teacher.
 */
export async function finalizeMcqAttempt(
  attemptId: string,
  trigger: "MANUAL" | "EXPIRED",
): Promise<ActionResult<McqGradedResult>> {
  let studentId: string;
  try {
    ({ studentId } = await requireStudent());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = finalizeMcqAttemptSchema.safeParse({ attemptId, trigger });
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Invalid MCQ finalization request.",
      parsed.error.flatten().fieldErrors,
    );
  }

  const result = await finalizeMcqAttemptInDal(
    parsed.data.attemptId,
    parsed.data.trigger,
    { studentId },
  );

  if (!result.ok) {
    return actionErr(result.code, result.message);
  }

  revalidatePath("/student/exams");
  revalidatePath(`/student/exams/${result.data.examId}`);
  revalidatePath(`/student/exams/${result.data.examId}/room`);
  revalidatePath(`/student/exams/${result.data.examId}/result`);
  revalidatePath("/teacher/exams");
  revalidatePath(`/teacher/exams/${result.data.examId}`);

  return actionOk(result.data);
}
