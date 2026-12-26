import { NextRequest, NextResponse } from "next/server";
import { ensureDatabaseReady } from "@/lib/db/bootstrap";
import { getSql } from "@/lib/db/neon";

export const dynamic = "force-dynamic";

const FLIGHT_CODE_REGEX = /^[A-Z0-9]{2,3}\d{1,4}[A-Z]?$/;

const IATA_TO_ICAO: Record<string, string> = {
  "6E": "IGO",
  AI: "AIC",
  IX: "AXB",
  QP: "AKJ",
  SG: "SEJ",
  UK: "VTI",
  EK: "UAE",
  EY: "ETD",
  QR: "QTR",
  FZ: "FDB",
  AA: "AAL",
  DL: "DAL",
  UA: "UAL",
  BA: "BAW",
  VS: "VIR",
  LH: "DLH",
  AF: "AFR",
  KL: "KLM",
  SQ: "SIA",
  LX: "SWR",
  IB: "IBE",
  CX: "CPA",
  QF: "QFA",
  NH: "ANA",
  JL: "JAL",
};

interface AdsbdbAirline {
  name?: string | null;
  iata?: string | null;
  icao?: string | null;
  country?: string | null;
}

interface AdsbdbAirport {
  iata_code?: string | null;
  icao_code?: string | null;
  name?: string | null;
  municipality?: string | null;
  country_name?: string | null;
}

interface AdsbdbFlightRoute {
  callsign?: string | null;
  callsign_iata?: string | null;
  callsign_icao?: string | null;
  airline?: AdsbdbAirline | null;
  origin?: AdsbdbAirport | null;
  destination?: AdsbdbAirport | null;
}

interface AdsbdbPayload {
  response?: {
    flightroute?: AdsbdbFlightRoute | null;
  } | null;
}

interface TrackedMatch {
  routeId: string;
  origin: string;
  destination: string;
  departDate: string;
  currentPriceInr: number | null;
  historicalLowInr: number | null;
  historicalLowAt: string | null;
  historicalHighInr: number | null;
  historicalHighAt: string | null;
  sourceLayer: string | null;
  lastCheckedAt: string | null;
}

function toDateOnly(value: unknown): string {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return String(value ?? "").slice(0, 10);
}

function toIsoOrNull(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function normalizeText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : null;
}

function sanitizeSourceLabel(raw: unknown): string | null {
  const normalized = normalizeText(raw);
  if (!normalized) return null;
  const s = normalized.toLowerCase();
  if (s.includes("seed") || s.includes("backfill")) return "baseline";
  return "automatic";
}

async function fetchAdsbdb(
  callsign: string
): Promise<{ status: number; flightroute: AdsbdbFlightRoute | null }> {
  const url = `https://api.adsbdb.com/v0/callsign/${encodeURIComponent(callsign)}`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": "AviaLedger/1.0",
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(8000),
    next: { revalidate: 86400 },
  });

  if (res.status === 404) {
    return { status: 404, flightroute: null };
  }
  if (!res.ok) {
    return { status: res.status, flightroute: null };
  }

  const payload = (await res.json()) as AdsbdbPayload;
  const flightroute = payload?.response?.flightroute ?? null;
  if (!flightroute || !flightroute.origin || !flightroute.destination) {
    return { status: 404, flightroute: null };
  }

  return { status: 200, flightroute };
}

async function findTrackedMatches(
  originIata: string,
  destIata: string
): Promise<TrackedMatch[]> {
  const sql = getSql();
  if (!sql) return [];

  try {
    await ensureDatabaseReady();
    const rows = await sql`
      SELECT
        tr.route_id,
        tr.origin,
        tr.destination,
        tr.depart_date,
        tr.last_checked_at,
        cur.price_inr AS current_price_inr,
        cur.source_layer AS source_layer,
        low_iv.price_inr AS historical_low_inr,
        low_iv.valid_from AS historical_low_at,
        high_iv.price_inr AS historical_high_inr,
        high_iv.valid_from AS historical_high_at
      FROM tracked_routes tr
      LEFT JOIN LATERAL (
        SELECT pi.price_inr, pi.source_layer
        FROM price_intervals pi
        WHERE pi.route_id = tr.route_id
          AND pi.valid_to IS NULL
        ORDER BY pi.price_inr ASC, pi.valid_from DESC
        LIMIT 1
      ) cur ON true
      LEFT JOIN LATERAL (
        SELECT pi.price_inr, pi.valid_from
        FROM price_intervals pi
        WHERE pi.route_id = tr.route_id
        ORDER BY pi.price_inr ASC, pi.valid_from DESC
        LIMIT 1
      ) low_iv ON true
      LEFT JOIN LATERAL (
        SELECT pi.price_inr, pi.valid_from
        FROM price_intervals pi
        WHERE pi.route_id = tr.route_id
        ORDER BY pi.price_inr DESC, pi.valid_from DESC
        LIMIT 1
      ) high_iv ON true
      WHERE UPPER(tr.origin) = ${originIata}
        AND UPPER(tr.destination) = ${destIata}
        AND tr.subscriber_count > 0
        AND tr.depart_date >= CURRENT_DATE
      ORDER BY tr.depart_date ASC
    `;

    return rows.map((row) => ({
      routeId: String(row.route_id ?? ""),
      origin: String(row.origin ?? "").trim().toUpperCase(),
      destination: String(row.destination ?? "").trim().toUpperCase(),
      departDate: toDateOnly(row.depart_date),
      currentPriceInr: toNumberOrNull(row.current_price_inr),
      historicalLowInr: toNumberOrNull(row.historical_low_inr),
      historicalLowAt: toIsoOrNull(row.historical_low_at),
      historicalHighInr: toNumberOrNull(row.historical_high_inr),
      historicalHighAt: toIsoOrNull(row.historical_high_at),
      sourceLayer: sanitizeSourceLabel(row.source_layer),
      lastCheckedAt: toIsoOrNull(row.last_checked_at),
    }));
  } catch {
    return [];
  }
}

export async function GET(request: NextRequest) {
  const rawCode = request.nextUrl.searchParams.get("code") ?? "";
  const normalized = rawCode.trim().toUpperCase().replace(/[\s-]+/g, "");

  if (!normalized || !FLIGHT_CODE_REGEX.test(normalized)) {
    return NextResponse.json(
      {
        ok: false,
        error: "Invalid flight number format (e.g. EK501, AI101, 6E1453)",
      },
      { status: 400 }
    );
  }

  let lookupResult: { status: number; flightroute: AdsbdbFlightRoute | null };
  try {
    lookupResult = await fetchAdsbdb(normalized);

    if (lookupResult.status !== 200 || !lookupResult.flightroute) {
      const prefix = normalized.slice(0, 2);
      const rest = normalized.slice(2);
      const icaoPrefix = IATA_TO_ICAO[prefix];
      if (icaoPrefix && /^\d/.test(rest)) {
        lookupResult = await fetchAdsbdb(`${icaoPrefix}${rest}`);
      }
    }
  } catch {
    return NextResponse.json(
      { ok: false, error: "Flight lookup service is temporarily unavailable." },
      { status: 502 }
    );
  }

  if (lookupResult.status === 404 || !lookupResult.flightroute) {
    return NextResponse.json(
      {
        ok: false,
        error: "Flight route not found. Check the flight number and try again.",
        query: normalized,
      },
      { status: 404 }
    );
  }

  if (lookupResult.status !== 200) {
    return NextResponse.json(
      {
        ok: false,
        error: "Flight lookup service is temporarily unavailable.",
        query: normalized,
      },
      { status: 502 }
    );
  }

  const fr = lookupResult.flightroute;
  const originIata = (normalizeText(fr.origin?.iata_code) ?? "").toUpperCase();
  const destIata = (normalizeText(fr.destination?.iata_code) ?? "").toUpperCase();

  const flight = {
    callsign: normalizeText(fr.callsign) ?? normalized,
    callsignIata: normalizeText(fr.callsign_iata),
    callsignIcao: normalizeText(fr.callsign_icao),
  };

  const airline = {
    name: normalizeText(fr.airline?.name),
    iata: normalizeText(fr.airline?.iata),
    icao: normalizeText(fr.airline?.icao),
    country: normalizeText(fr.airline?.country),
  };

  const origin = {
    iata: originIata,
    icao: normalizeText(fr.origin?.icao_code),
    name: normalizeText(fr.origin?.name),
    city: normalizeText(fr.origin?.municipality),
    country: normalizeText(fr.origin?.country_name),
  };

  const destination = {
    iata: destIata,
    icao: normalizeText(fr.destination?.icao_code),
    name: normalizeText(fr.destination?.name),
    city: normalizeText(fr.destination?.municipality),
    country: normalizeText(fr.destination?.country_name),
  };

  const trackedMatches =
    originIata && destIata ? await findTrackedMatches(originIata, destIata) : [];

  return NextResponse.json(
    {
      ok: true,
      query: normalized,
      flight,
      airline,
      origin,
      destination,
      trackedMatches,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    }
  );
}
