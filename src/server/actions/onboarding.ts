"use server";

import { Prisma, type Role } from "@prisma/client";
import { generateTeacherCode } from "@/lib/access-code";
import { actionErr, actionOk, type ActionResult } from "@/lib/action-result";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { onboardingRoleSchema } from "@/server/validators/auth";

const MAX_TEACHER_CODE_ATTEMPTS = 10;

export interface CompleteOnboardingResult {
  role: Role;
  teacherCode: string | null;
}

/**
 * Completes one-time role onboarding for newly authenticated Google OAuth users
 * whose `User.role` is currently `null`.
 *
 * Client callers must call `useSession().update()` after receiving `{ ok: true }`
 * to refresh the JWT session with the newly persisted role and `teacherCode`.
 */
export async function completeOnboarding(
  role: "TEACHER" | "STUDENT",
): Promise<ActionResult<CompleteOnboardingResult>> {
  const parsed = onboardingRoleSchema.safeParse({ role });
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Please select a valid role.",
      parsed.error.flatten().fieldErrors,
    );
  }

  const session = await auth();
  if (!session?.user?.id) {
    return actionErr("UNAUTHORIZED", "Authentication required.");
  }

  if (session.user.role !== null) {
    return actionErr("CONFLICT", "Account onboarding is already completed.");
  }

  const userId = session.user.id;
  const existingUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true },
  });

  if (!existingUser) {
    return actionErr("NOT_FOUND", "User account not found.");
  }

  if (existingUser.role !== null) {
    return actionErr("CONFLICT", "Account onboarding is already completed.");
  }

  if (parsed.data.role === "STUDENT") {
    try {
      const updated = await prisma.user.update({
        where: { id: userId, role: null },
        data: { role: "STUDENT" },
        select: { role: true, teacherCode: true },
      });

      return actionOk({
        role: updated.role ?? "STUDENT",
        teacherCode: updated.teacherCode,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2025"
      ) {
        return actionErr("CONFLICT", "Account onboarding is already completed.");
      }
      throw error;
    }
  }

  for (let attempt = 0; attempt < MAX_TEACHER_CODE_ATTEMPTS; attempt++) {
    const teacherCode = generateTeacherCode();
    try {
      const updated = await prisma.user.update({
        where: { id: userId, role: null },
        data: {
          role: "TEACHER",
          teacherCode,
        },
        select: { role: true, teacherCode: true },
      });

      return actionOk({
        role: updated.role ?? "TEACHER",
        teacherCode: updated.teacherCode,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") {
          // Collision on generated teacherCode; retry with a fresh code
          continue;
        }
        if (error.code === "P2025") {
          return actionErr(
            "CONFLICT",
            "Account onboarding is already completed.",
          );
        }
      }
      throw error;
    }
  }

  return actionErr(
    "INTERNAL_ERROR",
    "Unable to generate a unique teacher invite code. Please try again.",
  );
}
