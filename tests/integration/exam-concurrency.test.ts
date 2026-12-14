import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";

const {
  mockAuth,
  mockRevalidatePath,
  mockPrisma,
  mockEnv,
  mockListR2ObjectsOlderThan,
  mockDeleteR2Object,
} = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockRevalidatePath: vi.fn(),
  mockEnv: {
    CRON_SECRET: "test-cron-secret-with-at-least-32-chars",
  },
  mockListR2ObjectsOlderThan: vi.fn(),
  mockDeleteR2Object: vi.fn(),
  mockPrisma: {
    examAttempt: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      updateMany: vi.fn(),
      update: vi.fn(),
    },
    mcqQuestion: {
      findFirst: vi.fn(),
    },
    mcqAnswer: {
      create: vi.fn(),
      findMany: vi.fn(),
    },
    notification: {
      create: vi.fn(),
    },
    taskProofImage: {
      findMany: vi.fn(),
    },
    writtenSubmissionImage: {
      findMany: vi.fn(),
    },
    exam: {
      findMany: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock("@/lib/auth", () => ({
  auth: mockAuth,
}));

vi.mock("next/cache", () => ({
  revalidatePath: mockRevalidatePath,
}));

vi.mock("@/lib/env", () => ({
  env: mockEnv,
}));

vi.mock("@/lib/r2", () => ({
  listR2ObjectsOlderThan: mockListR2ObjectsOlderThan,
  deleteR2Object: mockDeleteR2Object,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: mockPrisma,
}));

import { GET as cleanupR2Get, POST as cleanupR2Post } from "@/app/api/cron/cleanup-r2/route";
import {
  GET as expireAttemptsGet,
  POST as expireAttemptsPost,
} from "@/app/api/cron/expire-attempts/route";
import { lockMcqAnswer } from "@/server/actions/mcq-exams";
import { finalizeExpiredAttempt } from "@/server/dal/exam-finalizer";

const ATTEMPT_ID = "cm00000000000000000000101";
const EXAM_ID = "cm00000000000000000000102";
const QUESTION_ID = "cm00000000000000000000103";
const STUDENT_ID = "cm00000000000000000000104";
const TEACHER_ID = "cm00000000000000000000105";

describe("Exam Concurrency & Idempotency", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enforces single-select lock on concurrent lockMcqAnswer calls via P2002", async () => {
    mockAuth.mockResolvedValue({
      user: {
        id: STUDENT_ID,
        role: "STUDENT",
        teacherCode: null,
      },
    });

    mockPrisma.examAttempt.findFirst.mockResolvedValue({
      id: ATTEMPT_ID,
      examId: EXAM_ID,
      status: "IN_PROGRESS",
      endsAt: new Date(Date.now() + 60_000),
      exam: {
        type: "MCQ",
        status: "PUBLISHED",
      },
    });

    mockPrisma.mcqQuestion.findFirst.mockResolvedValue({
      id: QUESTION_ID,
      correctOptionIndex: 2,
    });

    let createdOnce = false;
    mockPrisma.mcqAnswer.create.mockImplementation(async () => {
      if (!createdOnce) {
        createdOnce = true;
        return { id: "ans-1" };
      }
      throw new Prisma.PrismaClientKnownRequestError(
        "Unique constraint failed on the fields: (`attemptId`,`questionId`)",
        { code: "P2002", clientVersion: "6.19.3" },
      );
    });

    const [first, second] = await Promise.all([
      lockMcqAnswer({
        attemptId: ATTEMPT_ID,
        questionId: QUESTION_ID,
        selectedOptionIndex: 2,
      }),
      lockMcqAnswer({
        attemptId: ATTEMPT_ID,
        questionId: QUESTION_ID,
        selectedOptionIndex: 1,
      }),
    ]);

    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.data).toEqual({
        questionId: QUESTION_ID,
        selectedOptionIndex: 2,
        locked: true,
      });
      // Ensure isCorrect is never returned
      expect("isCorrect" in first.data).toBe(false);
    }

    expect(second.ok).toBe(false);
    if (!second.ok) {
      expect(second.code).toBe("ALREADY_LOCKED");
    }
  });

  it("finalizes expired WRITTEN_CQ attempt idempotently with exactly one MISSED_SUBMISSION alert", async () => {
    let claimedByWorker = false;
    let notificationsCreated = 0;

    mockPrisma.$transaction.mockImplementation(async (fn) => {
      const tx = {
        examAttempt: {
          updateMany: vi.fn(async () => {
            if (!claimedByWorker) {
              claimedByWorker = true;
              return { count: 1 };
            }
            return { count: 0 };
          }),
          findUnique: vi.fn(async () => ({
            id: ATTEMPT_ID,
            teacherId: TEACHER_ID,
            endsAt: new Date("2026-12-15T10:00:00.000Z"),
            exam: {
              id: EXAM_ID,
              title: "Physics CQ 1",
              type: "WRITTEN_CQ",
              totalMarks: 50,
            },
            student: {
              id: STUDENT_ID,
              name: "Arafat Hossain",
            },
            _count: {
              writtenImages: 0,
            },
          })),
          update: vi.fn(async () => ({ id: ATTEMPT_ID, status: "MISSED" })),
        },
        notification: {
          create: vi.fn(async () => {
            notificationsCreated += 1;
            return { id: `notif-${notificationsCreated}` };
          }),
        },
      };
      return fn(tx);
    });

    const [res1, res2] = await Promise.all([
      finalizeExpiredAttempt(ATTEMPT_ID, {
        now: new Date("2026-12-15T10:05:00.000Z"),
      }),
      finalizeExpiredAttempt(ATTEMPT_ID, {
        now: new Date("2026-12-15T10:05:00.000Z"),
      }),
    ]);

    expect(res1).toEqual({ finalized: true, status: "MISSED" });
    expect(res2).toEqual({ finalized: false, status: null });
    expect(notificationsCreated).toBe(1);
  });
});

describe("Cron Endpoint Security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.examAttempt.findMany.mockResolvedValue([]);
    mockListR2ObjectsOlderThan.mockResolvedValue([]);
  });

  it("returns 401 when Authorization header is missing or invalid", async () => {
    const reqNoAuth = new Request("http://localhost:3000/api/cron/expire-attempts", {
      method: "POST",
    });
    expect((await expireAttemptsPost(reqNoAuth)).status).toBe(401);
    expect((await expireAttemptsGet(reqNoAuth)).status).toBe(401);

    const reqBadAuth = new Request("http://localhost:3000/api/cron/cleanup-r2", {
      method: "GET",
      headers: { authorization: "Bearer wrong-secret" },
    });
    expect((await cleanupR2Post(reqBadAuth)).status).toBe(401);
    expect((await cleanupR2Get(reqBadAuth)).status).toBe(401);
  });

  it("returns 200 when valid Bearer CRON_SECRET is provided", async () => {
    const authHeaders = {
      authorization: `Bearer ${mockEnv.CRON_SECRET}`,
    };

    const expireRes = await expireAttemptsGet(
      new Request("http://localhost:3000/api/cron/expire-attempts", {
        method: "GET",
        headers: authHeaders,
      }),
    );
    expect(expireRes.status).toBe(200);
    const expireBody = (await expireRes.json()) as { ok: boolean };
    expect(expireBody.ok).toBe(true);

    const cleanupRes = await cleanupR2Get(
      new Request("http://localhost:3000/api/cron/cleanup-r2", {
        method: "GET",
        headers: authHeaders,
      }),
    );
    expect(cleanupRes.status).toBe(200);
    const cleanupBody = (await cleanupRes.json()) as { ok: boolean; scanned: number };
    expect(cleanupBody.ok).toBe(true);
    expect(cleanupBody.scanned).toBe(0);
  });
});
