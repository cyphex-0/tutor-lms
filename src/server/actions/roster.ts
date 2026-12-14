"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import {
  computeAccessCodeDigest,
  generateStudentAccessCode,
} from "@/lib/access-code";
import { actionErr, actionOk, type ActionResult } from "@/lib/action-result";
import { consumeRateLimit } from "@/lib/rate-limit";
import {
  ForbiddenError,
  requireStudent,
  requireTeacher,
  UnauthorizedError,
} from "@/server/dal/auth-guards";
import {
  archiveStudentLinkForTeacher,
  createManagedStudentForTeacher,
  regenerateAccessCodeForTeacherStudent,
  requestTeacherLinkForStudent,
  reviewJoinRequestForTeacher,
} from "@/server/dal/roster";
import { normalizeName } from "@/server/validators/auth";
import {
  type CreateManagedStudentInput,
  createManagedStudentSchema,
  type JoinTeacherInput,
  joinTeacherSchema,
  reviewJoinRequestSchema,
  studentIdSchema,
} from "@/server/validators/roster";

const JOIN_RATE_LIMIT_MAX = 10;
const JOIN_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const MAX_ACCESS_CODE_ATTEMPTS = 5;

export interface RequestJoinTeacherResult {
  linkId: string;
  teacherName: string;
  teacherCode: string;
}

export interface CreateManagedStudentResult {
  studentId: string;
  linkId: string;
  name: string;
  accessCode: string;
  assignedSubjectIds: string[];
}

export interface RegenerateAccessCodeResult {
  studentId: string;
  name: string;
  accessCode: string;
}

function handleAuthError(error: unknown): ActionResult<never> {
  if (error instanceof UnauthorizedError) {
    return actionErr("UNAUTHORIZED", error.message);
  }
  if (error instanceof ForbiddenError) {
    return actionErr("FORBIDDEN", error.message);
  }
  throw error;
}

/**
 * Student action: requests to link with a teacher using their `TCH-XXXX` invite code.
 * Rate-limited per student account (max 10 requests/hour).
 */
export async function requestJoinTeacher(
  input: JoinTeacherInput,
): Promise<ActionResult<RequestJoinTeacherResult>> {
  let studentId: string;
  try {
    ({ studentId } = await requireStudent());
  } catch (error) {
    return handleAuthError(error);
  }

  const rateLimitKey = `join-teacher:${studentId}`;
  const rateCheck = await consumeRateLimit(
    rateLimitKey,
    JOIN_RATE_LIMIT_MAX,
    JOIN_RATE_LIMIT_WINDOW_MS,
  );
  if (!rateCheck.allowed) {
    return actionErr(
      "RATE_LIMITED",
      "Too many join requests. Please wait before trying another code.",
    );
  }

  const parsed = joinTeacherSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Please enter a valid teacher invite code.",
      parsed.error.flatten().fieldErrors,
    );
  }

  const result = await requestTeacherLinkForStudent(
    studentId,
    parsed.data.teacherCode,
  );

  if (result.kind === "TEACHER_NOT_FOUND") {
    return actionErr(
      "NOT_FOUND",
      "No teacher found with that invite code. Double-check and try again.",
    );
  }

  if (result.kind === "ALREADY_APPROVED") {
    return actionErr(
      "CONFLICT",
      `You are already linked with ${result.teacherName}.`,
    );
  }

  if (result.kind === "ALREADY_PENDING") {
    return actionErr(
      "CONFLICT",
      `Your join request to ${result.teacherName} is already pending approval.`,
    );
  }

  revalidatePath("/student/join");
  revalidatePath("/student/dashboard");

  return actionOk({
    linkId: result.linkId,
    teacherName: result.teacherName,
    teacherCode: result.teacherCode,
  });
}

/**
 * Teacher action: approves or rejects a pending student join request scoped to `teacherId`.
 */
export async function reviewJoinRequest(
  linkId: string,
  decision: "APPROVED" | "REJECTED",
): Promise<ActionResult<{ linkId: string; decision: "APPROVED" | "REJECTED" }>> {
  let teacherId: string;
  try {
    ({ teacherId } = await requireTeacher());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = reviewJoinRequestSchema.safeParse({ linkId, decision });
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Invalid join request review parameters.",
      parsed.error.flatten().fieldErrors,
    );
  }

  const updated = await reviewJoinRequestForTeacher(
    teacherId,
    parsed.data.linkId,
    parsed.data.decision,
  );

  if (!updated) {
    return actionErr(
      "NOT_FOUND",
      "Pending join request not found or already reviewed.",
    );
  }

  revalidatePath("/teacher/students");
  revalidatePath("/teacher/dashboard");
  revalidatePath("/student/join");
  revalidatePath("/student/dashboard");

  return actionOk({
    linkId: parsed.data.linkId,
    decision: parsed.data.decision,
  });
}

/**
 * Teacher action: atomically creates an email-less student account with a
 * cryptographically random 8-digit access code, links them as `APPROVED`,
 * assigns validated teacher-owned subjects, and returns the plaintext code once.
 */
export async function createStudentWithAccessCode(
  input: CreateManagedStudentInput,
): Promise<ActionResult<CreateManagedStudentResult>> {
  let teacherId: string;
  try {
    ({ teacherId } = await requireTeacher());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = createManagedStudentSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Please check the student details and try again.",
      parsed.error.flatten().fieldErrors,
    );
  }

  const normalizedName = normalizeName(parsed.data.name);

  for (let attempt = 0; attempt < MAX_ACCESS_CODE_ATTEMPTS; attempt++) {
    const accessCode = generateStudentAccessCode();
    const accessCodeDigest = computeAccessCodeDigest(accessCode);

    try {
      const created = await createManagedStudentForTeacher(teacherId, {
        name: parsed.data.name,
        normalizedName,
        accessCodeDigest,
        subjectIds: parsed.data.subjectIds,
      });

      revalidatePath("/teacher/students");
      revalidatePath("/teacher/dashboard");

      return actionOk({
        ...created,
        accessCode,
      });
    } catch (error) {
      if (error instanceof ForbiddenError) {
        return actionErr("FORBIDDEN", error.message);
      }
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        continue;
      }
      throw error;
    }
  }

  return actionErr(
    "INTERNAL_ERROR",
    "Unable to generate a unique access code. Please try again.",
  );
}

/**
 * Teacher action: rotates the 8-digit access code for an `APPROVED`
 * access-code-managed student and returns the new plaintext code once.
 */
export async function regenerateStudentAccessCode(
  studentId: string,
): Promise<ActionResult<RegenerateAccessCodeResult>> {
  let teacherId: string;
  try {
    ({ teacherId } = await requireTeacher());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = studentIdSchema.safeParse({ studentId });
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Invalid student ID.",
      parsed.error.flatten().fieldErrors,
    );
  }

  for (let attempt = 0; attempt < MAX_ACCESS_CODE_ATTEMPTS; attempt++) {
    const accessCode = generateStudentAccessCode();
    const accessCodeDigest = computeAccessCodeDigest(accessCode);

    try {
      const updated = await regenerateAccessCodeForTeacherStudent(
        teacherId,
        parsed.data.studentId,
        accessCodeDigest,
      );

      revalidatePath("/teacher/students");
      revalidatePath(`/teacher/students/${parsed.data.studentId}`);

      return actionOk({
        ...updated,
        accessCode,
      });
    } catch (error) {
      if (error instanceof ForbiddenError) {
        return actionErr("FORBIDDEN", error.message);
      }
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        continue;
      }
      throw error;
    }
  }

  return actionErr(
    "INTERNAL_ERROR",
    "Unable to generate a unique access code. Please try again.",
  );
}

/**
 * Teacher action: soft-archives a student's link, preserving historical records.
 */
export async function archiveStudentLink(
  studentId: string,
): Promise<ActionResult<{ studentId: string }>> {
  let teacherId: string;
  try {
    ({ teacherId } = await requireTeacher());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = studentIdSchema.safeParse({ studentId });
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Invalid student ID.",
      parsed.error.flatten().fieldErrors,
    );
  }

  const archived = await archiveStudentLinkForTeacher(
    teacherId,
    parsed.data.studentId,
  );

  if (!archived) {
    return actionErr("NOT_FOUND", "Student link not found or already archived.");
  }

  revalidatePath("/teacher/students");
  revalidatePath(`/teacher/students/${parsed.data.studentId}`);
  revalidatePath("/teacher/dashboard");
  revalidatePath("/student/dashboard");

  return actionOk({ studentId: parsed.data.studentId });
}
