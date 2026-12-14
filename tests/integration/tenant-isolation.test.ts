import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockPrisma } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockPrisma: {
    teacherStudent: {
      findFirst: vi.fn(),
    },
    subject: {
      count: vi.fn(),
    },
    checklistItem: {
      findUnique: vi.fn(),
    },
    examAttempt: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
    },
  },
}));

vi.mock("@/lib/auth", () => ({
  auth: mockAuth,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: mockPrisma,
}));

import {
  assertTeacherHasStudent,
  ForbiddenError,
  requireStudent,
  requireTeacher,
  UnauthorizedError,
} from "@/server/dal/auth-guards";
import { toggleChecklistItemForStudent } from "@/server/dal/checklists";
import { getActiveMcqAttempt } from "@/server/dal/mcq-exams";
import { assertTeacherOwnsSubjects } from "@/server/dal/subjects";

const TEACHER_A = "cm00000000000000000000011";
const TEACHER_B = "cm00000000000000000000012";
const STUDENT_A = "cm00000000000000000000021";
const STUDENT_B = "cm00000000000000000000022";
const SUBJECT_A = "cm00000000000000000000031";
const ITEM_A = "cm00000000000000000000041";
const EXAM_A = "cm00000000000000000000051";

describe("Multi-Tenant Isolation DAL Guards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.examAttempt.findMany.mockResolvedValue([]);
  });

  it("rejects unauthenticated callers with UnauthorizedError (401)", async () => {
    mockAuth.mockResolvedValue(null);
    await expect(requireTeacher()).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(requireStudent()).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("rejects cross-role callers with ForbiddenError (403)", async () => {
    mockAuth.mockResolvedValue({
      user: {
        id: STUDENT_A,
        role: "STUDENT",
        teacherCode: null,
      },
    });
    await expect(requireTeacher()).rejects.toBeInstanceOf(ForbiddenError);

    mockAuth.mockResolvedValue({
      user: {
        id: TEACHER_A,
        role: "TEACHER",
        teacherCode: "TCH-4829",
      },
    });
    await expect(requireStudent()).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("prevents Teacher B from accessing Teacher A's student", async () => {
    mockPrisma.teacherStudent.findFirst.mockResolvedValue(null);

    await expect(
      assertTeacherHasStudent(TEACHER_B, STUDENT_A),
    ).rejects.toBeInstanceOf(ForbiddenError);

    expect(mockPrisma.teacherStudent.findFirst).toHaveBeenCalledWith({
      where: {
        teacherId: TEACHER_B,
        studentId: STUDENT_A,
        status: "APPROVED",
      },
      select: { id: true },
    });
  });

  it("prevents Teacher B from referencing Teacher A's subjects", async () => {
    mockPrisma.subject.count.mockResolvedValue(0);

    await expect(
      assertTeacherOwnsSubjects(TEACHER_B, [SUBJECT_A]),
    ).rejects.toBeInstanceOf(ForbiddenError);

    expect(mockPrisma.subject.count).toHaveBeenCalledWith({
      where: {
        id: { in: [SUBJECT_A] },
        teacherId: TEACHER_B,
      },
    });
  });

  it("prevents Student B from toggling Student A's checklist item", async () => {
    mockPrisma.checklistItem.findUnique.mockResolvedValue({
      id: ITEM_A,
      checklist: {
        studentId: STUDENT_A,
        teacherId: TEACHER_A,
      },
    });

    await expect(
      toggleChecklistItemForStudent(STUDENT_B, ITEM_A, true),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("prevents Student B from loading Student A's active MCQ attempt and strips answer keys", async () => {
    mockAuth.mockResolvedValue({
      user: {
        id: STUDENT_B,
        role: "STUDENT",
        teacherCode: null,
      },
    });
    mockPrisma.examAttempt.findFirst.mockResolvedValue(null);

    const denied = await getActiveMcqAttempt(EXAM_A);
    expect(denied).toBeNull();

    // Verify Prisma select never asks for correctOptionIndex, explanation, or isCorrect
    const callArgs = mockPrisma.examAttempt.findFirst.mock.calls[0]?.[0];
    const serializedSelect = JSON.stringify(callArgs?.select ?? {});
    expect(serializedSelect).not.toContain("correctOptionIndex");
    expect(serializedSelect).not.toContain("isCorrect");
    expect(serializedSelect).not.toContain("explanation");
  });
});
