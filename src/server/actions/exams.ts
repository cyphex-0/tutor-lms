"use server";

import { randomUUID } from "node:crypto";
import type { AttemptStatus, ExamStatus, ExamType } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { actionErr, actionOk, type ActionResult } from "@/lib/action-result";
import { consumeRateLimit } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";
import {
  createPresignedPutObjectUrl,
  deleteR2Object,
  getR2PublicUrl,
  headR2Object,
  PROOF_UPLOAD_EXPIRES_SECONDS,
} from "@/lib/r2";
import {
  ForbiddenError,
  requireStudent,
  requireTeacher,
  UnauthorizedError,
} from "@/server/dal/auth-guards";
import {
  assertTeacherHasApprovedStudents,
  startExamAttemptForStudent,
} from "@/server/dal/exams";
import { assertTeacherOwnsSubjects } from "@/server/dal/subjects";
import {
  ALLOWED_QUESTION_PAPER_MIME_TYPES,
  type AllowedQuestionPaperMimeType,
  type AssignExamStudentsInput,
  assignExamStudentsSchema,
  type CreateQuestionPaperUploadUrlInput,
  createQuestionPaperUploadUrlSchema,
  type CreateWrittenExamInput,
  createWrittenExamSchema,
  examIdSchema,
  MAX_QUESTION_PAPER_SIZE_BYTES,
  type UpdateWrittenExamInput,
  updateWrittenExamSchema,
} from "@/server/validators/exams";

function handleAuthError(error: unknown): ActionResult<never> {
  if (error instanceof UnauthorizedError) {
    return actionErr("UNAUTHORIZED", error.message);
  }
  if (error instanceof ForbiddenError) {
    return actionErr("FORBIDDEN", error.message);
  }
  throw error;
}

function getQuestionPaperExtension(mimeType: AllowedQuestionPaperMimeType): string {
  switch (mimeType) {
    case "application/pdf":
      return "pdf";
    case "image/webp":
      return "webp";
    case "image/png":
      return "png";
    case "image/jpeg":
      return "jpg";
  }
}

function buildQuestionPaperPrefix(teacherId: string): string {
  return `tenants/${teacherId}/exams/question-papers/`;
}

async function verifyUploadedQuestionPaper(
  teacherId: string,
  objectKey: string,
): Promise<{ ok: true; publicUrl: string } | { ok: false; message: string }> {
  const expectedPrefix = buildQuestionPaperPrefix(teacherId);
  if (!objectKey.startsWith(expectedPrefix) || objectKey.includes("..")) {
    return { ok: false, message: "Invalid question paper object key." };
  }

  const head = await headR2Object(objectKey);
  if (!head.exists) {
    return {
      ok: false,
      message: "Question paper file was not found in storage.",
    };
  }

  if (
    head.contentLength !== null &&
    (head.contentLength <= 0 || head.contentLength > MAX_QUESTION_PAPER_SIZE_BYTES)
  ) {
    return {
      ok: false,
      message: "Question paper file size is invalid or exceeds 10 MB.",
    };
  }

  if (
    head.contentType !== null &&
    !ALLOWED_QUESTION_PAPER_MIME_TYPES.includes(
      head.contentType as AllowedQuestionPaperMimeType,
    )
  ) {
    return {
      ok: false,
      message: "Question paper file type is not supported.",
    };
  }

  return { ok: true, publicUrl: getR2PublicUrl(objectKey) };
}

export interface QuestionPaperUploadUrlResult {
  uploadUrl: string;
  objectKey: string;
  publicUrl: string;
  expiresInSeconds: number;
}

export interface WrittenExamRecord {
  id: string;
  teacherId: string;
  subjectId: string;
  title: string;
  topic: string | null;
  instructions: string | null;
  type: ExamType;
  durationMinutes: number;
  totalMarks: number;
  questionPaperUrl: string | null;
  questionPaperKey: string | null;
  status: ExamStatus;
  availableFrom: Date | null;
  availableUntil: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Teacher action: generates a 120s presigned R2 PUT URL for an optional
 * Written CQ question paper (image or PDF, max 10 MB).
 */
export async function createQuestionPaperUploadUrl(
  input: CreateQuestionPaperUploadUrlInput,
): Promise<ActionResult<QuestionPaperUploadUrlResult>> {
  let teacherId: string;
  try {
    ({ teacherId } = await requireTeacher());
  } catch (error) {
    return handleAuthError(error);
  }

  const rateCheck = await consumeRateLimit(
    `upload-url:${teacherId}`,
    30,
    10 * 60 * 1000,
  );
  if (!rateCheck.allowed) {
    return actionErr(
      "RATE_LIMITED",
      "Too many upload requests. Please wait a few minutes and try again.",
    );
  }

  const parsed = createQuestionPaperUploadUrlSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Invalid question paper upload request.",
      parsed.error.flatten().fieldErrors,
    );
  }

  const ext = getQuestionPaperExtension(parsed.data.mimeType);
  const objectKey = `${buildQuestionPaperPrefix(teacherId)}${randomUUID()}.${ext}`;

  const uploadUrl = await createPresignedPutObjectUrl({
    objectKey,
    contentType: parsed.data.mimeType,
    contentLength: parsed.data.sizeBytes,
    expiresInSeconds: PROOF_UPLOAD_EXPIRES_SECONDS,
  });

  return actionOk({
    uploadUrl,
    objectKey,
    publicUrl: getR2PublicUrl(objectKey),
    expiresInSeconds: PROOF_UPLOAD_EXPIRES_SECONDS,
  });
}

/**
 * Teacher action: creates a Written (CQ) exam with optional R2 question paper
 * and optional initial student assignments.
 */
export async function createWrittenExam(
  input: CreateWrittenExamInput,
): Promise<ActionResult<WrittenExamRecord>> {
  let teacherId: string;
  try {
    ({ teacherId } = await requireTeacher());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = createWrittenExamSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Please check the exam details.",
      parsed.error.flatten().fieldErrors,
    );
  }

  const data = parsed.data;
  if (
    data.availableFrom &&
    data.availableUntil &&
    data.availableUntil <= data.availableFrom
  ) {
    return actionErr(
      "VALIDATION_ERROR",
      "Availability end time must be after start time.",
    );
  }

  try {
    let questionPaperUrl: string | null = null;
    const questionPaperKey: string | null = data.questionPaperKey ?? null;

    if (questionPaperKey) {
      const verified = await verifyUploadedQuestionPaper(
        teacherId,
        questionPaperKey,
      );
      if (!verified.ok) {
        return actionErr("UPLOAD_ERROR", verified.message);
      }
      questionPaperUrl = verified.publicUrl;
    }

    const created = await prisma.$transaction(async (tx) => {
      await assertTeacherOwnsSubjects(teacherId, [data.subjectId], tx);

      const uniqueStudentIds = data.studentIds
        ? await assertTeacherHasApprovedStudents(teacherId, data.studentIds, tx)
        : [];

      const exam = await tx.exam.create({
        data: {
          teacherId,
          subjectId: data.subjectId,
          title: data.title,
          topic: data.topic ?? null,
          instructions: data.instructions ?? null,
          type: "WRITTEN_CQ",
          durationMinutes: data.durationMinutes,
          totalMarks: data.totalMarks,
          questionPaperUrl,
          questionPaperKey,
          status: data.status,
          availableFrom: data.availableFrom ?? null,
          availableUntil: data.availableUntil ?? null,
        },
      });

      if (uniqueStudentIds.length > 0) {
        await tx.examAssignment.createMany({
          data: uniqueStudentIds.map((studentId) => ({
            examId: exam.id,
            studentId,
          })),
          skipDuplicates: true,
        });
      }

      return exam;
    });

    revalidatePath("/teacher/exams");
    revalidatePath("/student/exams");

    return actionOk(created);
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return actionErr("FORBIDDEN", error.message);
    }
    throw error;
  }
}

/**
 * Teacher action: updates an existing Written (CQ) exam owned by the teacher.
 */
export async function updateWrittenExam(
  input: UpdateWrittenExamInput,
): Promise<ActionResult<WrittenExamRecord>> {
  let teacherId: string;
  try {
    ({ teacherId } = await requireTeacher());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = updateWrittenExamSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Please check the exam details.",
      parsed.error.flatten().fieldErrors,
    );
  }

  const data = parsed.data;
  if (
    data.availableFrom &&
    data.availableUntil &&
    data.availableUntil <= data.availableFrom
  ) {
    return actionErr(
      "VALIDATION_ERROR",
      "Availability end time must be after start time.",
    );
  }

  try {
    const existing = await prisma.exam.findFirst({
      where: {
        id: data.examId,
        teacherId,
      },
      select: {
        id: true,
        type: true,
        questionPaperKey: true,
        questionPaperUrl: true,
      },
    });

    if (!existing) {
      return actionErr("NOT_FOUND", "Exam not found.");
    }

    if (existing.type !== "WRITTEN_CQ") {
      return actionErr("FORBIDDEN", "Only Written CQ exams can be updated here.");
    }

    let nextPaperKey = existing.questionPaperKey;
    let nextPaperUrl = existing.questionPaperUrl;
    let keyToDelete: string | null = null;

    if (data.removeQuestionPaper) {
      keyToDelete = existing.questionPaperKey;
      nextPaperKey = null;
      nextPaperUrl = null;
    } else if (
      data.questionPaperKey &&
      data.questionPaperKey !== existing.questionPaperKey
    ) {
      const verified = await verifyUploadedQuestionPaper(
        teacherId,
        data.questionPaperKey,
      );
      if (!verified.ok) {
        return actionErr("UPLOAD_ERROR", verified.message);
      }
      keyToDelete = existing.questionPaperKey;
      nextPaperKey = data.questionPaperKey;
      nextPaperUrl = verified.publicUrl;
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (data.subjectId) {
        await assertTeacherOwnsSubjects(teacherId, [data.subjectId], tx);
      }

      const exam = await tx.exam.update({
        where: { id: existing.id },
        data: {
          ...(data.subjectId !== undefined ? { subjectId: data.subjectId } : {}),
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.topic !== undefined ? { topic: data.topic } : {}),
          ...(data.instructions !== undefined
            ? { instructions: data.instructions }
            : {}),
          ...(data.durationMinutes !== undefined
            ? { durationMinutes: data.durationMinutes }
            : {}),
          ...(data.totalMarks !== undefined
            ? { totalMarks: data.totalMarks }
            : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(data.availableFrom !== undefined
            ? { availableFrom: data.availableFrom }
            : {}),
          ...(data.availableUntil !== undefined
            ? { availableUntil: data.availableUntil }
            : {}),
          questionPaperKey: nextPaperKey,
          questionPaperUrl: nextPaperUrl,
        },
      });

      if (data.studentIds !== undefined) {
        const uniqueStudentIds = await assertTeacherHasApprovedStudents(
          teacherId,
          data.studentIds,
          tx,
        );

        await tx.examAssignment.deleteMany({
          where: {
            examId: existing.id,
            studentId: { notIn: uniqueStudentIds },
            exam: {
              attempts: {
                none: {
                  studentId: { notIn: uniqueStudentIds },
                },
              },
            },
          },
        });

        if (uniqueStudentIds.length > 0) {
          await tx.examAssignment.createMany({
            data: uniqueStudentIds.map((studentId) => ({
              examId: existing.id,
              studentId,
            })),
            skipDuplicates: true,
          });
        }
      }

      return exam;
    });

    if (keyToDelete) {
      deleteR2Object(keyToDelete).catch(() => {});
    }

    revalidatePath("/teacher/exams");
    revalidatePath(`/teacher/exams/${existing.id}`);
    revalidatePath("/student/exams");

    return actionOk(updated);
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return actionErr("FORBIDDEN", error.message);
    }
    throw error;
  }
}

/**
 * Teacher action: assigns approved students to an exam.
 */
export async function assignExamStudents(
  input: AssignExamStudentsInput,
): Promise<ActionResult<{ examId: string; assignedCount: number }>> {
  let teacherId: string;
  try {
    ({ teacherId } = await requireTeacher());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = assignExamStudentsSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Invalid student assignment request.",
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    const exam = await prisma.exam.findFirst({
      where: {
        id: parsed.data.examId,
        teacherId,
      },
      select: { id: true },
    });

    if (!exam) {
      return actionErr("NOT_FOUND", "Exam not found.");
    }

    const uniqueStudentIds = await assertTeacherHasApprovedStudents(
      teacherId,
      parsed.data.studentIds,
    );

    if (uniqueStudentIds.length > 0) {
      await prisma.examAssignment.createMany({
        data: uniqueStudentIds.map((studentId) => ({
          examId: exam.id,
          studentId,
          dueAt: parsed.data.dueAt ?? null,
        })),
        skipDuplicates: true,
      });
    }

    revalidatePath(`/teacher/exams/${exam.id}`);
    revalidatePath("/student/exams");

    return actionOk({
      examId: exam.id,
      assignedCount: uniqueStudentIds.length,
    });
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return actionErr("FORBIDDEN", error.message);
    }
    throw error;
  }
}

/**
 * Teacher action: deletes a teacher-owned exam and cleans up its question paper in R2.
 */
export async function deleteWrittenExam(
  examId: string,
): Promise<ActionResult<{ examId: string }>> {
  let teacherId: string;
  try {
    ({ teacherId } = await requireTeacher());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = examIdSchema.safeParse({ examId });
  if (!parsed.success) {
    return actionErr("VALIDATION_ERROR", "Invalid exam ID.");
  }

  const existing = await prisma.exam.findFirst({
    where: {
      id: parsed.data.examId,
      teacherId,
    },
    select: {
      id: true,
      questionPaperKey: true,
    },
  });

  if (!existing) {
    return actionErr("NOT_FOUND", "Exam not found.");
  }

  await prisma.exam.delete({
    where: { id: existing.id },
  });

  if (existing.questionPaperKey) {
    deleteR2Object(existing.questionPaperKey).catch(() => {});
  }

  revalidatePath("/teacher/exams");
  revalidatePath("/student/exams");

  return actionOk({ examId: existing.id });
}

export interface StartExamAttemptResult {
  attemptId: string;
  examId: string;
  startedAt: Date;
  endsAt: Date;
  status: AttemptStatus;
  isNew: boolean;
}

/**
 * Student action: starts an exam attempt or returns the existing attempt unchanged.
 * Persists authoritative `startedAt` and `endsAt = startedAt + durationMinutes * 60_000`.
 */
export async function startExamAttempt(
  examId: string,
): Promise<ActionResult<StartExamAttemptResult>> {
  let studentId: string;
  try {
    ({ studentId } = await requireStudent());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = examIdSchema.safeParse({ examId });
  if (!parsed.success) {
    return actionErr("VALIDATION_ERROR", "Invalid exam ID.");
  }

  const result = await startExamAttemptForStudent(studentId, parsed.data.examId);
  if (!result.ok) {
    return actionErr(result.code, result.message);
  }

  revalidatePath("/student/exams");
  revalidatePath(`/student/exams/${parsed.data.examId}`);

  return actionOk({
    attemptId: result.attempt.id,
    examId: result.attempt.examId,
    startedAt: result.attempt.startedAt,
    endsAt: result.attempt.endsAt,
    status: result.attempt.status,
    isNew: result.isNew,
  });
}
