import { NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/lib/db/bootstrap";
import { getSql } from "@/lib/db/neon";
import { buildRouteSlug } from "@/lib/format";

export const dynamic = "force-dynamic";

function sanitizeError(err: unknown): string {
  const message =
    err instanceof Error ? err.message : "Database request failed";
  return message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[redacted-db-url]");
}

function maskEmail(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const email = String(raw).trim();
  if (!email) return null;
  const atIdx = email.indexOf("@");
  if (atIdx <= 0) return "***";
  const domain = email.slice(atIdx + 1);
  return `${email.slice(0, 1)}***@${domain}`;
}

function toDateOnly(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function toIsoString(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(String(value ?? ""));
  return Number.isNaN(parsed.getTime())
    ? String(value ?? "")
    : parsed.toISOString();
}

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export async function GET() {
  const sql = getSql();
  if (!sql) {
    return NextResponse.json(
      { ok: true, alerts: [] },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    await ensureDatabaseReady();
    const rows = await sql`
      SELECT
        pal.id,
        pal.route_id,
        pal.trigger_type,
        pal.price_inr,
        pal.previous_price_inr,
        pal.target_price_inr,
        pal.channel,
        pal.recipient_email,
        pal.status,
        pal.provider_message_id,
        pal.error_msg,
        pal.sent_at,
        tr.origin,
        tr.destination,
        tr.depart_date
      FROM price_alert_logs pal
      LEFT JOIN tracked_routes tr
        ON tr.route_id = pal.route_id
      ORDER BY pal.sent_at DESC
      LIMIT 20
    `;

    const alerts = rows.map((row) => {
      const origin = row.origin ? String(row.origin).trim().toUpperCase() : null;
      const destination = row.destination
        ? String(row.destination).trim().toUpperCase()
        : null;
      const departDate = toDateOnly(row.depart_date);
      const slug =
        origin && destination && departDate
          ? buildRouteSlug(origin, destination, departDate)
          : null;

      return {
        id: String(row.id ?? ""),
        routeId: row.route_id ? String(row.route_id) : null,
        origin,
        destination,
        departDate,
        slug,
        triggerType: String(row.trigger_type ?? ""),
        priceInr: toNumberOrNull(row.price_inr),
        previousPriceInr: toNumberOrNull(row.previous_price_inr),
        targetPriceInr: toNumberOrNull(row.target_price_inr),
        channel: String(row.channel ?? "brevo_email"),
        recipientEmail: maskEmail(row.recipient_email),
        status: String(row.status ?? ""),
        providerMessageId: row.provider_message_id
          ? String(row.provider_message_id)
          : null,
        errorMsg: row.error_msg ? String(row.error_msg) : null,
        sentAt: toIsoString(row.sent_at),
      };
    });

    return NextResponse.json(
      { ok: true, alerts },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: sanitizeError(err) },
      { status: 500 }
    );
  }
}
