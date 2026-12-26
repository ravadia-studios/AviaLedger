import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/lib/db/bootstrap";
import { getSql } from "@/lib/db/neon";
import { isBrevoConfigured, sendVerificationEmail } from "@/lib/email/brevo";
import { normalizeTimeWindow } from "@/lib/flights";
import {
  convertCurrency,
  getTargetBoundsForCurrency,
} from "@/lib/regions";

export const dynamic = "force-dynamic";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeError(_err: unknown): string {
  return "Database request failed";
}

function maskEmail(email: string): string {
  const atIdx = email.indexOf("@");
  if (atIdx <= 0) return "***";
  return `${email.slice(0, 1)}***@${email.slice(atIdx + 1)}`;
}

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

function toDateOnly(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value ?? "").slice(0, 10);
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON request body" },
      { status: 400 }
    );
  }

  const input = (body ?? {}) as Record<string, unknown>;

  // 1. Honeypot check: silently succeed without touching Neon or Brevo
  const honeypot = String(input.website ?? input.company ?? "").trim();
  if (honeypot.length > 0) {
    return NextResponse.json(
      { ok: true, status: "verification_sent", emailMasked: "***" },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  // 2. Strict input validation
  const routeId = String(input.routeId ?? "").trim();
  const email = String(input.email ?? "").trim().toLowerCase();
  const rawTarget =
    input.targetPriceLocal !== undefined
      ? input.targetPriceLocal
      : input.targetPriceInr;
  const notifyOnDrop =
    typeof input.notifyOnDrop === "boolean" ? input.notifyOnDrop : true;
  const preferredTimeWindow = normalizeTimeWindow(input.preferredTimeWindow);

  if (!routeId) {
    return NextResponse.json(
      { ok: false, error: "routeId is required" },
      { status: 400 }
    );
  }

  if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
    return NextResponse.json(
      { ok: false, error: "Please enter a valid email address" },
      { status: 400 }
    );
  }

  let parsedRawTarget: number | null = null;
  if (rawTarget === null || rawTarget === undefined || rawTarget === "") {
    parsedRawTarget = null;
  } else if (
    typeof rawTarget === "number" &&
    Number.isInteger(rawTarget) &&
    rawTarget >= 1 &&
    rawTarget <= 3000000
  ) {
    parsedRawTarget = rawTarget;
  } else {
    return NextResponse.json(
      {
        ok: false,
        error: "Please enter a valid whole-number target price.",
      },
      { status: 400 }
    );
  }

  // 3. Fail safely if Brevo env vars are missing on Vercel
  if (!isBrevoConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Email verification is temporarily unavailable. Please try again later.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const sql = getSql();
  if (!sql) {
    return NextResponse.json(
      { ok: false, error: "DATABASE_URL is not configured" },
      { status: 500 }
    );
  }

  try {
    await ensureDatabaseReady();

    // 4. Privacy-preserving SHA-256 hashes (no raw IP or raw email in rate table)
    const clientIp = getClientIp(request);
    const ipHash = sha256Hex(`ip:${clientIp}`);
    const emailHash = sha256Hex(`email:${email}`);

    // 5. Opportunistic cleanup + Neon-backed rate limits
    await sql`
      DELETE FROM subscription_rate_events
      WHERE created_at < NOW() - INTERVAL '48 hours'
    `;

    const [ip15Rows, email15Rows, email24Rows] = await Promise.all([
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
          AND created_at >= NOW() - INTERVAL '15 minutes'
      `,
      sql`
        SELECT COUNT(*)::int AS count
        FROM subscription_rate_events
        WHERE email_hash = ${emailHash}
          AND created_at >= NOW() - INTERVAL '24 hours'
      `,
    ]);

    if (Number(ip15Rows[0]?.count ?? 0) >= 5) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Too many alert requests from this network. Please wait 15 minutes and try again.",
        },
        { status: 429, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (Number(email15Rows[0]?.count ?? 0) >= 2) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "A confirmation email was recently sent to this address. Please check your inbox and spam folder.",
        },
        { status: 429, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (Number(email24Rows[0]?.count ?? 0) >= 5) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Daily verification email limit reached for this address. Please try again tomorrow.",
        },
        { status: 429, headers: { "Cache-Control": "no-store" } }
      );
    }

    // 6. Verify route exists
    const routeRows = await sql`
      SELECT route_id, origin, destination, depart_date, currency
      FROM tracked_routes
      WHERE route_id = ${routeId}
      LIMIT 1
    `;
    if (routeRows.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Route not found" },
        { status: 404 }
      );
    }

    const routeRow = routeRows[0] as Record<string, unknown>;
    const origin = String(routeRow.origin ?? "").trim().toUpperCase();
    const destination = String(routeRow.destination ?? "").trim().toUpperCase();
    const departDate = toDateOnly(routeRow.depart_date);
    const routeCurrency =
      String(routeRow.currency ?? "INR").trim().toUpperCase() || "INR";

    let targetPriceLocal: number | null = parsedRawTarget;
    if (targetPriceLocal !== null) {
      const bounds = getTargetBoundsForCurrency(routeCurrency);
      if (targetPriceLocal < bounds.min || targetPriceLocal > bounds.max) {
        return NextResponse.json(
          {
            ok: false,
            error: `Target price in ${routeCurrency} must be between ${bounds.min} and ${bounds.max}.`,
          },
          { status: 400 }
        );
      }
    }
    const targetPriceInr =
      targetPriceLocal !== null
        ? convertCurrency(targetPriceLocal, routeCurrency, "INR")
        : null;

    // 7. Single-use verification token
    const verificationToken = crypto.randomBytes(24).toString("hex");

    // 8. Safe upsert preserving existing verified subscribers
    const existingRows = await sql`
      SELECT id, is_active, verified_at
      FROM route_alert_subscriptions
      WHERE route_id = ${routeId}
        AND email = ${email}
      LIMIT 1
    `;

    if (existingRows.length === 0) {
      const newId = `sub_${crypto.randomBytes(8).toString("hex")}`;
      const unsubscribeToken = crypto.randomBytes(24).toString("hex");
      await sql`
        INSERT INTO route_alert_subscriptions (
          id,
          route_id,
          email,
          target_price_inr,
          target_price_local,
          currency,
          notify_on_drop,
          preferred_time_window,
          unsubscribe_token,
          is_active,
          verified_at,
          verification_token,
          verification_sent_at,
          pending_target_price_inr,
          pending_target_price_local,
          pending_notify_on_drop,
          pending_time_window,
          created_at,
          updated_at
        ) VALUES (
          ${newId},
          ${routeId},
          ${email},
          ${targetPriceInr},
          ${targetPriceLocal},
          ${routeCurrency},
          ${notifyOnDrop},
          ${preferredTimeWindow},
          ${unsubscribeToken},
          FALSE,
          NULL,
          ${verificationToken},
          NOW(),
          NULL,
          NULL,
          NULL,
          NULL,
          NOW(),
          NOW()
        )
      `;
    } else {
      const existing = existingRows[0] as Record<string, unknown>;
      const existingId = String(existing.id ?? "");
      const isVerifiedActive =
        Boolean(existing.is_active) && existing.verified_at !== null;

      if (isVerifiedActive) {
        await sql`
          UPDATE route_alert_subscriptions
          SET pending_target_price_inr = ${targetPriceInr},
              pending_target_price_local = ${targetPriceLocal},
              currency = ${routeCurrency},
              pending_notify_on_drop = ${notifyOnDrop},
              pending_time_window = ${preferredTimeWindow},
              verification_token = ${verificationToken},
              verification_sent_at = NOW(),
              updated_at = NOW()
          WHERE id = ${existingId}
        `;
      } else {
        await sql`
          UPDATE route_alert_subscriptions
          SET is_active = FALSE,
              target_price_inr = ${targetPriceInr},
              target_price_local = ${targetPriceLocal},
              currency = ${routeCurrency},
              notify_on_drop = ${notifyOnDrop},
              preferred_time_window = ${preferredTimeWindow},
              pending_target_price_inr = NULL,
              pending_target_price_local = NULL,
              pending_notify_on_drop = NULL,
              pending_time_window = NULL,
              verification_token = ${verificationToken},
              verification_sent_at = NOW(),
              updated_at = NOW()
          WHERE id = ${existingId}
        `;
      }
    }

    // 9. Record rate-limit event (hashed IP & email only)
    const rlId = `rl_${crypto.randomBytes(8).toString("hex")}`;
    await sql`
      INSERT INTO subscription_rate_events (id, ip_hash, email_hash, created_at)
      VALUES (${rlId}, ${ipHash}, ${emailHash}, NOW())
    `;

    // 10. Build verification URL and send email
    const appBase = (
      process.env.NEXT_PUBLIC_APP_URL || "https://avialedger.vercel.app"
    ).replace(/\/+$/, "");
    const verifyUrl = `${appBase}/api/subscriptions/verify?token=${encodeURIComponent(verificationToken)}`;

    const mailResult = await sendVerificationEmail({
      toEmail: email,
      origin,
      destination,
      departDate,
      targetPriceInr,
      targetPriceLocal,
      currency: routeCurrency,
      notifyOnDrop,
      preferredTimeWindow,
      verifyUrl,
    });

    if (!mailResult.ok) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Could not send verification email right now. Please try again later.",
        },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        status: "verification_sent",
        routeId,
        emailMasked: maskEmail(email),
        isActive: false,
        message:
          "Confirmation link sent. Click the link in your email to activate alerts.",
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: sanitizeError(err) },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
