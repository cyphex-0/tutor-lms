"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionErr, actionOk, type ActionResult } from "@/lib/action-result";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const notificationIdSchema = z.object({
  id: z.string().cuid("Invalid notification ID."),
});

/**
 * Marks a single notification as read, strictly scoped to `session.user.id`.
 */
export async function markNotificationRead(
  id: string,
): Promise<ActionResult<{ id: string }>> {
  const session = await auth();
  if (!session?.user?.id) {
    return actionErr("UNAUTHORIZED", "Authentication required.");
  }

  const parsed = notificationIdSchema.safeParse({ id });
  if (!parsed.success) {
    return actionErr("VALIDATION_ERROR", "Invalid notification ID.");
  }

  const updated = await prisma.notification.updateMany({
    where: {
      id: parsed.data.id,
      userId: session.user.id,
    },
    data: {
      isRead: true,
    },
  });

  if (updated.count === 0) {
    return actionErr("NOT_FOUND", "Notification not found.");
  }

  revalidatePath("/teacher/dashboard");
  revalidatePath("/student/dashboard");

  return actionOk({ id: parsed.data.id });
}

/**
 * Marks all unread notifications as read for the authenticated user.
 */
export async function markAllNotificationsRead(): Promise<
  ActionResult<{ updatedCount: number }>
> {
  const session = await auth();
  if (!session?.user?.id) {
    return actionErr("UNAUTHORIZED", "Authentication required.");
  }

  const result = await prisma.notification.updateMany({
    where: {
      userId: session.user.id,
      isRead: false,
    },
    data: {
      isRead: true,
    },
  });

  revalidatePath("/teacher/dashboard");
  revalidatePath("/student/dashboard");

  return actionOk({ updatedCount: result.count });
}
