import { z } from "zod";

export const MAX_MCQ_JSON_BYTES = 512 * 1024; // 512 KB
export const MAX_MCQ_QUESTIONS = 200;
export const MCQ_ANSWER_GRACE_MS = 3_000; // 3s network grace for in-flight answer lock

export const mcqQuestionInputSchema = z.object({
  question: z
    .string()
    .trim()
    .min(3, "Question text is required")
    .max(2000, "Question text must be at most 2000 characters"),
  options: z
    .tuple([
      z.string().trim().min(1, "Option A cannot be empty").max(500),
      z.string().trim().min(1, "Option B cannot be empty").max(500),
      z.string().trim().min(1, "Option C cannot be empty").max(500),
      z.string().trim().min(1, "Option D cannot be empty").max(500),
    ])
    .refine((opts) => new Set(opts.map((o) => o.toLowerCase())).size === 4, {
      message: "All 4 options must be distinct",
    }),
  correctAnswerIndex: z
    .number()
    .int("correctAnswerIndex must be an integer")
    .min(0, "correctAnswerIndex must be between 0 and 3")
    .max(3, "correctAnswerIndex must be between 0 and 3"),
  marks: z
    .number()
    .positive("Marks must be greater than 0")
    .max(100, "Marks per question cannot exceed 100")
    .default(1),
  explanation: z
    .string()
    .trim()
    .max(1000, "Explanation must be at most 1000 characters")
    .optional(),
});

export type McqQuestionInput = z.infer<typeof mcqQuestionInputSchema>;

export const mcqExamIngestionSchema = z.object({
  subjectId: z.string().cuid("Invalid subject ID"),
  title: z
    .string()
    .trim()
    .min(3, "Exam title must be at least 3 characters")
    .max(150, "Exam title must be at most 150 characters"),
  topic: z
    .string()
    .trim()
    .min(1, "Topic is required")
    .max(120, "Topic must be at most 120 characters"),
  durationMinutes: z
    .number()
    .int("Duration must be a whole number of minutes")
    .min(1, "Duration must be at least 1 minute")
    .max(180, "Duration must be at most 180 minutes"),
  studentIds: z
    .array(z.string().cuid("Invalid student ID"))
    .min(1, "Assign at least one student")
    .max(200, "Maximum 200 students per exam"),
  questions: z
    .array(mcqQuestionInputSchema)
    .min(1, "At least 1 question is required")
    .max(MAX_MCQ_QUESTIONS, `Maximum ${MAX_MCQ_QUESTIONS} questions allowed`),
});

export type McqExamIngestionInput = z.infer<typeof mcqExamIngestionSchema>;

export const lockMcqAnswerSchema = z.object({
  attemptId: z.string().cuid("Invalid attempt ID"),
  questionId: z.string().cuid("Invalid question ID"),
  selectedOptionIndex: z
    .number()
    .int("Selected option must be an integer")
    .min(0, "Selected option must be between 0 and 3")
    .max(3, "Selected option must be between 0 and 3"),
});

export type LockMcqAnswerInput = z.infer<typeof lockMcqAnswerSchema>;

export const finalizeMcqAttemptSchema = z.object({
  attemptId: z.string().cuid("Invalid attempt ID"),
  trigger: z.enum(["MANUAL", "EXPIRED"]),
});

export type FinalizeMcqAttemptInput = z.infer<typeof finalizeMcqAttemptSchema>;

/**
 * Formats a Zod issue path (e.g. `["questions", 4, "correctAnswerIndex"]`)
 * into `"questions[4].correctAnswerIndex"`.
 */
export function formatZodPath(path: readonly PropertyKey[]): string {
  if (path.length === 0) return "root";
  let result = "";
  for (const segment of path) {
    if (typeof segment === "number") {
      result += `[${segment}]`;
    } else {
      const key = String(segment);
      result += result.length === 0 ? key : `.${key}`;
    }
  }
  return result;
}

export type ParseMcqJsonResult =
  | { ok: true; data: unknown }
  | { ok: false; code: "PAYLOAD_TOO_LARGE" | "INVALID_JSON"; message: string };

/**
 * Safely checks byte size (<= 512KB) and parses raw JSON text,
 * returning line/column syntax details when V8 reports a position.
 */
export function parseMcqJsonString(rawJson: string): ParseMcqJsonResult {
  const byteLength = new TextEncoder().encode(rawJson).byteLength;
  if (byteLength > MAX_MCQ_JSON_BYTES) {
    return {
      ok: false,
      code: "PAYLOAD_TOO_LARGE",
      message: `JSON payload exceeds the 512 KB limit (${Math.ceil(byteLength / 1024)} KB provided).`,
    };
  }

  try {
    const parsed: unknown = JSON.parse(rawJson);
    return { ok: true, data: parsed };
  } catch (error) {
    const rawMessage =
      error instanceof SyntaxError ? error.message : "Invalid JSON syntax.";
    const posMatch = /position\s+(\d+)/i.exec(rawMessage);
    if (posMatch && posMatch[1]) {
      const pos = Number.parseInt(posMatch[1], 10);
      if (Number.isFinite(pos) && pos >= 0 && pos <= rawJson.length) {
        const prefix = rawJson.slice(0, pos);
        const lines = prefix.split("\n");
        const line = lines.length;
        const column = (lines[lines.length - 1]?.length ?? 0) + 1;
        return {
          ok: false,
          code: "INVALID_JSON",
          message: `JSON syntax error at line ${line}, column ${column}: ${rawMessage}`,
        };
      }
    }
    return {
      ok: false,
      code: "INVALID_JSON",
      message: `JSON syntax error: ${rawMessage}`,
    };
  }
}
