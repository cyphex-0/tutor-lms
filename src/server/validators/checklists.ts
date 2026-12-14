import { z } from "zod";

export const ALLOWED_PROOF_MIME_TYPES = [
  "image/jpeg",
  "image/webp",
  "image/png",
] as const;

export type AllowedProofMimeType = (typeof ALLOWED_PROOF_MIME_TYPES)[number];

export const MAX_PROOF_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB post-compression cap
export const MAX_PROOFS_PER_ITEM = 5;

/**
 * Parses a strict `YYYY-MM-DD` calendar string into a UTC midnight `Date`.
 * Returns `null` for invalid or out-of-range calendar dates (e.g., `2026-02-30`).
 */
export function parseUtcDateString(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return null;
  }

  const parts = dateStr.split("-");
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);

  const parsed = new Date(`${dateStr}T00:00:00.000Z`);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() + 1 !== month ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }

  return parsed;
}

/**
 * Formats a `Date` (typically `@db.Date` at UTC midnight) as `YYYY-MM-DD`.
 */
export function formatUtcDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export const dateStringSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format")
  .refine(
    (val) => parseUtcDateString(val) !== null,
    "Enter a valid calendar date",
  );

export const checklistItemInputSchema = z.object({
  id: z.string().cuid("Invalid checklist item ID").optional(),
  title: z
    .string()
    .trim()
    .min(1, "Task title is required")
    .max(200, "Task title must be at most 200 characters"),
  description: z
    .string()
    .trim()
    .max(1000, "Description must be at most 1000 characters")
    .optional()
    .nullable(),
});

export type ChecklistItemInput = z.infer<typeof checklistItemInputSchema>;

export const upsertDailyChecklistSchema = z.object({
  studentId: z.string().cuid("Invalid student ID"),
  subjectId: z.string().cuid("Invalid subject ID"),
  date: dateStringSchema,
  notes: z
    .string()
    .trim()
    .max(1000, "Notes must be at most 1000 characters")
    .optional()
    .nullable(),
  items: z
    .array(checklistItemInputSchema)
    .max(50, "Maximum 50 tasks per subject checklist"),
  copyUnfinishedFromDate: dateStringSchema.optional().nullable(),
});

export type UpsertDailyChecklistInput = z.infer<
  typeof upsertDailyChecklistSchema
>;

export const toggleChecklistItemSchema = z.object({
  itemId: z.string().cuid("Invalid checklist item ID"),
  isCompleted: z.boolean(),
});

export type ToggleChecklistItemInput = z.infer<
  typeof toggleChecklistItemSchema
>;

export const reviewChecklistItemSchema = z.object({
  itemId: z.string().cuid("Invalid checklist item ID"),
  teacherReviewed: z.boolean(),
  teacherFeedback: z
    .string()
    .trim()
    .max(500, "Feedback must be at most 500 characters")
    .optional()
    .nullable(),
});

export type ReviewChecklistItemInput = z.infer<
  typeof reviewChecklistItemSchema
>;

export const createProofUploadUrlSchema = z.object({
  checklistItemId: z.string().cuid("Invalid checklist item ID"),
  mimeType: z.enum(ALLOWED_PROOF_MIME_TYPES, {
    message: "Only JPEG, WebP, or PNG images are allowed",
  }),
  sizeBytes: z
    .number()
    .int("File size must be a whole number of bytes")
    .positive("File size must be positive")
    .max(MAX_PROOF_SIZE_BYTES, "Image must be 2 MB or smaller"),
});

export type CreateProofUploadUrlInput = z.infer<
  typeof createProofUploadUrlSchema
>;

export const confirmProofUploadSchema = z.object({
  checklistItemId: z.string().cuid("Invalid checklist item ID"),
  objectKey: z
    .string()
    .trim()
    .min(1, "Object key is required")
    .max(512, "Object key is too long"),
  mimeType: z.enum(ALLOWED_PROOF_MIME_TYPES, {
    message: "Only JPEG, WebP, or PNG images are allowed",
  }),
  sizeBytes: z
    .number()
    .int("File size must be a whole number of bytes")
    .positive("File size must be positive")
    .max(MAX_PROOF_SIZE_BYTES, "Image must be 2 MB or smaller"),
});

export type ConfirmProofUploadInput = z.infer<typeof confirmProofUploadSchema>;

export const deleteProofImageSchema = z.object({
  proofImageId: z.string().cuid("Invalid proof image ID"),
});

export type DeleteProofImageInput = z.infer<typeof deleteProofImageSchema>;
