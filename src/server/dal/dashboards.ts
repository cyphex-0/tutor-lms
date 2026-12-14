import "server-only";
import type { AttemptStatus, ExamType, NotificationType } from "@prisma/client";
import { cache } from "react";
import { getLocalDateString } from "@/lib/date-utils";
import { prisma } from "@/lib/prisma";
import { requireStudent, requireTeacher } from "@/server/dal/auth-guards";
import { sweepExpiredAttempts } from "@/server/dal/exam-finalizer";
import {
  getStudentTeachers,
  type StudentTeacherLinkItem,
} from "@/server/dal/roster";
import { parseUtcDateString } from "@/server/validators/checklists";

export interface DashboardNotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  metadata: {
    examId?: string;
    attemptId?: string;
    studentId?: string;
  } | null;
  isRead: boolean;
  createdAt: Date;
}

export interface PendingCqGradingItem {
  attemptId: string;
  examId: string;
  examTitle: string;
  subjectName: string;
  subjectColorHex: string;
  studentId: string;
  studentName: string;
  status: AttemptStatus;
  submittedAt: Date | null;
  pageCount: number;
}

export interface TeacherDashboardSummary {
  teacherName: string;
  teacherCode: string | null;
  activeStudentsCount: number;
  pendingRequestsCount: number;
  publishedExamsCount: number;
  todayChecklistTotalItems: number;
  todayChecklistCompletedItems: number;
  todayChecklistCompletionPct: number | null;
  pendingCqGradingCount: number;
  pendingCqGradings: PendingCqGradingItem[];
  unreadNotificationsCount: number;
  unreadMissedSubmissionsCount: number;
  notifications: DashboardNotificationItem[];
  missedSubmissionAlerts: DashboardNotificationItem[];
  recentStudents: Array<{
    studentId: string;
    name: string;
    isManagedCodeAccount: boolean;
    subjectCount: number;
  }>;
}

function parseNotificationMetadata(
  raw: unknown,
): DashboardNotificationItem["metadata"] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  return {
    examId: typeof record.examId === "string" ? record.examId : undefined,
    attemptId:
      typeof record.attemptId === "string" ? record.attemptId : undefined,
    studentId:
      typeof record.studentId === "string" ? record.studentId : undefined,
  };
}

/**
 * Aggregated Teacher Dashboard DAL.
 * Runs lazy expired-attempt sweep first, then executes parallel `Promise.all` queries.
 */
export const getTeacherDashboardSummary = cache(
  async (): Promise<TeacherDashboardSummary> => {
    const { teacherId, user } = await requireTeacher();

    await sweepExpiredAttempts({ teacherId, limit: 50 });

    const todayDate =
      parseUtcDateString(getLocalDateString()) ?? new Date(getLocalDateString());

    const [
      approvedLinks,
      pendingRequestsCount,
      publishedExamsCount,
      todayChecklists,
      pendingCqAttempts,
      pendingCqGradingCount,
      recentNotifications,
      unreadNotificationsCount,
      unreadMissedSubmissionsCount,
      missedAlerts,
    ] = await Promise.all([
      prisma.teacherStudent.findMany({
        where: { teacherId, status: "APPROVED" },
        orderBy: { createdAt: "desc" },
        select: {
          student: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          _count: {
            select: {
              assignedSubjects: true,
            },
          },
        },
      }),
      prisma.teacherStudent.count({
        where: { teacherId, status: "PENDING" },
      }),
      prisma.exam.count({
        where: { teacherId, status: "PUBLISHED" },
      }),
      prisma.dailyChecklist.findMany({
        where: {
          teacherId,
          date: todayDate,
        },
        select: {
          items: {
            select: {
              isCompleted: true,
            },
          },
        },
      }),
      prisma.examAttempt.findMany({
        where: {
          teacherId,
          status: { in: ["SUBMITTED", "AUTO_SUBMITTED"] },
          gradedAt: null,
          exam: { type: "WRITTEN_CQ" },
        },
        orderBy: [{ submittedAt: "asc" }, { startedAt: "asc" }],
        take: 6,
        select: {
          id: true,
          examId: true,
          studentId: true,
          status: true,
          submittedAt: true,
          exam: {
            select: {
              title: true,
              subject: {
                select: {
                  name: true,
                  colorHex: true,
                },
              },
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
      }),
      prisma.examAttempt.count({
        where: {
          teacherId,
          status: { in: ["SUBMITTED", "AUTO_SUBMITTED"] },
          gradedAt: null,
          exam: { type: "WRITTEN_CQ" },
        },
      }),
      prisma.notification.findMany({
        where: { userId: teacherId },
        orderBy: [{ isRead: "asc" }, { createdAt: "desc" }],
        take: 15,
        select: {
          id: true,
          type: true,
          title: true,
          message: true,
          metadata: true,
          isRead: true,
          createdAt: true,
        },
      }),
      prisma.notification.count({
        where: { userId: teacherId, isRead: false },
      }),
      prisma.notification.count({
        where: {
          userId: teacherId,
          type: "MISSED_SUBMISSION",
          isRead: false,
        },
      }),
      prisma.notification.findMany({
        where: {
          userId: teacherId,
          type: "MISSED_SUBMISSION",
        },
        orderBy: [{ isRead: "asc" }, { createdAt: "desc" }],
        take: 6,
        select: {
          id: true,
          type: true,
          title: true,
          message: true,
          metadata: true,
          isRead: true,
          createdAt: true,
        },
      }),
    ]);

    let todayChecklistTotalItems = 0;
    let todayChecklistCompletedItems = 0;
    for (const checklist of todayChecklists) {
      for (const item of checklist.items) {
        todayChecklistTotalItems += 1;
        if (item.isCompleted) {
          todayChecklistCompletedItems += 1;
        }
      }
    }

    const todayChecklistCompletionPct =
      todayChecklistTotalItems > 0
        ? Math.round(
            (todayChecklistCompletedItems / todayChecklistTotalItems) * 100,
          )
        : null;

    return {
      teacherName: user.name ?? "Teacher",
      teacherCode: user.teacherCode,
      activeStudentsCount: approvedLinks.length,
      pendingRequestsCount,
      publishedExamsCount,
      todayChecklistTotalItems,
      todayChecklistCompletedItems,
      todayChecklistCompletionPct,
      pendingCqGradingCount,
      pendingCqGradings: pendingCqAttempts.map((attempt) => ({
        attemptId: attempt.id,
        examId: attempt.examId,
        examTitle: attempt.exam.title,
        subjectName: attempt.exam.subject.name,
        subjectColorHex: attempt.exam.subject.colorHex,
        studentId: attempt.studentId,
        studentName: attempt.student.name,
        status: attempt.status,
        submittedAt: attempt.submittedAt,
        pageCount: attempt._count.writtenImages,
      })),
      unreadNotificationsCount,
      unreadMissedSubmissionsCount,
      notifications: recentNotifications.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        message: n.message,
        metadata: parseNotificationMetadata(n.metadata),
        isRead: n.isRead,
        createdAt: n.createdAt,
      })),
      missedSubmissionAlerts: missedAlerts.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        message: n.message,
        metadata: parseNotificationMetadata(n.metadata),
        isRead: n.isRead,
        createdAt: n.createdAt,
      })),
      recentStudents: approvedLinks.slice(0, 5).map((link) => ({
        studentId: link.student.id,
        name: link.student.name,
        isManagedCodeAccount: link.student.email === null,
        subjectCount: link._count.assignedSubjects,
      })),
    };
  },
);

export interface StudentTodaySubjectProgress {
  checklistId: string;
  subjectId: string;
  subjectName: string;
  subjectColorHex: string;
  totalItems: number;
  completedItems: number;
}

export interface StudentDashboardExamItem {
  examId: string;
  title: string;
  topic: string | null;
  type: ExamType;
  durationMinutes: number;
  totalMarks: number;
  subjectName: string;
  subjectColorHex: string;
  teacherName: string;
  attemptStatus: AttemptStatus | null;
  endsAt: Date | null;
  availableUntil: Date | null;
}

export interface StudentRecentResultItem {
  attemptId: string;
  examId: string;
  title: string;
  type: ExamType;
  subjectName: string;
  subjectColorHex: string;
  status: AttemptStatus;
  score: number | null;
  totalMarks: number;
  gradedAt: Date | null;
  submittedAt: Date | null;
  teacherFeedback: string | null;
}

export interface StudentDashboardSummary {
  studentName: string;
  approvedTeachers: StudentTeacherLinkItem[];
  pendingTeachersCount: number;
  activeTeacher: StudentTeacherLinkItem | null;
  todayTotalItems: number;
  todayCompletedItems: number;
  todaySubjectProgress: StudentTodaySubjectProgress[];
  activeAndUpcomingExams: StudentDashboardExamItem[];
  recentResults: StudentRecentResultItem[];
  unreadNotificationsCount: number;
  notifications: DashboardNotificationItem[];
}

/**
 * Lightweight notification feed for top-bar Notification Bell in layouts.
 */
export const getUserNotificationsSummary = cache(
  async (
    userId: string,
  ): Promise<{
    unreadCount: number;
    items: DashboardNotificationItem[];
  }> => {
    const [items, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId },
        orderBy: [{ isRead: "asc" }, { createdAt: "desc" }],
        take: 12,
        select: {
          id: true,
          type: true,
          title: true,
          message: true,
          metadata: true,
          isRead: true,
          createdAt: true,
        },
      }),
      prisma.notification.count({
        where: { userId, isRead: false },
      }),
    ]);

    return {
      unreadCount,
      items: items.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        message: n.message,
        metadata: parseNotificationMetadata(n.metadata),
        isRead: n.isRead,
        createdAt: n.createdAt,
      })),
    };
  },
);

/**
 * Aggregated Student Dashboard DAL.
 * Preserves multi-teacher filtering (`activeTeacherId`) and executes parallel queries.
 */
export const getStudentDashboardSummary = cache(
  async (activeTeacherId?: string): Promise<StudentDashboardSummary> => {
    const { studentId, user } = await requireStudent();

    const [{ approved: approvedTeachers, pending: pendingTeachers }] =
      await Promise.all([
        getStudentTeachers(),
        sweepExpiredAttempts({ studentId, limit: 50 }),
      ]);

    const activeTeacher =
      (activeTeacherId
        ? approvedTeachers.find((t) => t.teacher.id === activeTeacherId)
        : undefined) ??
      approvedTeachers[0] ??
      null;

    const todayDate =
      parseUtcDateString(getLocalDateString()) ?? new Date(getLocalDateString());
    const now = new Date();
    const teacherScope = activeTeacher
      ? { teacherId: activeTeacher.teacher.id }
      : {};

    const [
      todayChecklists,
      assignments,
      recentAttempts,
      recentNotifications,
      unreadNotificationsCount,
    ] = await Promise.all([
      prisma.dailyChecklist.findMany({
        where: {
          studentId,
          date: todayDate,
          ...teacherScope,
        },
        orderBy: {
          subject: { name: "asc" },
        },
        select: {
          id: true,
          subject: {
            select: {
              id: true,
              name: true,
              colorHex: true,
            },
          },
          items: {
            select: {
              isCompleted: true,
            },
          },
        },
      }),
      prisma.examAssignment.findMany({
        where: {
          studentId,
          exam: {
            status: "PUBLISHED",
            ...teacherScope,
          },
        },
        orderBy: { assignedAt: "desc" },
        select: {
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
                  name: true,
                  colorHex: true,
                },
              },
              teacher: {
                select: {
                  name: true,
                },
              },
              attempts: {
                where: { studentId },
                select: {
                  status: true,
                  endsAt: true,
                },
                take: 1,
              },
            },
          },
        },
      }),
      prisma.examAttempt.findMany({
        where: {
          studentId,
          status: { not: "IN_PROGRESS" },
          ...teacherScope,
        },
        orderBy: [{ submittedAt: "desc" }, { startedAt: "desc" }],
        take: 5,
        select: {
          id: true,
          examId: true,
          status: true,
          score: true,
          gradedAt: true,
          submittedAt: true,
          teacherFeedback: true,
          exam: {
            select: {
              title: true,
              type: true,
              totalMarks: true,
              subject: {
                select: {
                  name: true,
                  colorHex: true,
                },
              },
            },
          },
        },
      }),
      prisma.notification.findMany({
        where: { userId: studentId },
        orderBy: [{ isRead: "asc" }, { createdAt: "desc" }],
        take: 10,
        select: {
          id: true,
          type: true,
          title: true,
          message: true,
          metadata: true,
          isRead: true,
          createdAt: true,
        },
      }),
      prisma.notification.count({
        where: { userId: studentId, isRead: false },
      }),
    ]);

    let todayTotalItems = 0;
    let todayCompletedItems = 0;
    const todaySubjectProgress: StudentTodaySubjectProgress[] =
      todayChecklists.map((cl) => {
        const total = cl.items.length;
        const completed = cl.items.filter((item) => item.isCompleted).length;
        todayTotalItems += total;
        todayCompletedItems += completed;
        return {
          checklistId: cl.id,
          subjectId: cl.subject.id,
          subjectName: cl.subject.name,
          subjectColorHex: cl.subject.colorHex,
          totalItems: total,
          completedItems: completed,
        };
      });

    const activeAndUpcomingExams: StudentDashboardExamItem[] = [];
    for (const assignment of assignments) {
      const exam = assignment.exam;
      const attempt = exam.attempts[0] ?? null;

      if (attempt && attempt.status !== "IN_PROGRESS") {
        continue;
      }

      if (
        !attempt &&
        exam.availableUntil &&
        exam.availableUntil.getTime() < now.getTime()
      ) {
        continue;
      }

      activeAndUpcomingExams.push({
        examId: exam.id,
        title: exam.title,
        topic: exam.topic,
        type: exam.type,
        durationMinutes: exam.durationMinutes,
        totalMarks: exam.totalMarks,
        subjectName: exam.subject.name,
        subjectColorHex: exam.subject.colorHex,
        teacherName: exam.teacher.name,
        attemptStatus: attempt?.status ?? null,
        endsAt: attempt?.endsAt ?? null,
        availableUntil: exam.availableUntil,
      });
    }

    // Sort IN_PROGRESS first, then earliest availableUntil
    activeAndUpcomingExams.sort((a, b) => {
      if (a.attemptStatus === "IN_PROGRESS" && b.attemptStatus !== "IN_PROGRESS")
        return -1;
      if (b.attemptStatus === "IN_PROGRESS" && a.attemptStatus !== "IN_PROGRESS")
        return 1;
      return 0;
    });

    return {
      studentName: user.name ?? "Student",
      approvedTeachers,
      pendingTeachersCount: pendingTeachers.length,
      activeTeacher,
      todayTotalItems,
      todayCompletedItems,
      todaySubjectProgress,
      activeAndUpcomingExams: activeAndUpcomingExams.slice(0, 6),
      recentResults: recentAttempts.map((attempt) => ({
        attemptId: attempt.id,
        examId: attempt.examId,
        title: attempt.exam.title,
        type: attempt.exam.type,
        subjectName: attempt.exam.subject.name,
        subjectColorHex: attempt.exam.subject.colorHex,
        status: attempt.status,
        score: attempt.score,
        totalMarks: attempt.exam.totalMarks,
        gradedAt: attempt.gradedAt,
        submittedAt: attempt.submittedAt,
        teacherFeedback: attempt.teacherFeedback,
      })),
      unreadNotificationsCount,
      notifications: recentNotifications.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        message: n.message,
        metadata: parseNotificationMetadata(n.metadata),
        isRead: n.isRead,
        createdAt: n.createdAt,
      })),
    };
  },
);
