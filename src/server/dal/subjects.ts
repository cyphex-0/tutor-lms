import "server-only";
import type { Prisma } from "@prisma/client";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { ForbiddenError, requireTeacher } from "@/server/dal/auth-guards";

export interface SubjectRecord {
  id: string;
  teacherId: string;
  name: string;
  colorHex: string;
  createdAt: Date;
}

export interface SubjectWithStudentCount extends SubjectRecord {
  studentCount: number;
}

/**
 * Lists all subjects owned by the currently authenticated teacher,
 * along with the count of `APPROVED` students assigned to each subject.
 */
export const getTeacherSubjects = cache(
  async (): Promise<SubjectWithStudentCount[]> => {
    const { teacherId } = await requireTeacher();

    const subjects = await prisma.subject.findMany({
      where: { teacherId },
      orderBy: [{ name: "asc" }],
      select: {
        id: true,
        teacherId: true,
        name: true,
        colorHex: true,
        createdAt: true,
        _count: {
          select: {
            studentAssignments: {
              where: {
                teacherStudent: {
                  status: "APPROVED",
                },
              },
            },
          },
        },
      },
    });

    return subjects.map(({ _count, ...subject }) => ({
      ...subject,
      studentCount: _count.studentAssignments,
    }));
  },
);

/**
 * Verifies every subject ID in `subjectIds` belongs to `teacherId`.
 * Returns the deduplicated list of subject IDs, or throws `ForbiddenError`.
 */
export async function assertTeacherOwnsSubjects(
  teacherId: string,
  subjectIds: string[],
  db: Prisma.TransactionClient | typeof prisma = prisma,
): Promise<string[]> {
  const uniqueIds = Array.from(new Set(subjectIds));
  if (uniqueIds.length === 0) {
    return [];
  }

  const validCount = await db.subject.count({
    where: {
      id: { in: uniqueIds },
      teacherId,
    },
  });

  if (validCount !== uniqueIds.length) {
    throw new ForbiddenError(
      "One or more selected subjects do not belong to this teacher",
    );
  }

  return uniqueIds;
}

/**
 * Creates a subject scoped strictly to `teacherId`.
 */
export async function createSubjectForTeacher(
  teacherId: string,
  data: { name: string; colorHex: string },
): Promise<SubjectRecord> {
  return prisma.subject.create({
    data: {
      teacherId,
      name: data.name,
      colorHex: data.colorHex,
    },
    select: {
      id: true,
      teacherId: true,
      name: true,
      colorHex: true,
      createdAt: true,
    },
  });
}

/**
 * Updates a subject scoped strictly to `(subjectId, teacherId)`.
 * Throws `P2025` if the subject does not exist or belongs to another teacher.
 */
export async function updateSubjectForTeacher(
  teacherId: string,
  subjectId: string,
  data: { name: string; colorHex: string },
): Promise<SubjectRecord> {
  return prisma.subject.update({
    where: {
      id: subjectId,
      teacherId,
    },
    data: {
      name: data.name,
      colorHex: data.colorHex,
    },
    select: {
      id: true,
      teacherId: true,
      name: true,
      colorHex: true,
      createdAt: true,
    },
  });
}

/**
 * Deletes a subject scoped strictly to `(subjectId, teacherId)`.
 * Returns `true` if a row was deleted, `false` otherwise.
 */
export async function deleteSubjectForTeacher(
  teacherId: string,
  subjectId: string,
): Promise<boolean> {
  const result = await prisma.subject.deleteMany({
    where: {
      id: subjectId,
      teacherId,
    },
  });

  return result.count > 0;
}

/**
 * Atomically synchronizes assigned subjects for an `APPROVED` student under `teacherId`.
 * Rejects cross-tenant `subjectId` injection with `ForbiddenError`.
 */
export async function syncStudentSubjectsForTeacher(
  teacherId: string,
  studentId: string,
  subjectIds: string[],
): Promise<{ assignedSubjectIds: string[] }> {
  return prisma.$transaction(async (tx) => {
    const link = await tx.teacherStudent.findFirst({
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

    const uniqueIds = await assertTeacherOwnsSubjects(
      teacherId,
      subjectIds,
      tx,
    );

    await tx.studentSubject.deleteMany({
      where: {
        teacherStudentId: link.id,
        ...(uniqueIds.length > 0 ? { subjectId: { notIn: uniqueIds } } : {}),
      },
    });

    if (uniqueIds.length > 0) {
      await tx.studentSubject.createMany({
        data: uniqueIds.map((subjectId) => ({
          teacherStudentId: link.id,
          subjectId,
        })),
        skipDuplicates: true,
      });
    }

    return { assignedSubjectIds: uniqueIds };
  });
}
