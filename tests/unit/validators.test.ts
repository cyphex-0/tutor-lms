import { describe, expect, it } from "vitest";
import {
  normalizeName,
  onboardingRoleSchema,
  studentCodeLoginSchema,
} from "@/server/validators/auth";
import {
  dateStringSchema,
  formatUtcDateString,
  parseUtcDateString,
} from "@/server/validators/checklists";
import {
  formatZodPath,
  lockMcqAnswerSchema,
  MAX_MCQ_JSON_BYTES,
  mcqExamIngestionSchema,
  mcqQuestionInputSchema,
  parseMcqJsonString,
} from "@/server/validators/mcq-json";

const CUID_1 = "cm00000000000000000000001";
const CUID_2 = "cm00000000000000000000002";
const CUID_3 = "cm00000000000000000000003";

describe("Auth Validators", () => {
  it("accepts valid 8-digit student access code and trims whitespace", () => {
    const result = studentCodeLoginSchema.safeParse({
      name: "  Arafat Hossain ",
      accessCode: " 49208174 ",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe("Arafat Hossain");
      expect(result.data.accessCode).toBe("49208174");
    }
  });

  it("rejects non-8-digit or non-numeric access codes", () => {
    for (const badCode of ["1234567", "123456789", "4920817a", "TCH-4829", ""]) {
      const result = studentCodeLoginSchema.safeParse({
        name: "Arafat Hossain",
        accessCode: badCode,
      });
      expect(result.success).toBe(false);
    }
  });

  it("normalizes display names consistently", () => {
    expect(normalizeName("  Dr.   Tariq   Rahman  ")).toBe("dr. tariq rahman");
  });

  it("validates onboarding roles strictly", () => {
    expect(onboardingRoleSchema.safeParse({ role: "TEACHER" }).success).toBe(true);
    expect(onboardingRoleSchema.safeParse({ role: "STUDENT" }).success).toBe(true);
    expect(onboardingRoleSchema.safeParse({ role: "ADMIN" }).success).toBe(false);
  });
});

describe("Checklist Date Validators", () => {
  it("parses valid YYYY-MM-DD calendar dates into UTC midnight", () => {
    const parsed = parseUtcDateString("2026-12-15");
    expect(parsed).toBeInstanceOf(Date);
    expect(parsed?.toISOString()).toBe("2026-12-15T00:00:00.000Z");
    if (parsed) {
      expect(formatUtcDateString(parsed)).toBe("2026-12-15");
    }
  });

  it("rejects impossible calendar dates and malformed formats", () => {
    for (const invalid of ["2026-02-30", "2026-13-01", "15-12-2026", "2026/12/15", ""]) {
      expect(parseUtcDateString(invalid)).toBeNull();
      expect(dateStringSchema.safeParse(invalid).success).toBe(false);
    }
  });
});

describe("MCQ JSON Validators", () => {
  it("validates a complete MCQ exam ingestion payload and defaults marks to 1", () => {
    const payload = {
      subjectId: CUID_1,
      title: "Kinematics Quiz 1",
      topic: "Projectile Motion",
      durationMinutes: 20,
      studentIds: [CUID_2],
      questions: [
        {
          question: "What is the acceleration due to gravity near Earth's surface?",
          options: ["9.8 m/s²", "4.9 m/s²", "1.6 m/s²", "0 m/s²"],
          correctAnswerIndex: 0,
          explanation: "Standard g is approximately 9.8 m/s² downward.",
        },
      ],
    };

    const parsed = mcqExamIngestionSchema.safeParse(payload);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.questions[0]?.marks).toBe(1);
    }
  });

  it("rejects out-of-bounds correctAnswerIndex and duplicate options", () => {
    const badIndex = mcqQuestionInputSchema.safeParse({
      question: "Sample question text",
      options: ["A", "B", "C", "D"],
      correctAnswerIndex: 4,
    });
    expect(badIndex.success).toBe(false);

    const dupOptions = mcqQuestionInputSchema.safeParse({
      question: "Sample question text",
      options: ["Alpha", "alpha", "Beta", "Gamma"],
      correctAnswerIndex: 0,
    });
    expect(dupOptions.success).toBe(false);
    if (!dupOptions.success) {
      expect(dupOptions.error.issues[0]?.message).toContain("distinct");
    }
  });

  it("formats nested Zod paths cleanly", () => {
    expect(formatZodPath(["questions", 4, "correctAnswerIndex"])).toBe(
      "questions[4].correctAnswerIndex",
    );
    expect(formatZodPath([])).toBe("root");
  });

  it("enforces 512 KB JSON payload cap and reports syntax errors", () => {
    const oversized = "a".repeat(MAX_MCQ_JSON_BYTES + 1);
    const tooLarge = parseMcqJsonString(oversized);
    expect(tooLarge.ok).toBe(false);
    if (!tooLarge.ok) {
      expect(tooLarge.code).toBe("PAYLOAD_TOO_LARGE");
    }

    const badJson = parseMcqJsonString('{\n  "title": "Broken"\n  "topic": "Oops"\n}');
    expect(badJson.ok).toBe(false);
    if (!badJson.ok) {
      expect(badJson.code).toBe("INVALID_JSON");
      expect(badJson.message).toContain("JSON syntax error");
    }
  });

  it("validates lockMcqAnswerSchema strictly", () => {
    expect(
      lockMcqAnswerSchema.safeParse({
        attemptId: CUID_1,
        questionId: CUID_2,
        selectedOptionIndex: 2,
      }).success,
    ).toBe(true);

    expect(
      lockMcqAnswerSchema.safeParse({
        attemptId: CUID_1,
        questionId: CUID_3,
        selectedOptionIndex: -1,
      }).success,
    ).toBe(false);
  });
});
