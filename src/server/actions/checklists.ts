"use server";

import { revalidatePath } from "next/cache";
import { actionErr, actionOk, type ActionResult } from "@/lib/action-result";
import { deleteR2Object } from "@/lib/r2";
import {
  ForbiddenError,
  requireStudent,
  requireTeacher,
  UnauthorizedError,
} from "@/server/dal/auth-guards";
import {
  type DailyChecklistRecord,
  reviewChecklistItemForTeacher,
  toggleChecklistItemForStudent,
  upsertDailyChecklistForTeacher,
} from "@/server/dal/checklists";
import {
  parseUtcDateString,
  type ReviewChecklistItemInput,
  reviewChecklistItemSchema,
  type ToggleChecklistItemInput,
  toggleChecklistItemSchema,
  type UpsertDailyChecklistInput,
  upsertDailyChecklistSchema,
} from "@/server/validators/checklists";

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
 * Teacher action: creates or updates a `DailyChecklist` for `(teacherId, studentId, subjectId, date)`.
 * Preserves completion & proof photos for unchanged item IDs, and optionally copies unfinished items
 * from `copyUnfinishedFromDate`.
 */
export async function upsertDailyChecklist(
  input: UpsertDailyChecklistInput,
): Promise<ActionResult<DailyChecklistRecord>> {
  let teacherId: string;
  try {
    ({ teacherId } = await requireTeacher());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = upsertDailyChecklistSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Please check the checklist details and tasks.",
      parsed.error.flatten().fieldErrors,
    );
  }

  const parsedDate = parseUtcDateString(parsed.data.date);
  if (!parsedDate) {
    return actionErr("VALIDATION_ERROR", "Invalid checklist date.");
  }

  const copyFromDate = parsed.data.copyUnfinishedFromDate
    ? parseUtcDateString(parsed.data.copyUnfinishedFromDate)
    : null;

  try {
    const { checklist, orphanedProofKeys } =
      await upsertDailyChecklistForTeacher(teacherId, {
        studentId: parsed.data.studentId,
        subjectId: parsed.data.subjectId,
        date: parsedDate,
        notes: parsed.data.notes?.trim() || null,
        items: parsed.data.items,
        copyUnfinishedFromDate: copyFromDate,
      });

    if (orphanedProofKeys.length > 0) {
      await Promise.allSettled(
        orphanedProofKeys.map((objectKey) => deleteR2Object(objectKey)),
      );
    }

    revalidatePath("/teacher/checklists");
    revalidatePath(`/teacher/students/${parsed.data.studentId}`);
    revalidatePath("/student/checklists");

    return actionOk(checklist);
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return actionErr("FORBIDDEN", error.message);
    }
    throw error;
  }
}

/**
 * Student action: toggles completion status on an owned checklist item.
 */
export async function toggleChecklistItem(
  input: ToggleChecklistItemInput,
): Promise<
  ActionResult<{
    id: string;
    checklistId: string;
    isCompleted: boolean;
    completedAt: Date | null;
  }>
> {
  let studentId: string;
  try {
    ({ studentId } = await requireStudent());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = toggleChecklistItemSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Invalid checklist item toggle request.",
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    const updated = await toggleChecklistItemForStudent(
      studentId,
      parsed.data.itemId,
      parsed.data.isCompleted,
    );

    if (!updated) {
      return actionErr("NOT_FOUND", "Checklist task not found.");
    }

    revalidatePath("/student/checklists");
    revalidatePath("/teacher/checklists");

    return actionOk(updated);
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return actionErr("FORBIDDEN", error.message);
    }
    throw error;
  }
}

/**
 * Teacher action: marks a student's checklist item as verified/reviewed with optional feedback.
 */
export async function reviewChecklistItem(
  input: ReviewChecklistItemInput,
): Promise<
  ActionResult<{
    id: string;
    checklistId: string;
    teacherReviewed: boolean;
    teacherFeedback: string | null;
  }>
> {
  let teacherId: string;
  try {
    ({ teacherId } = await requireTeacher());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = reviewChecklistItemSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Invalid checklist review request.",
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    const updated = await reviewChecklistItemForTeacher(
      teacherId,
      parsed.data.itemId,
      {
        teacherReviewed: parsed.data.teacherReviewed,
        teacherFeedback: parsed.data.teacherFeedback?.trim() || null,
      },
    );

    if (!updated) {
      return actionErr("NOT_FOUND", "Checklist task not found.");
    }

    revalidatePath("/teacher/checklists");
    revalidatePath("/student/checklists");

    return actionOk(updated);
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return actionErr("FORBIDDEN", error.message);
    }
    throw error;
  }
}
