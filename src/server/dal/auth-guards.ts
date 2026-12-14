import "server-only";
import type { Role } from "@prisma/client";
import { cache } from "react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export class UnauthorizedError extends Error {
  readonly statusCode = 401;

  constructor(message = "Authentication required") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends Error {
  readonly statusCode = 403;

  constructor(message = "Access denied") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export interface AuthenticatedSessionUser {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
  role: Role | null;
  teacherCode: string | null;
}

const getVerifiedSession = cache(async () => auth());

/**
 * Verifies an active session with `role === "TEACHER"`.
 * Throws `UnauthorizedError` if unauthenticated or `ForbiddenError` if not a teacher.
 */
export const requireTeacher = cache(
  async (): Promise<{
    teacherId: string;
    user: AuthenticatedSessionUser & { role: "TEACHER" };
  }> => {
    const session = await getVerifiedSession();
    if (!session?.user?.id) {
      throw new UnauthorizedError();
    }
    if (session.user.role !== "TEACHER") {
      throw new ForbiddenError("Teacher access required");
    }
    return {
      teacherId: session.user.id,
      user: {
        ...session.user,
        role: "TEACHER",
      },
    };
  },
);

/**
 * Verifies an active session with `role === "STUDENT"`.
 * Throws `UnauthorizedError` if unauthenticated or `ForbiddenError` if not a student.
 */
export const requireStudent = cache(
  async (): Promise<{
    studentId: string;
    user: AuthenticatedSessionUser & { role: "STUDENT" };
  }> => {
    const session = await getVerifiedSession();
    if (!session?.user?.id) {
      throw new UnauthorizedError();
    }
    if (session.user.role !== "STUDENT") {
      throw new ForbiddenError("Student access required");
    }
    return {
      studentId: session.user.id,
      user: {
        ...session.user,
        role: "STUDENT",
      },
    };
  },
);

/**
 * Verifies an `APPROVED` TeacherStudent link exists between `teacherId` and `studentId`.
 * Throws `ForbiddenError` if no approved relationship exists.
 */
export async function assertTeacherHasStudent(
  teacherId: string,
  studentId: string,
): Promise<{ linkId: string }> {
  const link = await prisma.teacherStudent.findFirst({
    where: {
      teacherId,
      studentId,
      status: "APPROVED",
    },
    select: { id: true },
  });

  if (!link) {
    throw new ForbiddenError("Student is not approved for this teacher");
  }

  return { linkId: link.id };
}
