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

function htmlResponse(html: string, status: number): NextResponse {
  return new NextResponse(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(request: NextRequest) {
  const token = (request.nextUrl.searchParams.get("token") ?? "").trim();
  if (!token || token.length < 20) {
    return htmlResponse(
      renderHtml(
        "Invalid Deletion Link | AviaLedger",
        "Invalid or already used deletion link",
        "This link is missing, invalid, or has already been used. You can request a new link from the Privacy page."
      ),
      404
    );
  }

  const sql = getSql();
  if (!sql) {
    return htmlResponse(
      renderHtml(
        "Service Unavailable | AviaLedger",
        "Unable to delete email data right now",
        "Please try again in a few minutes."
      ),
      500
    );
  }

  try {
    await ensureDatabaseReady();

    const rows = await sql`
      SELECT
        id,
        email,
        used_at,
        (expires_at < NOW()) AS is_expired
      FROM data_deletion_requests
      WHERE token = ${token}
      LIMIT 1
    `;

    if (rows.length === 0) {
      return htmlResponse(
        renderHtml(
          "Invalid Deletion Link | AviaLedger",
          "Invalid or already used deletion link",
          "This link is invalid or has already been used. You can request a new link from the Privacy page."
        ),
        404
      );
    }

    const row = rows[0] as Record<string, unknown>;
    if (row.used_at !== null && row.used_at !== undefined) {
      return htmlResponse(
        renderHtml(
          "Link Already Used | AviaLedger",
          "This deletion link has already been used",
          "No further action is needed."
        ),
        404
      );
    }

    if (Boolean(row.is_expired)) {
      return htmlResponse(
        renderHtml(
          "Deletion Link Expired | AviaLedger",
          "This deletion link has expired",
          "Deletion links expire after 2 hours. Please submit your email again on the Privacy page."
        ),
        410
      );
    }

    const targetEmail = String(row.email ?? "").trim().toLowerCase();
    if (!targetEmail) {
      return htmlResponse(
        renderHtml(
          "Invalid Deletion Link | AviaLedger",
          "Invalid or already used deletion link",
          "Please submit your email again on the Privacy page."
        ),
        404
      );
    }

    // Delete alert history, subscriptions, and deletion request rows for this email
    await sql`
      DELETE FROM price_alert_logs
      WHERE LOWER(recipient_email) = ${targetEmail}
    `;
    await sql`
      DELETE FROM route_alert_subscriptions
      WHERE LOWER(email) = ${targetEmail}
    `;
    await sql`
      DELETE FROM data_deletion_requests
      WHERE LOWER(email) = ${targetEmail}
    `;

    return htmlResponse(
      renderHtml(
        "Data Deleted | AviaLedger",
        "Your email data has been deleted",
        "All saved flight price alerts and email history linked to your email address have been permanently removed from AviaLedger."
      ),
      200
    );
  } catch {
    return htmlResponse(
      renderHtml(
        "Error | AviaLedger",
        "Unable to delete email data right now",
        "An unexpected error occurred. Please try again later."
      ),
      500
    );
  }
}
