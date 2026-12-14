import "server-only";
import type { LinkStatus, Role } from "@prisma/client";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import {
  ForbiddenError,
  requireStudent,
  requireTeacher,
} from "@/server/dal/auth-guards";
import { assertTeacherOwnsSubjects } from "@/server/dal/subjects";

export interface AssignedSubjectSummary {
  id: string;
  name: string;
  colorHex: string;
}

export interface RosterStudentItem {
  linkId: string;
  status: LinkStatus;
  createdBy: Role;
  createdAt: Date;
  updatedAt: Date;
  student: {
    id: string;
    name: string;
    email: string | null;
    image: string | null;
    isManagedCodeAccount: boolean;
  };
  assignedSubjects: AssignedSubjectSummary[];
}

export interface TeacherRosterData {
  approved: RosterStudentItem[];
  pending: RosterStudentItem[];
}

export interface TeacherStudentDetailData {
  linkId: string;
  status: LinkStatus;
  createdBy: Role;
  createdAt: Date;
  student: {
    id: string;
    name: string;
    email: string | null;
    image: string | null;
    isManagedCodeAccount: boolean;
  };
  assignedSubjectIds: string[];
  availableSubjects: AssignedSubjectSummary[];
}

export interface StudentTeacherLinkItem {
  linkId: string;
  status: LinkStatus;
  createdBy: Role;
  createdAt: Date;
  teacher: {
    id: string;
    name: string;
    email: string | null;
    image: string | null;
    teacherCode: string | null;
  };
  assignedSubjects: AssignedSubjectSummary[];
}

export interface StudentTeachersData {
  approved: StudentTeacherLinkItem[];
  pending: StudentTeacherLinkItem[];
}

/**
 * Lists `APPROVED` and `PENDING` students for the authenticated teacher.
 */
export const getTeacherRoster = cache(async (): Promise<TeacherRosterData> => {
  const { teacherId } = await requireTeacher();

  const links = await prisma.teacherStudent.findMany({
    where: {
      teacherId,
      status: { in: ["APPROVED", "PENDING"] },
    },
    orderBy: [{ createdAt: "desc" }],
    select: {
      id: true,
      status: true,
      createdBy: true,
      createdAt: true,
      updatedAt: true,
      student: {
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
        },
      },
      assignedSubjects: {
        orderBy: {
          subject: { name: "asc" },
        },
        select: {
          subject: {
            select: {
              id: true,
              name: true,
              colorHex: true,
            },
          },
        },
      },
    },
  });

  const approved: RosterStudentItem[] = [];
  const pending: RosterStudentItem[] = [];

  for (const link of links) {
    const item: RosterStudentItem = {
      linkId: link.id,
      status: link.status,
      createdBy: link.createdBy,
      createdAt: link.createdAt,
      updatedAt: link.updatedAt,
      student: {
        id: link.student.id,
        name: link.student.name,
        email: link.student.email,
        image: link.student.image,
        isManagedCodeAccount:
          link.student.email === null || link.createdBy === "TEACHER",
      },
      assignedSubjects: link.assignedSubjects.map((a) => a.subject),
    };

    if (link.status === "APPROVED") {
      approved.push(item);
    } else if (link.status === "PENDING") {
      pending.push(item);
    }
  }

  return { approved, pending };
});

/**
 * Fetches an `APPROVED` student's detail hub data and available teacher subjects
 * in parallel for the authenticated teacher. Returns `null` if not linked/approved.
 */
export const getTeacherStudentDetail = cache(
  async (studentId: string): Promise<TeacherStudentDetailData | null> => {
    const { teacherId } = await requireTeacher();

    const [link, availableSubjects] = await Promise.all([
      prisma.teacherStudent.findFirst({
        where: {
          teacherId,
          studentId,
          status: "APPROVED",
        },
        select: {
          id: true,
          status: true,
          createdBy: true,
          createdAt: true,
          student: {
            select: {
              id: true,
              name: true,
              email: true,
              image: true,
            },
          },
          assignedSubjects: {
            select: {
              subjectId: true,
            },
          },
        },
      }),
      prisma.subject.findMany({
        where: { teacherId },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          colorHex: true,
        },
      }),
    ]);

    if (!link) {
      return null;
    }

    return {
      linkId: link.id,
      status: link.status,
      createdBy: link.createdBy,
      createdAt: link.createdAt,
      student: {
        id: link.student.id,
        name: link.student.name,
        email: link.student.email,
        image: link.student.image,
        isManagedCodeAccount:
          link.student.email === null || link.createdBy === "TEACHER",
      },
      assignedSubjectIds: link.assignedSubjects.map((a) => a.subjectId),
      availableSubjects,
    };
  },
);

/**
 * Lists `APPROVED` and `PENDING` teachers and assigned subjects for the authenticated student.
 */
export const getStudentTeachers = cache(
  async (): Promise<StudentTeachersData> => {
    const { studentId } = await requireStudent();

    const links = await prisma.teacherStudent.findMany({
      where: {
        studentId,
        status: { in: ["APPROVED", "PENDING"] },
      },
      orderBy: [{ updatedAt: "desc" }],
      select: {
        id: true,
        status: true,
        createdBy: true,
        createdAt: true,
        teacher: {
          select: {
            id: true,
            name: true,
            email: true,
            image: true,
            teacherCode: true,
          },
        },
        assignedSubjects: {
          orderBy: {
            subject: { name: "asc" },
          },
          select: {
            subject: {
              select: {
                id: true,
                name: true,
                colorHex: true,
              },
            },
          },
        },
      },
    });

    const approved: StudentTeacherLinkItem[] = [];
    const pending: StudentTeacherLinkItem[] = [];

    for (const link of links) {
      const item: StudentTeacherLinkItem = {
        linkId: link.id,
        status: link.status,
        createdBy: link.createdBy,
        createdAt: link.createdAt,
        teacher: link.teacher,
        assignedSubjects: link.assignedSubjects.map((a) => a.subject),
      };

      if (link.status === "APPROVED") {
        approved.push(item);
      } else if (link.status === "PENDING") {
        pending.push(item);
      }
    }

    return { approved, pending };
  },
);

export type RequestJoinResult =
  | { kind: "TEACHER_NOT_FOUND" }
  | { kind: "ALREADY_APPROVED"; teacherName: string }
  | { kind: "ALREADY_PENDING"; teacherName: string }
  | {
      kind: "REQUESTED";
      linkId: string;
      teacherName: string;
      teacherCode: string;
    };

/**
 * Creates or re-opens a `PENDING` TeacherStudent join request for `studentId`.
 */
export async function requestTeacherLinkForStudent(
  studentId: string,
  teacherCode: string,
): Promise<RequestJoinResult> {
  const teacher = await prisma.user.findFirst({
    where: {
      teacherCode,
      role: "TEACHER",
    },
    select: {
      id: true,
      name: true,
      teacherCode: true,
    },
  });

  if (!teacher || !teacher.teacherCode) {
    return { kind: "TEACHER_NOT_FOUND" };
  }

  const existing = await prisma.teacherStudent.findUnique({
    where: {
      teacherId_studentId: {
        teacherId: teacher.id,
        studentId,
      },
    },
    select: {
      id: true,
      status: true,
    },
  });

  if (existing?.status === "APPROVED") {
    return { kind: "ALREADY_APPROVED", teacherName: teacher.name };
  }

  if (existing?.status === "PENDING") {
    return { kind: "ALREADY_PENDING", teacherName: teacher.name };
  }

  const link = await prisma.teacherStudent.upsert({
    where: {
      teacherId_studentId: {
        teacherId: teacher.id,
        studentId,
      },
    },
    update: {
      status: "PENDING",
      createdBy: "STUDENT",
    },
    create: {
      teacherId: teacher.id,
      studentId,
      status: "PENDING",
      createdBy: "STUDENT",
    },
    select: { id: true },
  });

  return {
    kind: "REQUESTED",
    linkId: link.id,
    teacherName: teacher.name,
    teacherCode: teacher.teacherCode,
  };
}

/**
 * Approves or rejects a `PENDING` join request scoped strictly to `teacherId`.
 * Returns `true` if updated, `false` if not found or no longer pending.
 */
export async function reviewJoinRequestForTeacher(
  teacherId: string,
  linkId: string,
  decision: "APPROVED" | "REJECTED",
): Promise<boolean> {
  const result = await prisma.teacherStudent.updateMany({
    where: {
      id: linkId,
      teacherId,
      status: "PENDING",
    },
    data: {
      status: decision,
    },
  });

  return result.count > 0;
}

/**
 * Atomically creates an email-less managed student account, links it as `APPROVED`
 * to `teacherId`, and assigns validated teacher-owned subjects.
 */
export async function createManagedStudentForTeacher(
  teacherId: string,
  input: {
    name: string;
    normalizedName: string;
    accessCodeDigest: string;
    subjectIds: string[];
  },
): Promise<{
  studentId: string;
  linkId: string;
  name: string;
  assignedSubjectIds: string[];
}> {
  return prisma.$transaction(async (tx) => {
    const validSubjectIds = await assertTeacherOwnsSubjects(
      teacherId,
      input.subjectIds,
      tx,
    );

    const student = await tx.user.create({
      data: {
        name: input.name,
        normalizedName: input.normalizedName,
        email: null,
        role: "STUDENT",
        accessCodeDigest: input.accessCodeDigest,
      },
      select: {
        id: true,
        name: true,
      },
    });

    const link = await tx.teacherStudent.create({
      data: {
        teacherId,
        studentId: student.id,
        status: "APPROVED",
        createdBy: "TEACHER",
      },
      select: { id: true },
    });

    if (validSubjectIds.length > 0) {
      await tx.studentSubject.createMany({
        data: validSubjectIds.map((subjectId) => ({
          teacherStudentId: link.id,
          subjectId,
        })),
      });
    }

    return {
      studentId: student.id,
      linkId: link.id,
      name: student.name,
      assignedSubjectIds: validSubjectIds,
    };
  });
}

/**
 * Rotates the `accessCodeDigest` for an `APPROVED` access-code-managed student
 * linked to `teacherId`. Throws `ForbiddenError` if not approved or not managed.
 */
export async function regenerateAccessCodeForTeacherStudent(
  teacherId: string,
  studentId: string,
  accessCodeDigest: string,
): Promise<{ studentId: string; name: string }> {
  return prisma.$transaction(async (tx) => {
    const link = await tx.teacherStudent.findUnique({
      where: {
        teacherId_studentId: {
          teacherId,
          studentId,
        },
      },
      select: {
        status: true,
        createdBy: true,
        student: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
    });

    if (!link || link.status !== "APPROVED") {
      throw new ForbiddenError("Student is not approved for this teacher");
    }

    const isManagedStudent =
      link.student.role === "STUDENT" &&
      (link.student.email === null || link.createdBy === "TEACHER");

    if (!isManagedStudent) {
      throw new ForbiddenError(
        "Access codes can only be regenerated for access-code-managed students",
      );
    }

    await tx.user.update({
      where: { id: studentId },
      data: { accessCodeDigest },
    });

    return {
      studentId: link.student.id,
      name: link.student.name,
    };
  });
}

/**
 * Soft-archives a `TeacherStudent` link for `teacherId`, preserving historical records.
 */
export async function archiveStudentLinkForTeacher(
  teacherId: string,
  studentId: string,
): Promise<boolean> {
  const result = await prisma.teacherStudent.updateMany({
    where: {
      teacherId,
      studentId,
      status: { not: "ARCHIVED" },
    },
    data: {
      status: "ARCHIVED",
    },
  });

  return result.count > 0;
}
