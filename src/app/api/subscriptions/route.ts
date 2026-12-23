import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/lib/db/bootstrap";
import { getSql } from "@/lib/db/neon";

export const dynamic = "force-dynamic";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeError(err: unknown): string {
  const message =
    err instanceof Error ? err.message : "Database request failed";
  return message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[redacted-db-url]");
}

function maskEmail(email: string): string {
  const atIdx = email.indexOf("@");
  if (atIdx <= 0) return "***";
  return `${email.slice(0, 1)}***@${email.slice(atIdx + 1)}`;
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
  const routeId = String(input.routeId ?? "").trim();
  const email = String(input.email ?? "").trim().toLowerCase();
  const rawTarget = input.targetPriceInr;
  const notifyOnDrop =
    typeof input.notifyOnDrop === "boolean" ? input.notifyOnDrop : true;

  if (!routeId) {
    return NextResponse.json(
      { ok: false, error: "routeId is required" },
      { status: 400 }
    );
  }

  if (!email || !EMAIL_REGEX.test(email)) {
    return NextResponse.json(
      { ok: false, error: "Please enter a valid email address" },
      { status: 400 }
    );
  }

  let targetPriceInr: number | null = null;
  if (rawTarget === null || rawTarget === undefined || rawTarget === "") {
    targetPriceInr = null;
  } else if (
    typeof rawTarget === "number" &&
    Number.isInteger(rawTarget) &&
    rawTarget >= 500 &&
    rawTarget <= 500000
  ) {
    targetPriceInr = rawTarget;
  } else {
    return NextResponse.json(
      {
        ok: false,
        error: "targetPriceInr must be null or an integer between 500 and 500000",
      },
      { status: 400 }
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

    const routeRows = await sql`
      SELECT route_id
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

    const newId = `sub_${crypto.randomBytes(8).toString("hex")}`;
    const unsubscribeToken = crypto.randomBytes(24).toString("hex");

    const upserted = await sql`
      INSERT INTO route_alert_subscriptions (
        id,
        route_id,
        email,
        target_price_inr,
        notify_on_drop,
        unsubscribe_token,
        is_active,
        created_at,
        updated_at
      ) VALUES (
        ${newId},
        ${routeId},
        ${email},
        ${targetPriceInr},
        ${notifyOnDrop},
        ${unsubscribeToken},
        TRUE,
        NOW(),
        NOW()
      )
      ON CONFLICT (route_id, email)
      DO UPDATE SET
        target_price_inr = EXCLUDED.target_price_inr,
        notify_on_drop = EXCLUDED.notify_on_drop,
        is_active = TRUE,
        updated_at = NOW()
      RETURNING id, route_id, target_price_inr, notify_on_drop, is_active
    `;

    const row = upserted[0] as Record<string, unknown>;
    return NextResponse.json(
      {
        ok: true,
        subscriptionId: String(row.id ?? newId),
        routeId: String(row.route_id ?? routeId),
        targetPriceInr:
          row.target_price_inr !== null && row.target_price_inr !== undefined
            ? Number(row.target_price_inr)
            : null,
        notifyOnDrop: Boolean(row.notify_on_drop),
        emailMasked: maskEmail(email),
        isActive: true,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: sanitizeError(err) },
      { status: 500 }
    );
  }
}
