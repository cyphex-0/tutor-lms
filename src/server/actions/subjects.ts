"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { actionErr, actionOk, type ActionResult } from "@/lib/action-result";
import {
  ForbiddenError,
  requireTeacher,
  UnauthorizedError,
} from "@/server/dal/auth-guards";
import {
  createSubjectForTeacher,
  deleteSubjectForTeacher,
  type SubjectRecord,
  syncStudentSubjectsForTeacher,
  updateSubjectForTeacher,
} from "@/server/dal/subjects";
import {
  type CreateSubjectInput,
  createSubjectSchema,
  subjectIdSchema,
  type UpdateStudentSubjectsInput,
  updateStudentSubjectsSchema,
  type UpdateSubjectInput,
  updateSubjectSchema,
} from "@/server/validators/roster";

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
 * Teacher action: creates a new subject scoped to the authenticated teacher.
 */
export async function createSubject(
  input: CreateSubjectInput,
): Promise<ActionResult<SubjectRecord>> {
  let teacherId: string;
  try {
    ({ teacherId } = await requireTeacher());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = createSubjectSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Please enter a valid subject name and color.",
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    const subject = await createSubjectForTeacher(teacherId, parsed.data);

    revalidatePath("/teacher/subjects");
    revalidatePath("/teacher/students");

    return actionOk(subject);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return actionErr(
        "CONFLICT",
        "You already have a subject with this name.",
      );
    }
    throw error;
  }
}

/**
 * Teacher action: updates an existing subject owned by the authenticated teacher.
 */
export async function updateSubject(
  input: UpdateSubjectInput,
): Promise<ActionResult<SubjectRecord>> {
  let teacherId: string;
  try {
    ({ teacherId } = await requireTeacher());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = updateSubjectSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Please enter a valid subject name and color.",
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    const subject = await updateSubjectForTeacher(
      teacherId,
      parsed.data.subjectId,
      {
        name: parsed.data.name,
        colorHex: parsed.data.colorHex,
      },
    );

    revalidatePath("/teacher/subjects");
    revalidatePath("/teacher/students");
    revalidatePath("/student/dashboard");

    return actionOk(subject);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") {
        return actionErr("NOT_FOUND", "Subject not found.");
      }
      if (error.code === "P2002") {
        return actionErr(
          "CONFLICT",
          "You already have a subject with this name.",
        );
      }
    }
    throw error;
  }
}

/**
 * Teacher action: deletes a subject owned by the authenticated teacher.
 */
export async function deleteSubject(
  subjectId: string,
): Promise<ActionResult<{ subjectId: string }>> {
  let teacherId: string;
  try {
    ({ teacherId } = await requireTeacher());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = subjectIdSchema.safeParse({ subjectId });
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Invalid subject ID.",
      parsed.error.flatten().fieldErrors,
    );
  }

  const deleted = await deleteSubjectForTeacher(
    teacherId,
    parsed.data.subjectId,
  );

  if (!deleted) {
    return actionErr("NOT_FOUND", "Subject not found.");
  }

  revalidatePath("/teacher/subjects");
  revalidatePath("/teacher/students");
  revalidatePath("/student/dashboard");

  return actionOk({ subjectId: parsed.data.subjectId });
}

/**
 * Teacher action: synchronizes assigned subjects for an `APPROVED` student,
 * enforcing that every `subjectId` belongs to the authenticated teacher.
 */
export async function syncStudentSubjects(
  input: UpdateStudentSubjectsInput,
): Promise<ActionResult<{ assignedSubjectIds: string[] }>> {
  let teacherId: string;
  try {
    ({ teacherId } = await requireTeacher());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = updateStudentSubjectsSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Invalid subject assignment request.",
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    const result = await syncStudentSubjectsForTeacher(
      teacherId,
      parsed.data.studentId,
      parsed.data.subjectIds,
    );

    revalidatePath("/teacher/students");
    revalidatePath(`/teacher/students/${parsed.data.studentId}`);
    revalidatePath("/student/dashboard");

    return actionOk(result);
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return actionErr("FORBIDDEN", error.message);
    }
    throw error;
  }
}
