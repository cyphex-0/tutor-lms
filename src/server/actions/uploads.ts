"use server";

import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { actionErr, actionOk, type ActionResult } from "@/lib/action-result";
import { consumeRateLimit } from "@/lib/rate-limit";
import {
  createPresignedPutObjectUrl,
  deleteR2Object,
  getR2PublicUrl,
  headR2Object,
  PROOF_UPLOAD_EXPIRES_SECONDS,
} from "@/lib/r2";
import {
  ForbiddenError,
  requireStudent,
  UnauthorizedError,
} from "@/server/dal/auth-guards";
import {
  createProofImageRecord,
  deleteProofImageRecord,
  getOwnedChecklistItemForProofUpload,
  getOwnedProofImageForStudent,
  type ProofImageRecord,
} from "@/server/dal/checklists";
import {
  type AllowedProofMimeType,
  type ConfirmProofUploadInput,
  confirmProofUploadSchema,
  type CreateProofUploadUrlInput,
  createProofUploadUrlSchema,
  type DeleteProofImageInput,
  deleteProofImageSchema,
  MAX_PROOF_SIZE_BYTES,
  MAX_PROOFS_PER_ITEM,
} from "@/server/validators/checklists";

function handleAuthError(error: unknown): ActionResult<never> {
  if (error instanceof UnauthorizedError) {
    return actionErr("UNAUTHORIZED", error.message);
  }
  if (error instanceof ForbiddenError) {
    return actionErr("FORBIDDEN", error.message);
  }
  throw error;
}

function getFileExtensionForMime(mimeType: AllowedProofMimeType): string {
  switch (mimeType) {
    case "image/webp":
      return "webp";
    case "image/png":
      return "png";
    case "image/jpeg":
      return "jpg";
  }
}

function buildExpectedProofPrefix(
  teacherId: string,
  studentId: string,
  checklistItemId: string,
): string {
  return `tenants/${teacherId}/students/${studentId}/proofs/${checklistItemId}/`;
}

export interface ProofUploadUrlResult {
  uploadUrl: string;
  objectKey: string;
  publicUrl: string;
  expiresInSeconds: number;
}

/**
 * Student action: validates file metadata, checks item ownership + `APPROVED` link + max 5 proofs,
 * and returns a 120-second presigned R2 PUT URL locking exact `ContentType` and `ContentLength`.
 */
export async function createProofUploadUrl(
  input: CreateProofUploadUrlInput,
): Promise<ActionResult<ProofUploadUrlResult>> {
  let studentId: string;
  try {
    ({ studentId } = await requireStudent());
  } catch (error) {
    return handleAuthError(error);
  }

  const rateCheck = await consumeRateLimit(
    `upload-url:${studentId}`,
    30,
    10 * 60 * 1000,
  );
  if (!rateCheck.allowed) {
    return actionErr(
      "RATE_LIMITED",
      "Too many upload requests. Please wait a few minutes and try again.",
    );
  }

  const parsed = createProofUploadUrlSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Invalid proof upload request.",
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    const ownedItem = await getOwnedChecklistItemForProofUpload(
      studentId,
      parsed.data.checklistItemId,
    );

    if (!ownedItem) {
      return actionErr("NOT_FOUND", "Checklist task not found.");
    }

    if (ownedItem.proofCount >= MAX_PROOFS_PER_ITEM) {
      return actionErr(
        "LIMIT_EXCEEDED",
        `You can attach up to ${MAX_PROOFS_PER_ITEM} proof photos per task.`,
      );
    }

    const ext = getFileExtensionForMime(parsed.data.mimeType);
    const objectKey = `${buildExpectedProofPrefix(
      ownedItem.teacherId,
      studentId,
      ownedItem.checklistItemId,
    )}${randomUUID()}.${ext}`;

    const uploadUrl = await createPresignedPutObjectUrl({
      objectKey,
      contentType: parsed.data.mimeType,
      contentLength: parsed.data.sizeBytes,
      expiresInSeconds: PROOF_UPLOAD_EXPIRES_SECONDS,
    });

    return actionOk({
      uploadUrl,
      objectKey,
      publicUrl: getR2PublicUrl(objectKey),
      expiresInSeconds: PROOF_UPLOAD_EXPIRES_SECONDS,
    });
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return actionErr("FORBIDDEN", error.message);
    }
    throw error;
  }
}

/**
 * Student action: verifies the R2 `objectKey` prefix, confirms object existence and size via `HeadObject`,
 * and records the `TaskProofImage` row in PostgreSQL.
 */
export async function confirmProofUpload(
  input: ConfirmProofUploadInput,
): Promise<ActionResult<ProofImageRecord>> {
  let studentId: string;
  try {
    ({ studentId } = await requireStudent());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = confirmProofUploadSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Invalid proof confirmation payload.",
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    const ownedItem = await getOwnedChecklistItemForProofUpload(
      studentId,
      parsed.data.checklistItemId,
    );

    if (!ownedItem) {
      return actionErr("NOT_FOUND", "Checklist task not found.");
    }

    const expectedPrefix = buildExpectedProofPrefix(
      ownedItem.teacherId,
      studentId,
      ownedItem.checklistItemId,
    );

    if (
      !parsed.data.objectKey.startsWith(expectedPrefix) ||
      parsed.data.objectKey.includes("..")
    ) {
      return actionErr("FORBIDDEN", "Invalid storage key for this task.");
    }

    const head = await headR2Object(parsed.data.objectKey);
    if (!head.exists) {
      return actionErr(
        "UPLOAD_NOT_FOUND",
        "Uploaded photo was not found in storage. Please retry.",
      );
    }

    if (
      head.contentLength !== null &&
      (head.contentLength > MAX_PROOF_SIZE_BYTES ||
        head.contentLength !== parsed.data.sizeBytes)
    ) {
      return actionErr(
        "SIZE_MISMATCH",
        "Uploaded file size does not match the expected size.",
      );
    }

    const proof = await createProofImageRecord({
      checklistItemId: ownedItem.checklistItemId,
      objectKey: parsed.data.objectKey,
      url: getR2PublicUrl(parsed.data.objectKey),
      mimeType: parsed.data.mimeType,
      sizeBytes: head.contentLength ?? parsed.data.sizeBytes,
    });

    revalidatePath("/student/checklists");
    revalidatePath("/teacher/checklists");

    return actionOk(proof);
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return actionErr("FORBIDDEN", error.message);
    }
    if (error instanceof Error && error.message === "PROOF_LIMIT_EXCEEDED") {
      return actionErr(
        "LIMIT_EXCEEDED",
        `You can attach up to ${MAX_PROOFS_PER_ITEM} proof photos per task.`,
      );
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return actionErr("CONFLICT", "This proof photo was already saved.");
    }
    throw error;
  }
}

/**
 * Student action: verifies ownership of a `TaskProofImage`, deletes the object from R2,
 * and removes the database record.
 */
export async function deleteProofImage(
  input: DeleteProofImageInput,
): Promise<ActionResult<{ proofImageId: string }>> {
  let studentId: string;
  try {
    ({ studentId } = await requireStudent());
  } catch (error) {
    return handleAuthError(error);
  }

  const parsed = deleteProofImageSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr(
      "VALIDATION_ERROR",
      "Invalid proof photo ID.",
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    const ownedProof = await getOwnedProofImageForStudent(
      studentId,
      parsed.data.proofImageId,
    );

    if (!ownedProof) {
      return actionErr("NOT_FOUND", "Proof photo not found.");
    }

    await deleteR2Object(ownedProof.objectKey);
    await deleteProofImageRecord(ownedProof.id);

    revalidatePath("/student/checklists");
    revalidatePath("/teacher/checklists");

    return actionOk({ proofImageId: ownedProof.id });
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return actionErr("FORBIDDEN", error.message);
    }
    throw error;
  }
}
