import { z } from "zod";

export const studentCodeLoginSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(80),
  accessCode: z
    .string()
    .trim()
    .regex(/^\d{8}$/, "Access code must be 8 digits"),
});

export type StudentCodeLoginInput = z.infer<typeof studentCodeLoginSchema>;

export const onboardingRoleSchema = z.object({
  role: z.enum(["TEACHER", "STUDENT"]),
});

export type OnboardingRoleInput = z.infer<typeof onboardingRoleSchema>;

/**
 * Normalizes a user's display name for case-insensitive, whitespace-collapsed
 * matching during 8-digit access-code authentication.
 */
export function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}
