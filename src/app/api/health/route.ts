import { NextRequest, NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/lib/db/bootstrap";
import { getSql } from "@/lib/db/neon";
import { isBrevoConfigured } from "@/lib/email/brevo";

export const dynamic = "force-dynamic";

function sanitizeError(_err: unknown): string {
  return "Database connectivity check failed";
}

function sanitizeSourceLabel(raw: unknown): string {
  const s = String(raw ?? "").trim().toLowerCase();
  if (!s) return "automatic";
  if (
    s.includes("serpapi") ||
    s.includes("playwright") ||
    s.includes("ssr") ||
    s.includes("grpc") ||
    s.includes("google_flights")
  ) {
    return "automatic";
  }
  if (s.includes("seed") || s.includes("backfill")) {
    return "baseline";
  }
  return "automatic";
}

function toDateOnly(value: unknown): string {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return String(value ?? "").slice(0, 10);
}

function toIsoString(value: unknown): string {
  if (value instanceof Date) {
    return value.toISOString();
  }
  const parsed = new Date(String(value ?? ""));
  return Number.isNaN(parsed.getTime()) ? String(value ?? "") : parsed.toISOString();
}

export async function GET(request: NextRequest) {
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

    const [
      routesCountRows,
      intervalsCountRows,
      pollsCountRows,
      alertsCountRows,
      subsCountRows,
    ] = await Promise.all([
      sql`SELECT COUNT(*)::int AS count FROM tracked_routes`,
      sql`SELECT COUNT(*)::int AS count FROM price_intervals`,
      sql`SELECT COUNT(*)::int AS count FROM poll_runs`,
      sql`SELECT COUNT(*)::int AS count FROM price_alert_logs WHERE status = 'sent'`,
      sql`SELECT COUNT(*)::int AS count FROM route_alert_subscriptions WHERE is_active = TRUE`,
    ]);

    const payload: Record<string, unknown> = {
      ok: true,
      database: "neon",
      brevoVerificationReady: isBrevoConfigured(),
      counts: {
        trackedRoutes: Number(routesCountRows[0]?.count ?? 0),
        priceIntervals: Number(intervalsCountRows[0]?.count ?? 0),
        pollRuns: Number(pollsCountRows[0]?.count ?? 0),
        alertsSent: Number(alertsCountRows[0]?.count ?? 0),
        activeSubscriptions: Number(subsCountRows[0]?.count ?? 0),
      },
    };

    if (request.nextUrl.searchParams.get("detail") === "1") {
      const [recentPollRows, activeFareRows] = await Promise.all([
        sql`
          SELECT
            tr.origin,
            tr.destination,
            tr.depart_date,
            pr.status,
            pr.latency_ms,
            pr.polled_at
          FROM poll_runs pr
          JOIN tracked_routes tr ON tr.route_id = pr.route_id
          ORDER BY pr.polled_at DESC
          LIMIT 6
        `,
        sql`
          SELECT DISTINCT ON (tr.route_id)
            tr.origin,
            tr.destination,
            tr.depart_date,
            pi.price_inr,
            pi.airline_code,
            pi.stops,
            pi.source_layer,
            pi.valid_from
          FROM tracked_routes tr
          JOIN price_intervals pi
            ON pi.route_id = tr.route_id
           AND pi.valid_to IS NULL
          WHERE tr.subscriber_count > 0
            AND tr.depart_date >= CURRENT_DATE
          ORDER BY tr.route_id, pi.price_inr ASC, pi.valid_from DESC
        `,
      ]);

      payload.recentPolls = recentPollRows.map((row) => ({
        route: `${String(row.origin).trim().toUpperCase()}->${String(row.destination).trim().toUpperCase()}`,
        departDate: toDateOnly(row.depart_date),
        status: String(row.status ?? ""),
        latencyMs: Number(row.latency_ms ?? 0),
        polledAt: toIsoString(row.polled_at),
      }));

      payload.activeFares = activeFareRows.map((row) => ({
        route: `${String(row.origin).trim().toUpperCase()}->${String(row.destination).trim().toUpperCase()}`,
        departDate: toDateOnly(row.depart_date),
        priceInr: Number(row.price_inr ?? 0),
        airlineCode: String(row.airline_code ?? "").trim().toUpperCase(),
        stops: Number(row.stops ?? 0),
        sourceLayer: sanitizeSourceLabel(row.source_layer),
        validFrom: toIsoString(row.valid_from),
      }));
    }

    return NextResponse.json(payload);
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: sanitizeError(err) },
      { status: 500 }
    );
  }
}
