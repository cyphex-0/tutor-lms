import "server-only";
import { type AttemptStatus, type ExamStatus, type ExamType, Prisma } from "@prisma/client";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import {
  ForbiddenError,
  requireStudent,
  requireTeacher,
} from "@/server/dal/auth-guards";
import {
  finalizeExpiredAttempt,
  sweepExpiredAttempts,
} from "@/server/dal/exam-finalizer";
import { WRITTEN_UPLOAD_GRACE_MS } from "@/server/validators/exams";

export interface TeacherExamListItem {
  id: string;
  title: string;
  topic: string | null;
  type: ExamType;
  status: ExamStatus;
  durationMinutes: number;
  totalMarks: number;
  availableFrom: Date | null;
  availableUntil: Date | null;
  createdAt: Date;
  updatedAt: Date;
  subject: {
    id: string;
    name: string;
    colorHex: string;
  };
  assignmentCount: number;
  attemptCount: number;
  missedCount: number;
  submittedCount: number;
}

export interface StudentExamListItem {
  assignmentId: string;
  assignedAt: Date;
  dueAt: Date | null;
  exam: {
    id: string;
    title: string;
    topic: string | null;
    type: ExamType;
    durationMinutes: number;
    totalMarks: number;
    availableFrom: Date | null;
    availableUntil: Date | null;
    subject: {
      id: string;
      name: string;
      colorHex: string;
    };
    teacher: {
      id: string;
      name: string;
    };
  };
  attempt: {
    id: string;
    status: AttemptStatus;
    startedAt: Date;
    endsAt: Date;
    submittedAt: Date | null;
    score: number | null;
    gradedAt: Date | null;
  } | null;
}

/**
 * Verifies that all provided `studentIds` have an `APPROVED` `TeacherStudent`
 * link with `teacherId`. Throws `ForbiddenError` if any student is not approved.
 */
export async function assertTeacherHasApprovedStudents(
  teacherId: string,
  studentIds: string[],
  db: Prisma.TransactionClient | typeof prisma = prisma,
): Promise<string[]> {
  const uniqueIds = Array.from(new Set(studentIds));
  if (uniqueIds.length === 0) {
    return [];
  }

  const count = await db.teacherStudent.count({
    where: {
      teacherId,
      studentId: { in: uniqueIds },
      status: "APPROVED",
    },
  });

  if (count !== uniqueIds.length) {
    throw new ForbiddenError(
      "One or more selected students are not approved for your roster.",
    );
  }

  return uniqueIds;
}

/**
 * Teacher DAL: lists all exams owned by the authenticated teacher,
 * triggering a lazy sweep for expired `IN_PROGRESS` attempts first.
 */
export const getTeacherExams = cache(
  async (filters?: {
    type?: ExamType;
    status?: ExamStatus;
    subjectId?: string;
  }): Promise<TeacherExamListItem[]> => {
    const { teacherId } = await requireTeacher();

    await sweepExpiredAttempts({ teacherId });

    const exams = await prisma.exam.findMany({
      where: {
        teacherId,
        ...(filters?.type ? { type: filters.type } : {}),
        ...(filters?.status ? { status: filters.status } : {}),
        ...(filters?.subjectId ? { subjectId: filters.subjectId } : {}),
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        topic: true,
        type: true,
        status: true,
        durationMinutes: true,
        totalMarks: true,
        availableFrom: true,
        availableUntil: true,
        createdAt: true,
        updatedAt: true,
        subject: {
          select: {
            id: true,
            name: true,
            colorHex: true,
          },
        },
        _count: {
          select: {
            assignments: true,
            attempts: true,
          },
        },
        attempts: {
          select: {
            status: true,
          },
        },
      },
    });

    return exams.map((exam) => {
      let missedCount = 0;
      let submittedCount = 0;
      for (const attempt of exam.attempts) {
        if (attempt.status === "MISSED") missedCount += 1;
        if (
          attempt.status === "SUBMITTED" ||
          attempt.status === "AUTO_SUBMITTED"
        ) {
          submittedCount += 1;
        }
      }

      return {
        id: exam.id,
        title: exam.title,
        topic: exam.topic,
        type: exam.type,
        status: exam.status,
        durationMinutes: exam.durationMinutes,
        totalMarks: exam.totalMarks,
        availableFrom: exam.availableFrom,
        availableUntil: exam.availableUntil,
        createdAt: exam.createdAt,
        updatedAt: exam.updatedAt,
        subject: exam.subject,
        assignmentCount: exam._count.assignments,
        attemptCount: exam._count.attempts,
        missedCount,
        submittedCount,
      };
    });
  },
);

/**
 * Teacher DAL: returns full exam details, assigned students, and live attempts
 * after running a lazy sweep for this exam.
 */
export const getTeacherExamDetail = cache(async (examId: string) => {
  const { teacherId } = await requireTeacher();

  await sweepExpiredAttempts({ teacherId, examId });

  return prisma.exam.findFirst({
    where: {
      id: examId,
      teacherId,
    },
    select: {
      id: true,
      title: true,
      topic: true,
      instructions: true,
      type: true,
      status: true,
      durationMinutes: true,
      totalMarks: true,
      questionPaperUrl: true,
      questionPaperKey: true,
      availableFrom: true,
      availableUntil: true,
      createdAt: true,
      updatedAt: true,
      subject: {
        select: {
          id: true,
          name: true,
          colorHex: true,
        },
      },
      assignments: {
        orderBy: { assignedAt: "asc" },
        select: {
          id: true,
          assignedAt: true,
          dueAt: true,
          student: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      },
      attempts: {
        orderBy: { startedAt: "desc" },
        select: {
          id: true,
          studentId: true,
          startedAt: true,
          endsAt: true,
          submittedAt: true,
          status: true,
          score: true,
          gradedAt: true,
          teacherFeedback: true,
          student: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          writtenImages: {
            orderBy: { pageNumber: "asc" },
            select: {
              id: true,
              objectKey: true,
              url: true,
              pageNumber: true,
              uploadedAt: true,
            },
          },
        },
      },
    },
  });
});

/**
 * Teacher DAL: returns unread/recent notifications for the teacher dashboard,
 * running a lazy sweep first so `MISSED_SUBMISSION` alerts are current.
 */
export const getTeacherNotifications = cache(async (limit = 20) => {
  const { teacherId } = await requireTeacher();

  await sweepExpiredAttempts({ teacherId });

  return prisma.notification.findMany({
    where: { userId: teacherId },
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(limit, 1), 50),
    select: {
      id: true,
      type: true,
      title: true,
      message: true,
      metadata: true,
      isRead: true,
      createdAt: true,
    },
  });
});

/**
 * Student DAL: lists published exams assigned to the authenticated student
 * from approved teachers, running a lazy sweep first.
 */
export const getStudentExams = cache(
  async (filters?: { teacherId?: string }): Promise<StudentExamListItem[]> => {
    const { studentId } = await requireStudent();

    await sweepExpiredAttempts({ studentId });

    const approvedLinks = await prisma.teacherStudent.findMany({
      where: {
        studentId,
        status: "APPROVED",
        ...(filters?.teacherId ? { teacherId: filters.teacherId } : {}),
      },
      select: { teacherId: true },
    });

    const approvedTeacherIds = approvedLinks.map((l) => l.teacherId);
    if (approvedTeacherIds.length === 0) {
      return [];
    }

    const assignments = await prisma.examAssignment.findMany({
      where: {
        studentId,
        exam: {
          status: "PUBLISHED",
          teacherId: { in: approvedTeacherIds },
        },
      },
      orderBy: { assignedAt: "desc" },
      select: {
        id: true,
        assignedAt: true,
        dueAt: true,
        exam: {
          select: {
            id: true,
            title: true,
            topic: true,
            type: true,
            durationMinutes: true,
            totalMarks: true,
            availableFrom: true,
            availableUntil: true,
            subject: {
              select: {
                id: true,
                name: true,
                colorHex: true,
              },
            },
            teacher: {
              select: {
                id: true,
                name: true,
              },
            },
            attempts: {
              where: { studentId },
              take: 1,
              select: {
                id: true,
                status: true,
                startedAt: true,
                endsAt: true,
                submittedAt: true,
                score: true,
                gradedAt: true,
              },
            },
          },
        },
      },
    });

    return assignments.map((item) => ({
      assignmentId: item.id,
      assignedAt: item.assignedAt,
      dueAt: item.dueAt,
      exam: {
        id: item.exam.id,
        title: item.exam.title,
        topic: item.exam.topic,
        type: item.exam.type,
        durationMinutes: item.exam.durationMinutes,
        totalMarks: item.exam.totalMarks,
        availableFrom: item.exam.availableFrom,
        availableUntil: item.exam.availableUntil,
        subject: item.exam.subject,
        teacher: item.exam.teacher,
      },
      attempt: item.exam.attempts[0] ?? null,
    }));
  },
);

/**
 * Student DAL: loads exam briefing metadata (omits question paper before start)
 * and any existing attempt after running a lazy sweep.
 */
export const getStudentExamBriefing = cache(async (examId: string) => {
  const { studentId } = await requireStudent();

  await sweepExpiredAttempts({ studentId, examId });

  const assignment = await prisma.examAssignment.findFirst({
    where: {
      examId,
      studentId,
      exam: {
        status: "PUBLISHED",
        teacher: {
          teacherLinks: {
            some: {
              studentId,
              status: "APPROVED",
            },
          },
        },
      },
    },
    select: {
      id: true,
      assignedAt: true,
      dueAt: true,
      exam: {
        select: {
          id: true,
          title: true,
          topic: true,
          instructions: true,
          type: true,
          durationMinutes: true,
          totalMarks: true,
          availableFrom: true,
          availableUntil: true,
          subject: {
            select: {
              id: true,
              name: true,
              colorHex: true,
            },
          },
          teacher: {
            select: {
              id: true,
              name: true,
            },
          },
          attempts: {
            where: { studentId },
            take: 1,
            select: {
              id: true,
              status: true,
              startedAt: true,
              endsAt: true,
              submittedAt: true,
              score: true,
              gradedAt: true,
              teacherFeedback: true,
            },
          },
        },
      },
    },
  });

  if (!assignment) {
    return null;
  }

  return {
    assignmentId: assignment.id,
    assignedAt: assignment.assignedAt,
    dueAt: assignment.dueAt,
    exam: {
      id: assignment.exam.id,
      title: assignment.exam.title,
      topic: assignment.exam.topic,
      instructions: assignment.exam.instructions,
      type: assignment.exam.type,
      durationMinutes: assignment.exam.durationMinutes,
      totalMarks: assignment.exam.totalMarks,
      availableFrom: assignment.exam.availableFrom,
      availableUntil: assignment.exam.availableUntil,
      subject: assignment.exam.subject,
      teacher: assignment.exam.teacher,
    },
    attempt: assignment.exam.attempts[0] ?? null,
  };
});

/**
 * Student DAL: loads the active exam room (including question paper & uploaded pages)
 * only if an `ExamAttempt` already exists. Runs lazy sweep first.
 */
export const getStudentExamRoom = cache(async (examId: string) => {
  const { studentId } = await requireStudent();

  await sweepExpiredAttempts({ studentId, examId });

  const attempt = await prisma.examAttempt.findFirst({
    where: {
      examId,
      studentId,
      exam: {
        status: "PUBLISHED",
        assignments: {
          some: { studentId },
        },
        teacher: {
          teacherLinks: {
            some: {
              studentId,
              status: "APPROVED",
            },
          },
        },
      },
    },
    select: {
      id: true,
      examId: true,
      studentId: true,
      teacherId: true,
      startedAt: true,
      endsAt: true,
      submittedAt: true,
      status: true,
      score: true,
      gradedAt: true,
      teacherFeedback: true,
      exam: {
        select: {
          id: true,
          title: true,
          topic: true,
          instructions: true,
          type: true,
          durationMinutes: true,
          totalMarks: true,
          questionPaperUrl: true,
          subject: {
            select: {
              id: true,
              name: true,
              colorHex: true,
            },
          },
          teacher: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
      writtenImages: {
        orderBy: { pageNumber: "asc" },
        select: {
          id: true,
          objectKey: true,
          url: true,
          pageNumber: true,
          uploadedAt: true,
        },
      },
    },
  });

  return attempt;
});

export type StartExamAttemptErrorCode =
  | "NOT_FOUND"
  | "NOT_AVAILABLE_YET"
  | "AVAILABILITY_ENDED";

export type StartExamAttemptDalResult =
  | {
      ok: true;
      attempt: {
        id: string;
        examId: string;
        studentId: string;
        teacherId: string;
        startedAt: Date;
        endsAt: Date;
        submittedAt: Date | null;
        status: AttemptStatus;
      };
      isNew: boolean;
    }
  | {
      ok: false;
      code: StartExamAttemptErrorCode;
      message: string;
    };

/**
 * Authoritative exam start:
 * 1. Verifies `ExamAssignment`, `exam.status === "PUBLISHED"`, and `APPROVED` link.
 * 2. Returns existing `ExamAttempt` unchanged on refresh/device switch (never resets `endsAt`).
 * 3. Otherwise inserts `startedAt = now` and `endsAt = startedAt + durationMinutes * 60_000`
 *    with `P2002` concurrency fallback.
 */
export async function startExamAttemptForStudent(
  studentId: string,
  examId: string,
): Promise<StartExamAttemptDalResult> {
  const assignment = await prisma.examAssignment.findFirst({
    where: {
      examId,
      studentId,
      exam: {
        status: "PUBLISHED",
        teacher: {
          teacherLinks: {
            some: {
              studentId,
              status: "APPROVED",
            },
          },
        },
      },
    },
    select: {
      exam: {
        select: {
          id: true,
          teacherId: true,
          durationMinutes: true,
          availableFrom: true,
          availableUntil: true,
        },
      },
    },
  });

  if (!assignment) {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "Exam not found or not assigned to you.",
    };
  }

  const existing = await prisma.examAttempt.findUnique({
    where: {
      examId_studentId: {
        examId,
        studentId,
      },
    },
    select: {
      id: true,
      examId: true,
      studentId: true,
      teacherId: true,
      startedAt: true,
      endsAt: true,
      submittedAt: true,
      status: true,
    },
  });

  if (existing) {
    if (
      existing.status === "IN_PROGRESS" &&
      Date.now() > existing.endsAt.getTime() + WRITTEN_UPLOAD_GRACE_MS
    ) {
      await finalizeExpiredAttempt(existing.id);
      const finalized = await prisma.examAttempt.findUniqueOrThrow({
        where: { id: existing.id },
        select: {
          id: true,
          examId: true,
          studentId: true,
          teacherId: true,
          startedAt: true,
          endsAt: true,
          submittedAt: true,
          status: true,
        },
      });
      return { ok: true, attempt: finalized, isNew: false };
    }

    return { ok: true, attempt: existing, isNew: false };
  }

  const now = new Date();
  if (assignment.exam.availableFrom && now < assignment.exam.availableFrom) {
    return {
      ok: false,
      code: "NOT_AVAILABLE_YET",
      message: "This exam is not open yet.",
    };
  }
  if (assignment.exam.availableUntil && now > assignment.exam.availableUntil) {
    return {
      ok: false,
      code: "AVAILABILITY_ENDED",
      message: "The availability window for this exam has closed.",
    };
  }

  const startedAt = now;
  const endsAt = new Date(
    startedAt.getTime() + assignment.exam.durationMinutes * 60_000,
  );

  try {
    const created = await prisma.examAttempt.create({
      data: {
        examId,
        studentId,
        teacherId: assignment.exam.teacherId,
        startedAt,
        endsAt,
        status: "IN_PROGRESS",
      },
      select: {
        id: true,
        examId: true,
        studentId: true,
        teacherId: true,
        startedAt: true,
        endsAt: true,
        submittedAt: true,
        status: true,
      },
    });

    return { ok: true, attempt: created, isNew: true };
  } catch (error: unknown) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const concurrent = await prisma.examAttempt.findUniqueOrThrow({
        where: {
          examId_studentId: {
            examId,
            studentId,
          },
        },
        select: {
          id: true,
          examId: true,
          studentId: true,
          teacherId: true,
          startedAt: true,
          endsAt: true,
          submittedAt: true,
          status: true,
        },
      });

      return { ok: true, attempt: concurrent, isNew: false };
    }
    throw error;
  }
}

export interface TeacherStudentExamHistoryItem {
  assignmentId: string;
  assignedAt: Date;
  dueAt: Date | null;
  exam: {
    id: string;
    title: string;
    topic: string | null;
    type: ExamType;
    status: ExamStatus;
    durationMinutes: number;
    totalMarks: number;
    subject: {
      id: string;
      name: string;
      colorHex: string;
    };
  };
  attempt: {
    id: string;
    status: AttemptStatus;
    startedAt: Date;
    endsAt: Date;
    submittedAt: Date | null;
    score: number | null;
    gradedAt: Date | null;
    teacherFeedback: string | null;
    pageCount: number;
  } | null;
}

/**
 * Teacher DAL: returns exam assignments and attempt history for a single
 * approved student, running a lazy sweep first.
 */
export const getTeacherStudentExamHistory = cache(
  async (studentId: string): Promise<TeacherStudentExamHistoryItem[]> => {
    const { teacherId } = await requireTeacher();

    await sweepExpiredAttempts({ teacherId, studentId });

    const assignments = await prisma.examAssignment.findMany({
      where: {
        studentId,
        exam: {
          teacherId,
        },
      },
      orderBy: { assignedAt: "desc" },
      select: {
        id: true,
        assignedAt: true,
        dueAt: true,
        exam: {
          select: {
            id: true,
            title: true,
            topic: true,
            type: true,
            status: true,
            durationMinutes: true,
            totalMarks: true,
            subject: {
              select: {
                id: true,
                name: true,
                colorHex: true,
              },
            },
            attempts: {
              where: { studentId },
              take: 1,
              select: {
                id: true,
                status: true,
                startedAt: true,
                endsAt: true,
                submittedAt: true,
                score: true,
                gradedAt: true,
                teacherFeedback: true,
                _count: {
                  select: { writtenImages: true },
                },
              },
            },
          },
        },
      },
    });

    return assignments.map((item) => {
      const attempt = item.exam.attempts[0] ?? null;
      return {
        assignmentId: item.id,
        assignedAt: item.assignedAt,
        dueAt: item.dueAt,
        exam: {
          id: item.exam.id,
          title: item.exam.title,
          topic: item.exam.topic,
          type: item.exam.type,
          status: item.exam.status,
          durationMinutes: item.exam.durationMinutes,
          totalMarks: item.exam.totalMarks,
          subject: item.exam.subject,
        },
        attempt: attempt
          ? {
              id: attempt.id,
              status: attempt.status,
              startedAt: attempt.startedAt,
              endsAt: attempt.endsAt,
              submittedAt: attempt.submittedAt,
              score: attempt.score,
              gradedAt: attempt.gradedAt,
              teacherFeedback: attempt.teacherFeedback,
              pageCount: attempt._count.writtenImages,
            }
          : null,
      };
    });
  },
);
