import "server-only";
import {
  DeleteObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "@/lib/env";

export const PROOF_UPLOAD_EXPIRES_SECONDS = 120;

const r2Client = new S3Client({
  region: "auto",
  endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
  },
});

export interface PresignedPutObjectParams {
  objectKey: string;
  contentType: string;
  contentLength: number;
  expiresInSeconds?: number;
}

export interface HeadR2ObjectResult {
  exists: boolean;
  contentLength: number | null;
  contentType: string | null;
}

/**
 * Builds the public CDN/bucket URL for an R2 object key.
 */
export function getR2PublicUrl(objectKey: string): string {
  const base = env.R2_PUBLIC_BASE_URL.replace(/\/+$/, "");
  const key = objectKey.replace(/^\/+/, "");
  return `${base}/${key}`;
}

/**
 * Generates a short-lived presigned PUT URL with `ContentType` and `ContentLength`
 * locked into the signature so clients cannot upload oversized or mismatched files.
 */
export async function createPresignedPutObjectUrl(
  params: PresignedPutObjectParams,
): Promise<string> {
  const command = new PutObjectCommand({
    Bucket: env.R2_BUCKET_NAME,
    Key: params.objectKey,
    ContentType: params.contentType,
    ContentLength: params.contentLength,
  });

  return getSignedUrl(r2Client, command, {
    expiresIn: params.expiresInSeconds ?? PROOF_UPLOAD_EXPIRES_SECONDS,
  });
}

/**
 * Checks whether an object exists in R2 and returns its stored size and content type.
 */
export async function headR2Object(
  objectKey: string,
): Promise<HeadR2ObjectResult> {
  try {
    const response = await r2Client.send(
      new HeadObjectCommand({
        Bucket: env.R2_BUCKET_NAME,
        Key: objectKey,
      }),
    );

    return {
      exists: true,
      contentLength:
        typeof response.ContentLength === "number"
          ? response.ContentLength
          : null,
      contentType: response.ContentType ?? null,
    };
  } catch (error: unknown) {
    const err = error as {
      name?: string;
      $metadata?: { httpStatusCode?: number };
    };
    if (
      err?.$metadata?.httpStatusCode === 404 ||
      err?.name === "NotFound" ||
      err?.name === "NoSuchKey"
    ) {
      return {
        exists: false,
        contentLength: null,
        contentType: null,
      };
    }
    throw error;
  }
}

/**
 * Deletes an object from R2 by its key.
 */
export async function deleteR2Object(objectKey: string): Promise<void> {
  await r2Client.send(
    new DeleteObjectCommand({
      Bucket: env.R2_BUCKET_NAME,
      Key: objectKey,
    }),
  );
}

/**
 * Lists object keys in R2 under `prefix` whose `LastModified` timestamp is older than `olderThan`.
 */
export async function listR2ObjectsOlderThan(
  olderThan: Date,
  options?: { prefix?: string; maxKeys?: number },
): Promise<Array<{ key: string; lastModified: Date }>> {
  const response = await r2Client.send(
    new ListObjectsV2Command({
      Bucket: env.R2_BUCKET_NAME,
      Prefix: options?.prefix ?? "tenants/",
      MaxKeys: options?.maxKeys ?? 500,
    }),
  );

  const cutoffMs = olderThan.getTime();
  const results: Array<{ key: string; lastModified: Date }> = [];

  for (const item of response.Contents ?? []) {
    if (!item.Key || !item.LastModified) continue;
    if (item.LastModified.getTime() < cutoffMs) {
      results.push({
        key: item.Key,
        lastModified: item.LastModified,
      });
    }
  }

  return results;
}
