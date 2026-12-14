"use server";

import { randomUUID } from "node:crypto";
import { type AttemptStatus, Prisma } from "@prisma/client";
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
  ALLOWED_WRITTEN_ANSWER_MIME_TYPES,
  type AllowedWrittenAnswerMimeType,
  type AttachWrittenAnswerImageInput,
  attachWrittenAnswerImageSchema,
  type CreateWrittenAnswerUploadUrlInput,
  createWrittenAnswerUploadUrlSchema,
  type DeleteWrittenAnswerImageInput,
  deleteWrittenAnswerImageSchema,
  type GradeWrittenAttemptInput,
  gradeWrittenAttemptSchema,
  MAX_WRITTEN_ANSWER_SIZE_BYTES,
  MAX_WRITTEN_PAGES_PER_ATTEMPT,
  type ReorderWrittenAnswerImagesInput,
  reorderWrittenAnswerImagesSchema,
  type SubmitWrittenExamInput,
  submitWrittenExamSchema,
  WRITTEN_UPLOAD_GRACE_MS,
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

function getWrittenImageExtension(mimeType: AllowedWrittenAnswerMimeType): string {
  switch (mimeType) {
    case "image/webp":
      return "webp";
    case "image/png":
      return "png";
    case "image/jpeg":
      return "jpg";
  }
}

function buildWrittenAnswerPrefix(
  teacherId: string,
  studentId: string,
  attemptId: string,
): string {
  return `tenants/${teacherId}/students/${studentId}/exams/${attemptId}/`;
}

export interface WrittenAnswerUploadUrlResult {
  uploadUrl: string;
  objectKey: string;
  publicUrl: string;
  expiresInSeconds: number;
}

export interface WrittenSubmissionImageRecord {
  id: string;
  attemptId: string;
  objectKey: string;
  url: string;
  pageNumber: number;
  uploadedAt: Date;
}

/**
 * Student action: generates a 120s presigned R2 PUT URL for a Written CQ answer sheet image.
 * Rejects strictly if `attempt.status !== "IN_PROGRESS"` or `Date.now() > attempt.endsAt.getTime()`.
 */
export async function createWrittenAnswerUploadUrl(
  input: CreateWrittenAnswerUploadUrlInput,
): Promise<ActionResult<WrittenAnswerUploadUrlResult>> {
  let studentId: string;
  try {
    ({ studentId } = await requireStudent());
  } catch (error) {
    return handleAuthError(error);
  }

  const rateCheck = await consumeRateLimit(
    `upload-url:${studentId}`,
    30,
    10 * 60 * 1000,
  );
  if (!rateCheck.allowed) {
    return actionErr(
      "RATE_LIMITED",
      "Too many upload requests. Please wait a few minutes and try again.",
    );
  }

  const parsed = createWrittenAnswerUploadUrlSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Invalid answer sheet upload request.",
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
      teacherId: true,
      status: true,
      endsAt: true,
      exam: {
        select: {
          type: true,
          status: true,
        },
      },
      _count: {
        select: {
          writtenImages: true,
        },
      },
    },
  });

  if (!attempt || attempt.exam.type !== "WRITTEN_CQ") {
    return actionErr("NOT_FOUND", "Exam attempt not found.");
  }

  if (attempt.exam.status !== "PUBLISHED" || attempt.status !== "IN_PROGRESS") {
    return actionErr(
      "ATTEMPT_LOCKED",
      "This exam attempt is already closed for uploads.",
    );
  }

  if (Date.now() > attempt.endsAt.getTime()) {
    return actionErr(
      "EXAM_EXPIRED",
      "Exam time has expired. New uploads are locked.",
    );
  }

  if (attempt._count.writtenImages >= MAX_WRITTEN_PAGES_PER_ATTEMPT) {
    return actionErr(
      "LIMIT_EXCEEDED",
      `You can upload up to ${MAX_WRITTEN_PAGES_PER_ATTEMPT} answer sheet pages per exam.`,
    );
  }

  const ext = getWrittenImageExtension(parsed.data.mimeType);
  const objectKey = `${buildWrittenAnswerPrefix(
    attempt.teacherId,
    studentId,
    attempt.id,
  )}${randomUUID()}.${ext}`;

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
 * Student action: confirms an uploaded Written CQ answer sheet image in R2 (`HeadObject`)
 * and attaches it to the attempt. Allows `WRITTEN_UPLOAD_GRACE_MS` (15s) strictly to
 * confirm in-flight mobile uploads.
 */
export async function attachWrittenAnswerImage(
  input: AttachWrittenAnswerImageInput,
): Promise<ActionResult<WrittenSubmissionImageRecord>> {
  let studentId: string;
  try {
    ({ studentId } = await requireStudent());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = attachWrittenAnswerImageSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Invalid answer sheet confirmation request.",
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
      teacherId: true,
      status: true,
      endsAt: true,
      exam: {
        select: {
          type: true,
        },
      },
    },
  });

  if (!attempt || attempt.exam.type !== "WRITTEN_CQ") {
    return actionErr("NOT_FOUND", "Exam attempt not found.");
  }

  if (attempt.status !== "IN_PROGRESS") {
    return actionErr(
      "ATTEMPT_LOCKED",
      "This exam attempt is no longer accepting answer pages.",
    );
  }

  if (Date.now() > attempt.endsAt.getTime() + WRITTEN_UPLOAD_GRACE_MS) {
    return actionErr(
      "EXAM_EXPIRED",
      "Exam time and upload grace window have expired.",
    );
  }

  const expectedPrefix = buildWrittenAnswerPrefix(
    attempt.teacherId,
    studentId,
    attempt.id,
  );
  if (
    !parsed.data.objectKey.startsWith(expectedPrefix) ||
    parsed.data.objectKey.includes("..")
  ) {
    return actionErr("FORBIDDEN", "Invalid answer sheet object key.");
  }

  const head = await headR2Object(parsed.data.objectKey);
  if (!head.exists) {
    return actionErr(
      "UPLOAD_NOT_FOUND",
      "Uploaded answer sheet image was not found in storage.",
    );
  }

  if (
    head.contentLength !== null &&
    (head.contentLength <= 0 || head.contentLength > MAX_WRITTEN_ANSWER_SIZE_BYTES)
  ) {
    return actionErr(
      "VALIDATION_ERROR",
      "Uploaded image size is invalid or exceeds 2 MB.",
    );
  }

  if (
    head.contentType !== null &&
    !ALLOWED_WRITTEN_ANSWER_MIME_TYPES.includes(
      head.contentType as AllowedWrittenAnswerMimeType,
    )
  ) {
    return actionErr("VALIDATION_ERROR", "Uploaded file is not a supported image.");
  }

  try {
    const created = await prisma.$transaction(async (tx) => {
      const existingImages = await tx.writtenSubmissionImage.findMany({
        where: { attemptId: attempt.id },
        orderBy: { pageNumber: "desc" },
        select: { pageNumber: true },
      });

      if (existingImages.length >= MAX_WRITTEN_PAGES_PER_ATTEMPT) {
        throw new Error("LIMIT_EXCEEDED");
      }

      const nextPageNumber =
        parsed.data.pageNumber ?? ((existingImages[0]?.pageNumber ?? 0) + 1);

      return tx.writtenSubmissionImage.create({
        data: {
          attemptId: attempt.id,
          objectKey: parsed.data.objectKey,
          url: getR2PublicUrl(parsed.data.objectKey),
          pageNumber: nextPageNumber,
        },
        select: {
          id: true,
          attemptId: true,
          objectKey: true,
          url: true,
          pageNumber: true,
          uploadedAt: true,
        },
      });
    });

    revalidatePath(`/student/exams/${attempt.examId}/room`);

    return actionOk(created);
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "LIMIT_EXCEEDED") {
      return actionErr(
        "LIMIT_EXCEEDED",
        `You can upload up to ${MAX_WRITTEN_PAGES_PER_ATTEMPT} answer sheet pages per exam.`,
      );
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return actionErr("DUPLICATE", "This answer sheet image is already attached.");
    }
    throw error;
  }
}

/**
 * Student action: removes an uploaded answer sheet page before submission.
 * Rejects strictly if `attempt.status !== "IN_PROGRESS"` or `Date.now() > attempt.endsAt.getTime()`.
 */
export async function deleteWrittenAnswerImage(
  input: DeleteWrittenAnswerImageInput,
): Promise<ActionResult<{ imageId: string }>> {
  let studentId: string;
  try {
    ({ studentId } = await requireStudent());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = deleteWrittenAnswerImageSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr("VALIDATION_ERROR", "Invalid delete image request.");
  }

  const image = await prisma.writtenSubmissionImage.findFirst({
    where: {
      id: parsed.data.imageId,
      attemptId: parsed.data.attemptId,
      attempt: {
        studentId,
      },
    },
    select: {
      id: true,
      objectKey: true,
      attempt: {
        select: {
          examId: true,
          status: true,
          endsAt: true,
        },
      },
    },
  });

  if (!image) {
    return actionErr("NOT_FOUND", "Answer sheet image not found.");
  }

  if (image.attempt.status !== "IN_PROGRESS") {
    return actionErr(
      "ATTEMPT_LOCKED",
      "Cannot remove images after the exam is locked or submitted.",
    );
  }

  if (Date.now() > image.attempt.endsAt.getTime()) {
    return actionErr("EXAM_EXPIRED", "Exam time has expired.");
  }

  await prisma.writtenSubmissionImage.delete({
    where: { id: image.id },
  });

  deleteR2Object(image.objectKey).catch(() => {});

  revalidatePath(`/student/exams/${image.attempt.examId}/room`);

  return actionOk({ imageId: image.id });
}

/**
 * Student action: persists reordered `pageNumber`s (1..N) for answer sheet pages
 * before submission. Rejects if `attempt.status !== "IN_PROGRESS"` or expired.
 */
export async function reorderWrittenAnswerImages(
  input: ReorderWrittenAnswerImagesInput,
): Promise<ActionResult<{ orderedImageIds: string[] }>> {
  let studentId: string;
  try {
    ({ studentId } = await requireStudent());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = reorderWrittenAnswerImagesSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr("VALIDATION_ERROR", "Invalid page order request.");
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
      writtenImages: {
        select: { id: true },
      },
    },
  });

  if (!attempt) {
    return actionErr("NOT_FOUND", "Exam attempt not found.");
  }

  if (attempt.status !== "IN_PROGRESS") {
    return actionErr(
      "ATTEMPT_LOCKED",
      "Cannot reorder pages after the exam is locked or submitted.",
    );
  }

  if (Date.now() > attempt.endsAt.getTime()) {
    return actionErr("EXAM_EXPIRED", "Exam time has expired.");
  }

  const existingIds = new Set(attempt.writtenImages.map((img) => img.id));
  const uniqueOrdered = Array.from(new Set(parsed.data.orderedImageIds));

  if (
    uniqueOrdered.length !== existingIds.size ||
    uniqueOrdered.some((id) => !existingIds.has(id))
  ) {
    return actionErr(
      "VALIDATION_ERROR",
      "Page list is out of date. Refresh and try again.",
    );
  }

  await prisma.$transaction(
    uniqueOrdered.map((id, idx) =>
      prisma.writtenSubmissionImage.update({
        where: { id },
        data: { pageNumber: idx + 1 },
      }),
    ),
  );

  revalidatePath(`/student/exams/${attempt.examId}/room`);

  return actionOk({ orderedImageIds: uniqueOrdered });
}

export interface SubmitWrittenExamResult {
  attemptId: string;
  status: Extract<AttemptStatus, "SUBMITTED">;
  submittedAt: Date;
  pageCount: number;
}

/**
 * Student action: submits a Written CQ exam.
 * Requires >= 1 uploaded image, transitions status to `SUBMITTED`,
 * and creates an `EXAM_SUBMITTED` notification for the teacher.
 */
export async function submitWrittenExam(
  input: SubmitWrittenExamInput,
): Promise<ActionResult<SubmitWrittenExamResult>> {
  let studentId: string;
  try {
    ({ studentId } = await requireStudent());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = submitWrittenExamSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr("VALIDATION_ERROR", "Invalid exam submission request.");
  }

  const now = new Date();

  const txResult = await prisma.$transaction(async (tx) => {
    const attempt = await tx.examAttempt.findFirst({
      where: {
        id: parsed.data.attemptId,
        studentId,
      },
      select: {
        id: true,
        examId: true,
        teacherId: true,
        status: true,
        endsAt: true,
        exam: {
          select: {
            id: true,
            title: true,
            type: true,
          },
        },
        student: {
          select: {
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

    if (!attempt || attempt.exam.type !== "WRITTEN_CQ") {
      return { ok: false as const, code: "NOT_FOUND", message: "Exam attempt not found." };
    }

    if (attempt.status !== "IN_PROGRESS") {
      return {
        ok: false as const,
        code: "ATTEMPT_LOCKED",
        message: "This exam attempt has already been finalized.",
      };
    }

    if (now.getTime() > attempt.endsAt.getTime() + WRITTEN_UPLOAD_GRACE_MS) {
      return {
        ok: false as const,
        code: "EXAM_EXPIRED",
        message: "Exam time and upload grace window have expired.",
      };
    }

    if (attempt._count.writtenImages === 0) {
      return {
        ok: false as const,
        code: "VALIDATION_ERROR",
        message: "Upload at least one answer sheet photo before submitting.",
      };
    }

    const updated = await tx.examAttempt.updateMany({
      where: {
        id: attempt.id,
        studentId,
        status: "IN_PROGRESS",
      },
      data: {
        status: "SUBMITTED",
        submittedAt: now,
      },
    });

    if (updated.count === 0) {
      return {
        ok: false as const,
        code: "ATTEMPT_LOCKED",
        message: "This exam attempt has already been finalized.",
      };
    }

    await tx.notification.create({
      data: {
        userId: attempt.teacherId,
        type: "EXAM_SUBMITTED",
        title: "Written Exam Submitted",
        message: `${attempt.student.name} submitted "${attempt.exam.title}" (${attempt._count.writtenImages} page${attempt._count.writtenImages === 1 ? "" : "s"}).`,
        metadata: {
          examId: attempt.exam.id,
          attemptId: attempt.id,
          studentId,
          pageCount: attempt._count.writtenImages,
        },
      },
    });

    return {
      ok: true as const,
      examId: attempt.exam.id,
      data: {
        attemptId: attempt.id,
        status: "SUBMITTED" as const,
        submittedAt: now,
        pageCount: attempt._count.writtenImages,
      },
    };
  });

  if (!txResult.ok) {
    return actionErr(txResult.code, txResult.message);
  }

  revalidatePath("/student/exams");
  revalidatePath(`/student/exams/${txResult.examId}`);
  revalidatePath(`/student/exams/${txResult.examId}/room`);
  revalidatePath(`/teacher/exams/${txResult.examId}`);
  revalidatePath("/teacher/dashboard");

  return actionOk(txResult.data);
}

export interface GradeWrittenAttemptResult {
  attemptId: string;
  score: number;
  gradedAt: Date;
  teacherFeedback: string | null;
}

/**
 * Teacher action: grades a Written CQ attempt scoped by `teacherId`,
 * validating `0 <= score <= exam.totalMarks`.
 */
export async function gradeWrittenAttempt(
  input: GradeWrittenAttemptInput,
): Promise<ActionResult<GradeWrittenAttemptResult>> {
  let teacherId: string;
  try {
    ({ teacherId } = await requireTeacher());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = gradeWrittenAttemptSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Invalid grading input.",
      parsed.error.flatten().fieldErrors,
    );
  }

  const attempt = await prisma.examAttempt.findFirst({
    where: {
      id: parsed.data.attemptId,
      teacherId,
    },
    select: {
      id: true,
      examId: true,
      status: true,
      exam: {
        select: {
          type: true,
          totalMarks: true,
        },
      },
    },
  });

  if (!attempt || attempt.exam.type !== "WRITTEN_CQ") {
    return actionErr("NOT_FOUND", "Exam attempt not found.");
  }

  if (attempt.status === "IN_PROGRESS") {
    return actionErr(
      "ATTEMPT_IN_PROGRESS",
      "Cannot grade an attempt while the student is still in progress.",
    );
  }

  if (parsed.data.score > attempt.exam.totalMarks) {
    return actionErr(
      "VALIDATION_ERROR",
      `Score cannot exceed total marks (${attempt.exam.totalMarks}).`,
    );
  }

  const gradedAt = new Date();
  const teacherFeedback = parsed.data.teacherFeedback ?? null;

  await prisma.examAttempt.update({
    where: { id: attempt.id },
    data: {
      score: parsed.data.score,
      gradedAt,
      teacherFeedback,
    },
  });

  revalidatePath(`/teacher/exams/${attempt.examId}`);
  revalidatePath(`/student/exams/${attempt.examId}`);

  return actionOk({
    attemptId: attempt.id,
    score: parsed.data.score,
    gradedAt,
    teacherFeedback,
  });
}
