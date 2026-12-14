import { NextResponse } from "next/server";
import { timingSafeStringEqual } from "@/lib/access-code";
import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { deleteR2Object, listR2ObjectsOlderThan } from "@/lib/r2";

const ORPHAN_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Daily maintenance cron endpoint that removes unreferenced R2 objects
 * older than 24 hours (abandoned/unconfirmed uploads).
 * Protected by `Authorization: Bearer ${env.CRON_SECRET}`.
 */
export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token || !timingSafeStringEqual(token, env.CRON_SECRET)) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  const cutoff = new Date(Date.now() - ORPHAN_AGE_MS);
  const candidates = await listR2ObjectsOlderThan(cutoff, {
    prefix: "tenants/",
    maxKeys: 500,
  });

  if (candidates.length === 0) {
    return NextResponse.json(
      {
        ok: true,
        scanned: 0,
        orphaned: 0,
        deleted: 0,
        serverNowMs: Date.now(),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  const candidateKeys = candidates.map((item) => item.key);

  const [proofRows, writtenRows, examRows] = await Promise.all([
    prisma.taskProofImage.findMany({
      where: { objectKey: { in: candidateKeys } },
      select: { objectKey: true },
    }),
    prisma.writtenSubmissionImage.findMany({
      where: { objectKey: { in: candidateKeys } },
      select: { objectKey: true },
    }),
    prisma.exam.findMany({
      where: { questionPaperKey: { in: candidateKeys } },
      select: { questionPaperKey: true },
    }),
  ]);

  const activeKeys = new Set<string>();
  for (const row of proofRows) activeKeys.add(row.objectKey);
  for (const row of writtenRows) activeKeys.add(row.objectKey);
  for (const row of examRows) {
    if (row.questionPaperKey) activeKeys.add(row.questionPaperKey);
  }

  const orphanedKeys = candidateKeys.filter((key) => !activeKeys.has(key));
  const deleteResults = await Promise.allSettled(
    orphanedKeys.map((key) => deleteR2Object(key)),
  );
  const deleted = deleteResults.filter(
    (result) => result.status === "fulfilled",
  ).length;

  return NextResponse.json(
    {
      ok: true,
      scanned: candidates.length,
      orphaned: orphanedKeys.length,
      deleted,
      serverNowMs: Date.now(),
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}

export { POST as GET };
