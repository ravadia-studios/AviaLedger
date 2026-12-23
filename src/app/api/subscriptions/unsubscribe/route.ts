import { NextRequest, NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/lib/db/bootstrap";
import { getSql } from "@/lib/db/neon";

export const dynamic = "force-dynamic";

function renderHtml(title: string, heading: string, message: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
</head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#080A0F;color:#F4F4F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:24px;">
  <main style="max-width:460px;width:100%;background:#11141C;border:1px solid #27272A;border-radius:16px;padding:28px;text-align:center;">
    <div style="font-size:11px;letter-spacing:0.1em;text-transform:uppercase;color:#38BDF8;font-weight:600;margin-bottom:8px;">AviaLedger Alerts</div>
    <h1 style="margin:0 0 10px 0;font-size:20px;line-height:1.3;color:#FFFFFF;">${heading}</h1>
    <p style="margin:0 0 22px 0;font-size:13px;line-height:1.5;color:#A1A1AA;">${message}</p>
    <a href="https://avialedger-zeta.vercel.app" style="display:inline-block;background:#00B8EE;color:#05070A;text-decoration:none;font-weight:600;font-size:13px;padding:10px 18px;border-radius:8px;">Back to AviaLedger</a>
  </main>
</body>
</html>`;
}

export async function GET(request: NextRequest) {
  const token = (request.nextUrl.searchParams.get("token") ?? "").trim();
  if (!token) {
    return new NextResponse(
      renderHtml(
        "Invalid Unsubscribe Link — AviaLedger",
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
        "Service Unavailable — AviaLedger",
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
          "Invalid Unsubscribe Link — AviaLedger",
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
        "Unsubscribed — AviaLedger",
        `You've been unsubscribed from ${origin} &rarr; ${destination} fare alerts`,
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
        "Error — AviaLedger",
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
