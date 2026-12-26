import { NextRequest, NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/lib/db/bootstrap";
import { getSql } from "@/lib/db/neon";
import { buildRouteSlug } from "@/lib/format";
import { formatTimeWindowForEmail, normalizeTimeWindow } from "@/lib/flights";
import { formatNativePrice } from "@/lib/regions";

export const dynamic = "force-dynamic";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderHtml(
  title: string,
  heading: string,
  message: string,
  ctaHref: string,
  ctaLabel: string
): string {
  const safeTitle = escapeHtml(title);
  const safeHeading = escapeHtml(heading);
  const safeMessage = escapeHtml(message);
  const safeHref = escapeHtml(ctaHref);
  const safeLabel = escapeHtml(ctaLabel);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle}</title>
</head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0D0A08;color:#F6F1E9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:24px;">
  <main style="max-width:460px;width:100%;background:#15100C;border:1px solid rgba(232,214,179,0.16);border-radius:16px;padding:30px;text-align:center;box-shadow:0 24px 64px rgba(0,0,0,0.6);">
    <div style="display:inline-flex;align-items:center;justify-content:center;gap:8px;margin-bottom:14px;">
      <img src="/images/avialedger-logo.png" alt="AviaLedger" width="28" height="28" style="display:block;object-fit:contain;" />
      <span style="font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#E6C999;font-weight:600;">AviaLedger</span>
    </div>
    <h1 style="margin:0 0 10px 0;font-size:21px;line-height:1.3;color:#F6F1E9;">${safeHeading}</h1>
    <p style="margin:0 0 22px 0;font-size:13px;line-height:1.5;color:#A89C8E;">${safeMessage}</p>
    <a href="${safeHref}" style="display:inline-block;background:linear-gradient(135deg,#F3E1BF 0%,#D4AE6A 100%);color:#140F0A;text-decoration:none;font-weight:600;font-size:13px;padding:10px 20px;border-radius:9999px;">${safeLabel}</a>
  </main>
</body>
</html>`;
}

function htmlResponse(html: string, status: number): NextResponse {
  return new NextResponse(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function toDateOnly(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value ?? "").slice(0, 10);
}

export async function GET(request: NextRequest) {
  const token = (request.nextUrl.searchParams.get("token") ?? "").trim();
  const baseAppUrl = "https://avialedger.vercel.app";

  if (!token || token.length < 20) {
    return htmlResponse(
      renderHtml(
        "Invalid Confirmation Link | AviaLedger",
        "Invalid or expired confirmation link",
        "This confirmation link is missing or invalid. Please submit your email again on AviaLedger.",
        baseAppUrl,
        "Back to AviaLedger"
      ),
      404
    );
  }

  const sql = getSql();
  if (!sql) {
    return htmlResponse(
      renderHtml(
        "Service Unavailable | AviaLedger",
        "Unable to verify subscription",
        "Database is temporarily unavailable. Please try again later.",
        baseAppUrl,
        "Back to AviaLedger"
      ),
      500
    );
  }

  try {
    await ensureDatabaseReady();

    const rows = await sql`
      SELECT
        s.id,
        s.target_price_inr,
        s.target_price_local,
        s.currency,
        s.notify_on_drop,
        s.preferred_time_window,
        s.pending_target_price_inr,
        s.pending_target_price_local,
        s.pending_notify_on_drop,
        s.pending_time_window,
        s.verification_sent_at,
        tr.origin,
        tr.destination,
        tr.depart_date,
        tr.currency AS route_currency,
        (s.verification_sent_at < NOW() - INTERVAL '48 hours') AS is_expired
      FROM route_alert_subscriptions s
      JOIN tracked_routes tr
        ON tr.route_id = s.route_id
      WHERE s.verification_token = ${token}
      LIMIT 1
    `;

    if (rows.length === 0) {
      return htmlResponse(
        renderHtml(
          "Invalid Confirmation Link | AviaLedger",
          "Invalid or expired confirmation link",
          "This confirmation link has already been used or is no longer valid.",
          baseAppUrl,
          "Back to AviaLedger"
        ),
        404
      );
    }

    const row = rows[0] as Record<string, unknown>;
    if (Boolean(row.is_expired)) {
      return htmlResponse(
        renderHtml(
          "Link Expired | AviaLedger",
          "This confirmation link has expired",
          "This confirmation link has expired. Please submit your email again on AviaLedger.",
          baseAppUrl,
          "Back to AviaLedger"
        ),
        410
      );
    }

    const subId = String(row.id ?? "");
    const updatedRows = await sql`
      UPDATE route_alert_subscriptions
      SET is_active = TRUE,
          verified_at = NOW(),
          target_price_inr = COALESCE(pending_target_price_inr, target_price_inr),
          target_price_local = COALESCE(pending_target_price_local, target_price_local),
          notify_on_drop = COALESCE(pending_notify_on_drop, notify_on_drop),
          preferred_time_window = COALESCE(pending_time_window, preferred_time_window),
          pending_target_price_inr = NULL,
          pending_target_price_local = NULL,
          pending_notify_on_drop = NULL,
          pending_time_window = NULL,
          verification_token = NULL,
          updated_at = NOW()
      WHERE id = ${subId}
        AND verification_token = ${token}
      RETURNING target_price_inr, target_price_local, currency, notify_on_drop, preferred_time_window
    `;

    if (updatedRows.length === 0) {
      return htmlResponse(
        renderHtml(
          "Invalid Confirmation Link | AviaLedger",
          "Invalid or expired confirmation link",
          "This confirmation link has already been used or is no longer valid.",
          baseAppUrl,
          "Back to AviaLedger"
        ),
        404
      );
    }

    const updated = updatedRows[0] as Record<string, unknown>;
    const origin = String(row.origin ?? "").trim().toUpperCase();
    const destination = String(row.destination ?? "").trim().toUpperCase();
    const departDate = toDateOnly(row.depart_date);
    const slug = buildRouteSlug(origin, destination, departDate);
    const finalCurrency =
      String(updated.currency ?? row.route_currency ?? "INR")
        .trim()
        .toUpperCase() || "INR";
    const finalTargetLocal =
      updated.target_price_local !== null && updated.target_price_local !== undefined
        ? Number(updated.target_price_local)
        : updated.target_price_inr !== null && updated.target_price_inr !== undefined
          ? Number(updated.target_price_inr)
          : null;
    const finalDrop = Boolean(updated.notify_on_drop);
    const finalWindow = normalizeTimeWindow(updated.preferred_time_window);

    const summaryParts: string[] = [];
    if (finalTargetLocal !== null) {
      summaryParts.push(
        `target ${formatNativePrice(finalTargetLocal, finalCurrency)}`
      );
    }
    if (finalWindow !== "ANY") {
      summaryParts.push(`preferred time ${formatTimeWindowForEmail(finalWindow)}`);
    }
    if (finalDrop) {
      summaryParts.push("10%+ drops and lowest prices");
    }
    const summaryText =
      summaryParts.length > 0
        ? `Tracking ${summaryParts.join(" and ")}.`
        : "Your alert preferences are saved.";

    return htmlResponse(
      renderHtml(
        "Subscription Confirmed | AviaLedger",
        `You are subscribed to ${origin} → ${destination} fare alerts`,
        `${summaryText} Every alert email includes a one-click unsubscribe link.`,
        `${baseAppUrl}/route/${slug}`,
        "View Price History"
      ),
      200
    );
  } catch {
    return htmlResponse(
      renderHtml(
        "Error | AviaLedger",
        "Unable to verify subscription",
        "An unexpected error occurred while confirming your subscription.",
        baseAppUrl,
        "Back to AviaLedger"
      ),
      500
    );
  }
}
