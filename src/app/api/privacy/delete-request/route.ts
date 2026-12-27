import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/lib/db/bootstrap";
import { getSql } from "@/lib/db/neon";
import {
  isBrevoConfigured,
  sendDeletionVerificationEmail,
} from "@/lib/email/brevo";

export const dynamic = "force-dynamic";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GENERIC_SUCCESS_MESSAGE =
  "If this email has saved alerts with us, we have sent a confirmation link to permanently delete them. Check your inbox.";

function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "unknown";
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request body" },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const input = (body ?? {}) as Record<string, unknown>;

  // Silent honeypot success
  const honeypot = String(input.website ?? input.company ?? "").trim();
  if (honeypot.length > 0) {
    return NextResponse.json(
      { ok: true, message: GENERIC_SUCCESS_MESSAGE },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  const email = String(input.email ?? "").trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
    return NextResponse.json(
      { ok: false, error: "Please enter a valid email address." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const sql = getSql();
  if (!sql) {
    return NextResponse.json(
      { ok: false, error: "Service is temporarily unavailable." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    await ensureDatabaseReady();

    const ipHash = sha256Hex(`del-ip:${getClientIp(request)}`);
    const emailHash = sha256Hex(`del-email:${email}`);

    // Opportunistic cleanup in parallel
    await Promise.all([
      sql`
        DELETE FROM subscription_rate_events
        WHERE created_at < NOW() - INTERVAL '48 hours'
      `,
      sql`
        DELETE FROM data_deletion_requests
        WHERE expires_at < NOW() - INTERVAL '24 hours'
      `,
    ]);

    const [ipRows, emailRows] = await Promise.all([
      sql`
        SELECT COUNT(*)::int AS count
        FROM subscription_rate_events
        WHERE ip_hash = ${ipHash}
          AND created_at >= NOW() - INTERVAL '15 minutes'
      `,
      sql`
        SELECT COUNT(*)::int AS count
        FROM subscription_rate_events
        WHERE email_hash = ${emailHash}
          AND created_at >= NOW() - INTERVAL '24 hours'
      `,
    ]);

    if (Number(ipRows[0]?.count ?? 0) >= 3) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Too many deletion requests from this network. Please wait 15 minutes and try again.",
        },
        { status: 429, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (Number(emailRows[0]?.count ?? 0) >= 2) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Daily deletion link limit reached for this email. Please check your inbox or try again tomorrow.",
        },
        { status: 429, headers: { "Cache-Control": "no-store" } }
      );
    }

    const rlId = `drl_${crypto.randomBytes(8).toString("hex")}`;
    const [, subRows, logRows] = await Promise.all([
      sql`
        INSERT INTO subscription_rate_events (id, ip_hash, email_hash, created_at)
        VALUES (${rlId}, ${ipHash}, ${emailHash}, NOW())
      `,
      sql`
        SELECT 1
        FROM route_alert_subscriptions
        WHERE LOWER(email) = ${email}
        LIMIT 1
      `,
      sql`
        SELECT 1
        FROM price_alert_logs
        WHERE LOWER(recipient_email) = ${email}
        LIMIT 1
      `,
    ]);

    const hasRecords = subRows.length > 0 || logRows.length > 0;
    if (hasRecords && isBrevoConfigured()) {
      const token = crypto.randomBytes(24).toString("hex");
      await sql`
        INSERT INTO data_deletion_requests (email, token, created_at, expires_at)
        VALUES (${email}, ${token}, NOW(), NOW() + INTERVAL '2 hours')
      `;

      const appBase = (
        process.env.NEXT_PUBLIC_APP_URL || "https://avialedger.vercel.app"
      ).replace(/\/+$/, "");
      const confirmUrl = `${appBase}/api/privacy/delete-confirm?token=${encodeURIComponent(token)}`;

      await sendDeletionVerificationEmail({
        toEmail: email,
        confirmUrl,
      });
    }

    // Anti-enumeration: always return the exact same message whether found or not
    return NextResponse.json(
      { ok: true, message: GENERIC_SUCCESS_MESSAGE },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not process your request right now." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
