import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

// Unambiguous uppercase alphanumeric alphabet (excludes 0, O, 1, I)
const TEACHER_CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/**
 * Computes the keyed HMAC-SHA256 hex digest of an 8-digit student access code.
 * Never store plaintext access codes in the database.
 */
export function computeAccessCodeDigest(accessCode: string): string {
  return createHmac("sha256", env.ACCESS_CODE_PEPPER)
    .update(accessCode)
    .digest("hex");
}

/**
 * Constant-time UTF-8 string comparison for normalized name matching.
 */
export function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    timingSafeEqual(bufA, bufA);
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

/**
 * Generates a teacher invite code in `TCH-XXXX` format using a CSPRNG.
 */
export function generateTeacherCode(): string {
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    const idx = randomInt(0, TEACHER_CODE_ALPHABET.length);
    suffix += TEACHER_CODE_ALPHABET.charAt(idx);
  }
  return `TCH-${suffix}`;
}

/**
 * Generates a cryptographically random 8-digit student access code (`10000000`–`99999999`).
 */
export function generateStudentAccessCode(): string {
  return randomInt(10_000_000, 100_000_000).toString();
}
