import "server-only";
import type { AttemptStatus } from "@prisma/client";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { requireStudent, requireTeacher } from "@/server/dal/auth-guards";
import {
  type McqGradedResult,
  type McqQuestionReviewItem,
  sweepExpiredAttempts,
} from "@/server/dal/exam-finalizer";

export interface ActiveMcqQuestion {
  id: string;
  sortOrder: number;
  questionText: string;
  options: string[];
  marks: number;
  selectedOptionIndex: number | null;
  locked: boolean;
}

export interface ActiveMcqAttemptData {
  attemptId: string;
  status: "IN_PROGRESS";
  startedAt: Date;
  endsAt: Date;
  exam: {
    id: string;
    title: string;
    topic: string | null;
    instructions: string | null;
    durationMinutes: number;
    totalMarks: number;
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
  answeredCount: number;
  totalQuestions: number;
  questions: ActiveMcqQuestion[];
}

/**
 * Student DAL: loads an active `IN_PROGRESS` MCQ attempt.
 *
 * SECURITY: Uses an explicit Prisma `select` that NEVER includes
 * `correctOptionIndex`, `explanation`, or `isCorrect` while `status === "IN_PROGRESS"`.
 */
export const getActiveMcqAttempt = cache(
  async (examId: string): Promise<ActiveMcqAttemptData | null> => {
    const { studentId } = await requireStudent();

    await sweepExpiredAttempts({ studentId, examId });

    const attempt = await prisma.examAttempt.findFirst({
      where: {
        examId,
        studentId,
        status: "IN_PROGRESS",
        exam: {
          type: "MCQ",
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
        status: true,
        startedAt: true,
        endsAt: true,
        exam: {
          select: {
            id: true,
            title: true,
            topic: true,
            instructions: true,
            durationMinutes: true,
            totalMarks: true,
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
            mcqQuestions: {
              orderBy: { sortOrder: "asc" },
              select: {
                id: true,
                sortOrder: true,
                questionText: true,
                options: true,
                marks: true,
              },
            },
          },
        },
        mcqAnswers: {
          select: {
            questionId: true,
            selectedOptionIndex: true,
          },
        },
      },
    });

    if (!attempt || attempt.status !== "IN_PROGRESS") {
      return null;
    }

    const answerMap = new Map(
      attempt.mcqAnswers.map((a) => [a.questionId, a.selectedOptionIndex]),
    );

    const questions: ActiveMcqQuestion[] = attempt.exam.mcqQuestions.map((q) => {
      const selected = answerMap.get(q.id);
      return {
        id: q.id,
        sortOrder: q.sortOrder,
        questionText: q.questionText,
        options: q.options,
        marks: q.marks,
        selectedOptionIndex: selected ?? null,
        locked: selected !== undefined,
      };
    });

    return {
      attemptId: attempt.id,
      status: "IN_PROGRESS",
      startedAt: attempt.startedAt,
      endsAt: attempt.endsAt,
      exam: {
        id: attempt.exam.id,
        title: attempt.exam.title,
        topic: attempt.exam.topic,
        instructions: attempt.exam.instructions,
        durationMinutes: attempt.exam.durationMinutes,
        totalMarks: attempt.exam.totalMarks,
        subject: attempt.exam.subject,
        teacher: attempt.exam.teacher,
      },
      answeredCount: attempt.mcqAnswers.length,
      totalQuestions: questions.length,
      questions,
    };
  },
);

/**
 * Student DAL: loads the graded MCQ result & answer-key review ONLY after
 * the attempt is no longer `IN_PROGRESS`.
 */
export const getMcqAttemptResult = cache(
  async (examId: string): Promise<McqGradedResult | null> => {
    const { studentId } = await requireStudent();

    await sweepExpiredAttempts({ studentId, examId });

    const attempt = await prisma.examAttempt.findFirst({
      where: {
        examId,
        studentId,
        status: { not: "IN_PROGRESS" },
        exam: {
          type: "MCQ",
          status: "PUBLISHED",
          assignments: {
            some: { studentId },
          },
        },
      },
      select: {
        id: true,
        status: true,
        score: true,
        startedAt: true,
        endsAt: true,
        submittedAt: true,
        gradedAt: true,
        exam: {
          select: {
            id: true,
            title: true,
            topic: true,
            totalMarks: true,
            mcqQuestions: {
              orderBy: { sortOrder: "asc" },
              select: {
                id: true,
                sortOrder: true,
                questionText: true,
                options: true,
                correctOptionIndex: true,
                marks: true,
                explanation: true,
              },
            },
          },
        },
        mcqAnswers: {
          select: {
            questionId: true,
            selectedOptionIndex: true,
            isCorrect: true,
          },
        },
      },
    });

    if (!attempt) {
      return null;
    }

    const answerMap = new Map(
      attempt.mcqAnswers.map((a) => [a.questionId, a]),
    );

    let correctCount = 0;
    let wrongCount = 0;
    let unansweredCount = 0;

    const questions: McqQuestionReviewItem[] = attempt.exam.mcqQuestions.map(
      (q) => {
        const answer = answerMap.get(q.id);
        if (!answer) {
          unansweredCount += 1;
          return {
            id: q.id,
            sortOrder: q.sortOrder,
            questionText: q.questionText,
            options: q.options,
            correctOptionIndex: q.correctOptionIndex,
            marks: q.marks,
            explanation: q.explanation,
            selectedOptionIndex: null,
            isCorrect: false,
          };
        }

        if (answer.isCorrect) {
          correctCount += 1;
        } else {
          wrongCount += 1;
        }

        return {
          id: q.id,
          sortOrder: q.sortOrder,
          questionText: q.questionText,
          options: q.options,
          correctOptionIndex: q.correctOptionIndex,
          marks: q.marks,
          explanation: q.explanation,
          selectedOptionIndex: answer.selectedOptionIndex,
          isCorrect: answer.isCorrect,
        };
      },
    );

    const score = attempt.score ?? 0;
    const totalMarks = attempt.exam.totalMarks;
    const percentage =
      totalMarks > 0 ? Math.round((score / totalMarks) * 1000) / 10 : 0;

    return {
      attemptId: attempt.id,
      examId: attempt.exam.id,
      examTitle: attempt.exam.title,
      examTopic: attempt.exam.topic,
      status: attempt.status,
      score,
      totalMarks,
      percentage,
      correctCount,
      wrongCount,
      unansweredCount,
      totalQuestions: questions.length,
      startedAt: attempt.startedAt,
      endsAt: attempt.endsAt,
      submittedAt: attempt.submittedAt,
      gradedAt: attempt.gradedAt,
      questions,
    };
  },
);

export interface TeacherMcqScoreboardRow {
  studentId: string;
  studentName: string;
  studentEmail: string | null;
  attemptId: string | null;
  status: AttemptStatus | "NOT_STARTED";
  score: number | null;
  percentage: number | null;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  timeTakenSeconds: number | null;
  startedAt: Date | null;
  submittedAt: Date | null;
  gradedAt: Date | null;
}

export interface TeacherMcqQuestionStat {
  id: string;
  sortOrder: number;
  questionText: string;
  options: string[];
  correctOptionIndex: number;
  marks: number;
  explanation: string | null;
  answeredCount: number;
  correctCount: number;
  wrongCount: number;
  accuracyPercent: number;
}

export interface TeacherMcqAnalyticsData {
  exam: {
    id: string;
    title: string;
    topic: string | null;
    durationMinutes: number;
    totalMarks: number;
    status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
    createdAt: Date;
    subject: {
      id: string;
      name: string;
      colorHex: string;
    };
  };
  summary: {
    totalAssigned: number;
    completedCount: number;
    inProgressCount: number;
    notStartedCount: number;
    missedCount: number;
    completionRate: number;
    averageScore: number | null;
    highestScore: number | null;
    lowestScore: number | null;
    averageTimeSeconds: number | null;
    totalQuestions: number;
  };
  scoreboard: TeacherMcqScoreboardRow[];
  questionBreakdown: TeacherMcqQuestionStat[];
}

/**
 * Teacher DAL: computes summary scores, completion rate, student scoreboard,
 * and per-question accuracy % for an MCQ exam. Runs lazy sweep first.
 */
export const getTeacherMcqAnalytics = cache(
  async (examId: string): Promise<TeacherMcqAnalyticsData | null> => {
    const { teacherId } = await requireTeacher();

    await sweepExpiredAttempts({ teacherId, examId });

    const exam = await prisma.exam.findFirst({
      where: {
        id: examId,
        teacherId,
        type: "MCQ",
      },
      select: {
        id: true,
        title: true,
        topic: true,
        durationMinutes: true,
        totalMarks: true,
        status: true,
        createdAt: true,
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
            student: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
        mcqQuestions: {
          orderBy: { sortOrder: "asc" },
          select: {
            id: true,
            sortOrder: true,
            questionText: true,
            options: true,
            correctOptionIndex: true,
            marks: true,
            explanation: true,
          },
        },
        attempts: {
          select: {
            id: true,
            studentId: true,
            status: true,
            score: true,
            startedAt: true,
            submittedAt: true,
            gradedAt: true,
            mcqAnswers: {
              select: {
                questionId: true,
                isCorrect: true,
              },
            },
          },
        },
      },
    });

    if (!exam) {
      return null;
    }

    const totalQuestions = exam.mcqQuestions.length;
    const attemptByStudentId = new Map(
      exam.attempts.map((a) => [a.studentId, a]),
    );

    let completedCount = 0;
    let inProgressCount = 0;
    let notStartedCount = 0;
    let missedCount = 0;

    const completedScores: number[] = [];
    const completedDurationsSeconds: number[] = [];

    const questionStatsMap = new Map<
      string,
      { answeredCount: number; correctCount: number; wrongCount: number }
    >(
      exam.mcqQuestions.map((q) => [
        q.id,
        { answeredCount: 0, correctCount: 0, wrongCount: 0 },
      ]),
    );

    const scoreboard: TeacherMcqScoreboardRow[] = exam.assignments.map(
      ({ student }) => {
        const attempt = attemptByStudentId.get(student.id);
        if (!attempt) {
          notStartedCount += 1;
          return {
            studentId: student.id,
            studentName: student.name,
            studentEmail: student.email,
            attemptId: null,
            status: "NOT_STARTED",
            score: null,
            percentage: null,
            correctCount: 0,
            wrongCount: 0,
            unansweredCount: totalQuestions,
            timeTakenSeconds: null,
            startedAt: null,
            submittedAt: null,
            gradedAt: null,
          };
        }

        if (attempt.status === "IN_PROGRESS") {
          inProgressCount += 1;
        } else if (attempt.status === "MISSED") {
          missedCount += 1;
        } else {
          completedCount += 1;
        }

        let correctCount = 0;
        let wrongCount = 0;
        for (const ans of attempt.mcqAnswers) {
          if (ans.isCorrect) {
            correctCount += 1;
          } else {
            wrongCount += 1;
          }

          if (
            attempt.status === "SUBMITTED" ||
            attempt.status === "AUTO_SUBMITTED"
          ) {
            const stat = questionStatsMap.get(ans.questionId);
            if (stat) {
              stat.answeredCount += 1;
              if (ans.isCorrect) {
                stat.correctCount += 1;
              } else {
                stat.wrongCount += 1;
              }
            }
          }
        }

        const unansweredCount = Math.max(
          0,
          totalQuestions - attempt.mcqAnswers.length,
        );

        let timeTakenSeconds: number | null = null;
        if (attempt.submittedAt) {
          timeTakenSeconds = Math.max(
            0,
            Math.round(
              (attempt.submittedAt.getTime() - attempt.startedAt.getTime()) /
                1000,
            ),
          );
          if (
            attempt.status === "SUBMITTED" ||
            attempt.status === "AUTO_SUBMITTED"
          ) {
            completedDurationsSeconds.push(timeTakenSeconds);
          }
        }

        const score = attempt.score;
        if (
          score !== null &&
          (attempt.status === "SUBMITTED" ||
            attempt.status === "AUTO_SUBMITTED")
        ) {
          completedScores.push(score);
        }

        const percentage =
          score !== null && exam.totalMarks > 0
            ? Math.round((score / exam.totalMarks) * 1000) / 10
            : null;

        return {
          studentId: student.id,
          studentName: student.name,
          studentEmail: student.email,
          attemptId: attempt.id,
          status: attempt.status,
          score,
          percentage,
          correctCount,
          wrongCount,
          unansweredCount,
          timeTakenSeconds,
          startedAt: attempt.startedAt,
          submittedAt: attempt.submittedAt,
          gradedAt: attempt.gradedAt,
        };
      },
    );

    scoreboard.sort((a, b) => {
      if (a.score !== null && b.score !== null) {
        return b.score - a.score;
      }
      if (a.score !== null) return -1;
      if (b.score !== null) return 1;
      return a.studentName.localeCompare(b.studentName);
    });

    const totalAssigned = exam.assignments.length;
    const completionRate =
      totalAssigned > 0
        ? Math.round((completedCount / totalAssigned) * 1000) / 10
        : 0;

    const averageScore =
      completedScores.length > 0
        ? Math.round(
            (completedScores.reduce((sum, s) => sum + s, 0) /
              completedScores.length) *
              100,
          ) / 100
        : null;
    const highestScore =
      completedScores.length > 0 ? Math.max(...completedScores) : null;
    const lowestScore =
      completedScores.length > 0 ? Math.min(...completedScores) : null;
    const averageTimeSeconds =
      completedDurationsSeconds.length > 0
        ? Math.round(
            completedDurationsSeconds.reduce((sum, s) => sum + s, 0) /
              completedDurationsSeconds.length,
          )
        : null;

    const questionBreakdown: TeacherMcqQuestionStat[] =
      exam.mcqQuestions.map((q) => {
        const stat = questionStatsMap.get(q.id) ?? {
          answeredCount: 0,
          correctCount: 0,
          wrongCount: 0,
        };
        const accuracyPercent =
          completedCount > 0
            ? Math.round((stat.correctCount / completedCount) * 1000) / 10
            : 0;

        return {
          id: q.id,
          sortOrder: q.sortOrder,
          questionText: q.questionText,
          options: q.options,
          correctOptionIndex: q.correctOptionIndex,
          marks: q.marks,
          explanation: q.explanation,
          answeredCount: stat.answeredCount,
          correctCount: stat.correctCount,
          wrongCount: stat.wrongCount,
          accuracyPercent,
        };
      });

    return {
      exam: {
        id: exam.id,
        title: exam.title,
        topic: exam.topic,
        durationMinutes: exam.durationMinutes,
        totalMarks: exam.totalMarks,
        status: exam.status,
        createdAt: exam.createdAt,
        subject: exam.subject,
      },
      summary: {
        totalAssigned,
        completedCount,
        inProgressCount,
        notStartedCount,
        missedCount,
        completionRate,
        averageScore,
        highestScore,
        lowestScore,
        averageTimeSeconds,
        totalQuestions,
      },
      scoreboard,
      questionBreakdown,
    };
  },
);
