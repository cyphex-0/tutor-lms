import { z } from "zod";

/**
 * 15-second network grace buffer strictly for confirming an already-started
 * mobile answer-sheet upload. New presigned upload URLs are rejected strictly
 * at `Date.now() > attempt.endsAt.getTime()`.
 */
export const WRITTEN_UPLOAD_GRACE_MS = 15_000;

export const ALLOWED_WRITTEN_ANSWER_MIME_TYPES = [
  "image/jpeg",
  "image/webp",
  "image/png",
] as const;

export type AllowedWrittenAnswerMimeType =
  (typeof ALLOWED_WRITTEN_ANSWER_MIME_TYPES)[number];

export const ALLOWED_QUESTION_PAPER_MIME_TYPES = [
  "image/jpeg",
  "image/webp",
  "image/png",
  "application/pdf",
] as const;

export type AllowedQuestionPaperMimeType =
  (typeof ALLOWED_QUESTION_PAPER_MIME_TYPES)[number];

export const MAX_WRITTEN_ANSWER_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_QUESTION_PAPER_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_WRITTEN_PAGES_PER_ATTEMPT = 20;

export const examIdSchema = z.object({
  examId: z.string().cuid("Invalid exam ID"),
});

export const attemptIdSchema = z.object({
  attemptId: z.string().cuid("Invalid attempt ID"),
});

export const createQuestionPaperUploadUrlSchema = z.object({
  mimeType: z.enum(ALLOWED_QUESTION_PAPER_MIME_TYPES, {
    error: "Only JPEG, WebP, PNG, or PDF files are allowed",
  }),
  sizeBytes: z
    .number()
    .int()
    .positive("File size must be greater than 0")
    .max(
      MAX_QUESTION_PAPER_SIZE_BYTES,
      "Question paper must be 10 MB or smaller",
    ),
});

export type CreateQuestionPaperUploadUrlInput = z.infer<
  typeof createQuestionPaperUploadUrlSchema
>;

export const createWrittenExamSchema = z.object({
  subjectId: z.string().cuid("Invalid subject ID"),
  title: z
    .string()
    .trim()
    .min(2, "Exam title must be at least 2 characters")
    .max(200, "Exam title must be at most 200 characters"),
  topic: z
    .string()
    .trim()
    .max(200, "Topic must be at most 200 characters")
    .optional()
    .nullable(),
  instructions: z
    .string()
    .trim()
    .max(4000, "Instructions must be at most 4000 characters")
    .optional()
    .nullable(),
  durationMinutes: z
    .number()
    .int("Duration must be a whole number of minutes")
    .min(1, "Duration must be at least 1 minute")
    .max(480, "Duration must be at most 480 minutes"),
  totalMarks: z
    .number()
    .positive("Total marks must be greater than 0")
    .max(10000, "Total marks must be at most 10,000"),
  questionPaperKey: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .optional()
    .nullable(),
  status: z.enum(["DRAFT", "PUBLISHED"]).optional().default("DRAFT"),
  availableFrom: z.coerce.date().optional().nullable(),
  availableUntil: z.coerce.date().optional().nullable(),
  studentIds: z.array(z.string().cuid("Invalid student ID")).optional(),
});

export type CreateWrittenExamInput = z.infer<typeof createWrittenExamSchema>;

export const updateWrittenExamSchema = createWrittenExamSchema
  .partial()
  .extend({
    examId: z.string().cuid("Invalid exam ID"),
    status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
    removeQuestionPaper: z.boolean().optional(),
  });

export type UpdateWrittenExamInput = z.infer<typeof updateWrittenExamSchema>;

export const assignExamStudentsSchema = z.object({
  examId: z.string().cuid("Invalid exam ID"),
  studentIds: z
    .array(z.string().cuid("Invalid student ID"))
    .max(200, "Maximum 200 students per assignment"),
  dueAt: z.coerce.date().optional().nullable(),
});

export type AssignExamStudentsInput = z.infer<typeof assignExamStudentsSchema>;

export const createWrittenAnswerUploadUrlSchema = z.object({
  attemptId: z.string().cuid("Invalid attempt ID"),
  mimeType: z.enum(ALLOWED_WRITTEN_ANSWER_MIME_TYPES, {
    error: "Only JPEG, WebP, or PNG images are allowed",
  }),
  sizeBytes: z
    .number()
    .int()
    .positive("File size must be greater than 0")
    .max(
      MAX_WRITTEN_ANSWER_SIZE_BYTES,
      "Answer sheet image must be 2 MB or smaller after compression",
    ),
});

export type CreateWrittenAnswerUploadUrlInput = z.infer<
  typeof createWrittenAnswerUploadUrlSchema
>;

export const attachWrittenAnswerImageSchema = z.object({
  attemptId: z.string().cuid("Invalid attempt ID"),
  objectKey: z
    .string()
    .trim()
    .min(1, "Object key is required")
    .max(500, "Invalid object key"),
  pageNumber: z
    .number()
    .int("Page number must be a whole number")
    .min(1, "Page number must be at least 1")
    .max(MAX_WRITTEN_PAGES_PER_ATTEMPT)
    .optional(),
});

export type AttachWrittenAnswerImageInput = z.infer<
  typeof attachWrittenAnswerImageSchema
>;

export const deleteWrittenAnswerImageSchema = z.object({
  attemptId: z.string().cuid("Invalid attempt ID"),
  imageId: z.string().cuid("Invalid image ID"),
});

export type DeleteWrittenAnswerImageInput = z.infer<
  typeof deleteWrittenAnswerImageSchema
>;

export const reorderWrittenAnswerImagesSchema = z.object({
  attemptId: z.string().cuid("Invalid attempt ID"),
  orderedImageIds: z
    .array(z.string().cuid("Invalid image ID"))
    .min(1, "At least one image is required")
    .max(MAX_WRITTEN_PAGES_PER_ATTEMPT),
});

export type ReorderWrittenAnswerImagesInput = z.infer<
  typeof reorderWrittenAnswerImagesSchema
>;

export const submitWrittenExamSchema = z.object({
  attemptId: z.string().cuid("Invalid attempt ID"),
});

export type SubmitWrittenExamInput = z.infer<typeof submitWrittenExamSchema>;

export const gradeWrittenAttemptSchema = z.object({
  attemptId: z.string().cuid("Invalid attempt ID"),
  score: z
    .number()
    .min(0, "Score cannot be negative")
    .max(10000, "Score exceeds maximum"),
  teacherFeedback: z
    .string()
    .trim()
    .max(2000, "Feedback must be at most 2000 characters")
    .optional()
    .nullable(),
});

export type GradeWrittenAttemptInput = z.infer<typeof gradeWrittenAttemptSchema>;
