import { NextRequest, NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/lib/db/bootstrap";
import { getSql } from "@/lib/db/neon";

export const dynamic = "force-dynamic";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderHtml(title: string, heading: string, message: string): string {
  const safeTitle = escapeHtml(title);
  const safeHeading = escapeHtml(heading);
  const safeMessage = escapeHtml(message);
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
    <a href="https://avialedger.vercel.app" style="display:inline-block;background:linear-gradient(135deg,#F3E1BF 0%,#D4AE6A 100%);color:#140F0A;text-decoration:none;font-weight:600;font-size:13px;padding:10px 20px;border-radius:9999px;">Back to AviaLedger</a>
  </main>
</body>
</html>`;
}

export async function GET(request: NextRequest) {
  const token = (request.nextUrl.searchParams.get("token") ?? "").trim();
  if (!token) {
    return new NextResponse(
      renderHtml(
        "Invalid Unsubscribe Link | AviaLedger",
        "Invalid or expired unsubscribe link",
        "This unsubscribe token is missing or no longer valid."
      ),
      {
        status: 404,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      }
    );
  }

  const sql = getSql();
  if (!sql) {
    return new NextResponse(
      renderHtml(
        "Service Unavailable | AviaLedger",
        "Unable to process unsubscribe",
        "Database is temporarily unavailable. Please try again later."
      ),
      {
        status: 500,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      }
    );
  }

  try {
    await ensureDatabaseReady();

    const rows = await sql`
      UPDATE route_alert_subscriptions s
      SET is_active = FALSE,
          updated_at = NOW()
      FROM tracked_routes tr
      WHERE s.route_id = tr.route_id
        AND s.unsubscribe_token = ${token}
      RETURNING tr.origin, tr.destination
    `;

    if (rows.length === 0) {
      return new NextResponse(
        renderHtml(
          "Invalid Unsubscribe Link | AviaLedger",
          "Invalid or expired unsubscribe link",
          "We could not find an active or matching subscription for this unsubscribe link."
        ),
        {
          status: 404,
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
          },
        }
      );
    }

    const row = rows[0] as Record<string, unknown>;
    const origin = String(row.origin ?? "").trim().toUpperCase();
    const destination = String(row.destination ?? "").trim().toUpperCase();

    return new NextResponse(
      renderHtml(
        "Unsubscribed | AviaLedger",
        `You have been unsubscribed from ${origin} → ${destination} fare alerts`,
        "You will no longer receive email alerts for this route. You can re-subscribe anytime from the route page."
      ),
      {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      }
    );
  } catch {
    return new NextResponse(
      renderHtml(
        "Error | AviaLedger",
        "Unable to process unsubscribe",
        "An unexpected error occurred while processing your unsubscribe request."
      ),
      {
        status: 500,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      }
    );
  }
}
