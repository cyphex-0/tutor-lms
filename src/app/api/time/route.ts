import { connection, NextResponse } from "next/server";

/**
 * Authoritative server clock endpoint for client countdown skew synchronization.
 * Always dynamic and uncached (`Cache-Control: no-store`).
 */
export async function GET() {
  await connection();

  return NextResponse.json(
    {
      serverNowMs: Date.now(),
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    },
  );
}
