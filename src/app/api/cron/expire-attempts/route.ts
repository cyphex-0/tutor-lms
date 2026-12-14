import { NextResponse } from "next/server";
import { timingSafeStringEqual } from "@/lib/access-code";
import { env } from "@/lib/env";
import { sweepExpiredAttempts } from "@/server/dal/exam-finalizer";

/**
 * Proactive cron endpoint to finalize expired `IN_PROGRESS` exam attempts.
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

  const result = await sweepExpiredAttempts({ limit: 100 });

  return NextResponse.json(
    {
      ok: true,
      ...result,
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
