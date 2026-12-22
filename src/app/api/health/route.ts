import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/lib/db/bootstrap";
import { getSql } from "@/lib/db/neon";

export const dynamic = "force-dynamic";

function sanitizeError(err: unknown): string {
  const message =
    err instanceof Error ? err.message : "Database connectivity check failed";
  // Strip any accidental postgres:// or postgresql:// URI fragments
  return message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[redacted-db-url]");
}

export async function GET() {
  const sql = getSql();
  if (!sql) {
    return NextResponse.json(
      { ok: false, error: "DATABASE_URL is not configured" },
      { status: 500 }
    );
  }

  try {
    await ensureDatabaseReady();
    await sql`SELECT 1 AS ok`;

    const [routesCountRows, intervalsCountRows, pollsCountRows] =
      await Promise.all([
        sql`SELECT COUNT(*)::int AS count FROM tracked_routes`,
        sql`SELECT COUNT(*)::int AS count FROM price_intervals`,
        sql`SELECT COUNT(*)::int AS count FROM poll_runs`,
      ]);

    return NextResponse.json({
      ok: true,
      database: "neon",
      counts: {
        trackedRoutes: Number(routesCountRows[0]?.count ?? 0),
        priceIntervals: Number(intervalsCountRows[0]?.count ?? 0),
        pollRuns: Number(pollsCountRows[0]?.count ?? 0),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: sanitizeError(err) },
      { status: 500 }
    );
  }
}
