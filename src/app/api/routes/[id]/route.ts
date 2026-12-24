import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/lib/db/bootstrap";
import { getSql } from "@/lib/db/neon";

export const dynamic = "force-dynamic";

function sanitizeError(err: unknown): string {
  const message =
    err instanceof Error ? err.message : "Database update failed";
  return message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[redacted-db-url]");
}

function isAuthorizedAdmin(request: NextRequest): boolean {
  const expected = (process.env.AVIALEDGER_ADMIN_TOKEN ?? "").trim();
  if (!expected) return false;

  const authHeader = request.headers.get("authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return false;
  const provided = authHeader.slice(7).trim();
  if (!provided) return false;

  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(provided, "utf8");
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isAuthorizedAdmin(request)) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { id } = await context.params;
  const routeId = String(id ?? "").trim();
  if (!routeId) {
    return NextResponse.json(
      { ok: false, error: "Route ID is required" },
      { status: 400 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON request body" },
      { status: 400 }
    );
  }

  const rawTarget = (body as Record<string, unknown> | null)?.targetPriceInr;
  let targetPriceInr: number | null = null;

  if (rawTarget === null || rawTarget === undefined) {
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
    const updatedRows = await sql`
      UPDATE tracked_routes
      SET target_price_inr = ${targetPriceInr}
      WHERE route_id = ${routeId}
      RETURNING route_id, target_price_inr
    `;

    if (updatedRows.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Route not found" },
        { status: 404 }
      );
    }

    const row = updatedRows[0] as Record<string, unknown>;
    return NextResponse.json(
      {
        ok: true,
        routeId: String(row.route_id ?? routeId),
        targetPriceInr:
          row.target_price_inr !== null && row.target_price_inr !== undefined
            ? Number(row.target_price_inr)
            : null,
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
