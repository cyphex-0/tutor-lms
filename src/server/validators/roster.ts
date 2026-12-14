import { z } from "zod";

export const joinTeacherSchema = z.object({
  teacherCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^TCH-[A-Z0-9]{4,6}$/,
      "Enter a valid teacher code (e.g., TCH-4829)",
    ),
});

export type JoinTeacherInput = z.infer<typeof joinTeacherSchema>;

export const reviewJoinRequestSchema = z.object({
  linkId: z.string().cuid("Invalid join request ID"),
  decision: z.enum(["APPROVED", "REJECTED"]),
});

export type ReviewJoinRequestInput = z.infer<typeof reviewJoinRequestSchema>;

export const createManagedStudentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Student name must be at least 2 characters")
    .max(80, "Student name must be at most 80 characters"),
  subjectIds: z.array(z.string().cuid("Invalid subject ID")).default([]),
});

export type CreateManagedStudentInput = z.input<
  typeof createManagedStudentSchema
>;

export const studentIdSchema = z.object({
  studentId: z.string().cuid("Invalid student ID"),
});

export const createSubjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Subject name is required")
    .max(60, "Subject name must be at most 60 characters"),
  colorHex: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Select a valid 6-digit hex color"),
});

export type CreateSubjectInput = z.infer<typeof createSubjectSchema>;

export const updateSubjectSchema = createSubjectSchema.extend({
  subjectId: z.string().cuid("Invalid subject ID"),
});

export type UpdateSubjectInput = z.infer<typeof updateSubjectSchema>;

export const subjectIdSchema = z.object({
  subjectId: z.string().cuid("Invalid subject ID"),
});

export const updateStudentSubjectsSchema = z.object({
  studentId: z.string().cuid("Invalid student ID"),
  subjectIds: z.array(z.string().cuid("Invalid subject ID")),
});

export type UpdateStudentSubjectsInput = z.infer<
  typeof updateStudentSubjectsSchema
>;
