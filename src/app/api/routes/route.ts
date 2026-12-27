import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  buildSyntheticRoute,
  SEEDED_INTERVALS,
  SEEDED_POLL_RUNS,
  SEEDED_ROUTES,
} from "@/lib/data/flights";
import {
  ensureDatabaseReady,
  mapIntervalRow,
  mapPollRunRow,
  mapRouteRow,
} from "@/lib/db/bootstrap";
import { getSql } from "@/lib/db/neon";
import { addRouteSchema } from "@/lib/validation/routeSchema";
import { sanitizeDailyFlights } from "@/lib/flights";
import { convertCurrency } from "@/lib/regions";
import type { PollRun, PriceInterval, TrackedRoute } from "@/lib/types";

export const dynamic = "force-dynamic";

const MAX_SPARKLINE_POINTS = 24;

function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "unknown";
}

function sanitizeError(_err: unknown): string {
  return "Database request failed";
}

function toIsoOrNull(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

function downsampleSeries<T>(items: T[], maxPoints: number): T[] {
  if (items.length <= maxPoints) return items;
  const out: T[] = [];
  const lastIdx = items.length - 1;
  for (let i = 0; i < maxPoints; i += 1) {
    const idx = Math.round((i / (maxPoints - 1)) * lastIdx);
    out.push(items[idx]);
  }
  return out;
}

function dedupeIntervalsByMinute(list: PriceInterval[]): PriceInterval[] {
  const byMin = new Map<number, PriceInterval>();
  for (const iv of list) {
    const k = Math.floor(new Date(iv.validFrom).getTime() / 60000);
    const prev = byMin.get(k);
    if (!prev || iv.priceInr < prev.priceInr) {
      byMin.set(k, iv);
    }
  }
  return Array.from(byMin.values()).sort(
    (a, b) => new Date(a.validFrom).getTime() - new Date(b.validFrom).getTime()
  );
}

function enrichRoutesWithStats(
  routes: TrackedRoute[],
  intervals: PriceInterval[],
  lastCheckedByRouteId?: Map<string, string | null>,
  summaryMode = false,
  totalCountByRouteId?: Map<string, number>
): TrackedRoute[] {
  const byRoute = new Map<string, PriceInterval[]>();
  for (const iv of intervals) {
    const list = byRoute.get(iv.routeId);
    if (list) list.push(iv);
    else byRoute.set(iv.routeId, [iv]);
  }

  return routes.map((route) => {
    const list = byRoute.get(route.routeId) ?? [];
    let low: PriceInterval | null = null;
    let high: PriceInterval | null = null;
    let activeCheapest: PriceInterval | null = null;
    let latest: PriceInterval | null = null;

    for (const iv of list) {
      if (!low || iv.priceInr < low.priceInr) low = iv;
      if (!high || iv.priceInr > high.priceInr) high = iv;
      if (iv.validTo === null) {
        if (
          !activeCheapest ||
          iv.priceInr < activeCheapest.priceInr ||
          (iv.priceInr === activeCheapest.priceInr &&
            iv.validFrom > activeCheapest.validFrom)
        ) {
          activeCheapest = iv;
        }
      }
      if (!latest || iv.validFrom > latest.validFrom) latest = iv;
    }

    const best = activeCheapest ?? latest;
    const currentPriceInr = best ? best.priceInr : route.slot5TypicalInr;
    const currentPriceLocal = best
      ? (best.priceLocal ?? best.priceInr)
      : (route.slot5TypicalLocal ?? route.slot5TypicalInr);
    const historicalLowLocal = low ? (low.priceLocal ?? low.priceInr) : null;
    const historicalHighLocal = high ? (high.priceLocal ?? high.priceInr) : null;
    const baseTyp =
      route.slot5TypicalLocal && route.slot5TypicalLocal > 0
        ? route.slot5TypicalLocal
        : route.slot5TypicalInr;
    const baseCur =
      route.slot5TypicalLocal && route.slot5TypicalLocal > 0
        ? currentPriceLocal
        : currentPriceInr;
    const pctVsTypical =
      baseTyp > 0 ? Math.round(((baseCur - baseTyp) / baseTyp) * 1000) / 10 : 0;

    const base: TrackedRoute = {
      ...route,
      ...(summaryMode ? { dailyHistory: [] } : {}),
      historicalLowInr: low ? low.priceInr : null,
      historicalLowLocal,
      historicalLowAt: low ? low.validFrom : null,
      historicalHighInr: high ? high.priceInr : null,
      historicalHighLocal,
      historicalHighAt: high ? high.validFrom : null,
      lastCheckedAt: lastCheckedByRouteId?.get(route.routeId) ?? null,
      currentPriceInr,
      currentPriceLocal,
      currentBestAirlineCode: best ? best.airlineCode : null,
      currentBestAirlineName: best ? best.airlineName : null,
      currentBestFlightNumbers: best ? best.flightNumbers : null,
      currentBestStops: best ? best.stops : null,
      pctVsTypical,
      intervalCount: totalCountByRouteId?.get(route.routeId) ?? list.length,
    };

    if (summaryMode) {
      const deduped = dedupeIntervalsByMinute(list);
      const sampled = downsampleSeries(deduped, MAX_SPARKLINE_POINTS);
      base.sparklinePoints = sampled.map((s) => s.priceLocal ?? s.priceInr);
      base.sparklineDaysToDepart = sampled.map((s) => s.daysToDepart);
    }

    return base;
  });
}

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const view = sp.get("view");
  const isSummary = view === "summary" || sp.get("summary") === "1";
  const slugFilter = sp.get("slug")?.trim().toLowerCase() ?? "";
  const posFilter = sp.get("pos")?.trim().toUpperCase().slice(0, 2) ?? "";
  const isFresh = sp.get("fresh") === "1";

  const sql = getSql();
  if (!sql) {
    if (slugFilter) {
      const matched = enrichRoutesWithStats(
        SEEDED_ROUTES,
        SEEDED_INTERVALS
      ).filter((r) => r.slug.toLowerCase() === slugFilter);
      const ids = new Set(matched.map((r) => r.routeId));
      return NextResponse.json(
        {
          source: "mock",
          routes: matched,
          intervals: SEEDED_INTERVALS.filter((iv) => ids.has(iv.routeId)),
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    if (isSummary) {
      return NextResponse.json(
        {
          source: "mock",
          view: "summary",
          routes: enrichRoutesWithStats(
            SEEDED_ROUTES,
            SEEDED_INTERVALS,
            undefined,
            true
          ),
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        source: "mock",
        routes: enrichRoutesWithStats(SEEDED_ROUTES, SEEDED_INTERVALS),
        intervals: SEEDED_INTERVALS,
        pollRuns: SEEDED_POLL_RUNS,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    await ensureDatabaseReady();

    // Slim summary mode: excludes large JSONB columns and uses a window query for <=24 sparkline points/route
    if (isSummary) {
      const [routeRows, intervalRows] = await Promise.all([
        sql`
          SELECT
            route_id,
            origin,
            destination,
            depart_date,
            cabin,
            stops_bucket,
            currency,
            pos_country,
            target_price_inr,
            subscriber_count,
            last_checked_at,
            created_at,
            slot5_typical_inr,
            slot5_low_inr,
            slot5_high_inr,
            slot5_typical_local,
            slot5_low_local,
            slot5_high_local
          FROM tracked_routes
          ORDER BY created_at DESC
        `,
        sql`
          WITH ranked AS (
            SELECT
              interval_id,
              route_id,
              itinerary_rank,
              airline_code,
              flight_numbers,
              stops,
              duration_min,
              price_inr,
              price_local,
              currency,
              source_layer,
              is_verified,
              valid_from,
              valid_to,
              days_to_depart,
              ROW_NUMBER() OVER (PARTITION BY route_id ORDER BY valid_from DESC) AS rn_desc,
              ROW_NUMBER() OVER (PARTITION BY route_id ORDER BY price_inr ASC, valid_from DESC) AS rn_low,
              ROW_NUMBER() OVER (PARTITION BY route_id ORDER BY price_inr DESC, valid_from DESC) AS rn_high
            FROM price_intervals
          ),
          totals AS (
            SELECT route_id, COUNT(*)::int AS total_count
            FROM price_intervals
            GROUP BY route_id
          )
          SELECT
            r.interval_id,
            r.route_id,
            r.itinerary_rank,
            r.airline_code,
            r.flight_numbers,
            r.stops,
            r.duration_min,
            r.price_inr,
            r.price_local,
            r.currency,
            r.source_layer,
            r.is_verified,
            r.valid_from,
            r.valid_to,
            r.days_to_depart,
            t.total_count
          FROM ranked r
          JOIN totals t ON t.route_id = r.route_id
          WHERE r.rn_desc <= 24 OR r.rn_low = 1 OR r.rn_high = 1 OR r.valid_to IS NULL
          ORDER BY r.valid_from ASC
        `,
      ]);

      const rawRoutes = routeRows.map((row) =>
        mapRouteRow(row as Record<string, unknown>)
      );
      const lastCheckedByRouteId = new Map<string, string | null>();
      for (const row of routeRows) {
        const rec = row as Record<string, unknown>;
        lastCheckedByRouteId.set(
          String(rec.route_id ?? ""),
          toIsoOrNull(rec.last_checked_at)
        );
      }

      const totalCountByRouteId = new Map<string, number>();
      const intervals = intervalRows.map((row) => {
        const rec = row as Record<string, unknown>;
        const rid = String(rec.route_id ?? "");
        if (rid && !totalCountByRouteId.has(rid)) {
          totalCountByRouteId.set(rid, Number(rec.total_count ?? 0));
        }
        return mapIntervalRow(rec);
      });
      const routes = enrichRoutesWithStats(
        rawRoutes,
        intervals,
        lastCheckedByRouteId,
        true,
        totalCountByRouteId
      );

      return NextResponse.json(
        {
          source: "live",
          view: "summary",
          routes,
        },
        {
          headers: {
            "Cache-Control": isFresh
              ? "no-store"
              : "public, s-maxage=30, stale-while-revalidate=120",
          },
        }
      );
    }

    // Single-route detail mode: narrow indexed SQL lookup for the requested slug only
    if (slugFilter) {
      const parsedSlug = /^([a-z]{3})-([a-z]{3})-(\d{4}-\d{2}-\d{2})$/.exec(
        slugFilter
      );
      const routeRows = parsedSlug
        ? await sql`
            SELECT *
            FROM tracked_routes
            WHERE UPPER(origin) = ${parsedSlug[1].toUpperCase()}
              AND UPPER(destination) = ${parsedSlug[2].toUpperCase()}
              AND depart_date = ${parsedSlug[3]}
            ORDER BY created_at DESC
          `
        : await sql`
            SELECT *
            FROM tracked_routes
            ORDER BY created_at DESC
          `;

      const slugMatches = routeRows.filter((row) => {
        const mapped = mapRouteRow(row as Record<string, unknown>);
        return mapped.slug.toLowerCase() === slugFilter;
      });

      const matchedRow =
        (posFilter
          ? slugMatches.find(
              (row) =>
                String((row as Record<string, unknown>).pos_country ?? "")
                  .trim()
                  .toUpperCase()
                  .slice(0, 2) === posFilter
            )
          : undefined) ?? slugMatches[0];

      if (!matchedRow) {
        return NextResponse.json(
          { source: "live", routes: [], intervals: [] },
          { headers: { "Cache-Control": "no-store" } }
        );
      }

      const matchedRoute = mapRouteRow(matchedRow as Record<string, unknown>);
      const rec = matchedRow as Record<string, unknown>;
      const lastCheckedByRouteId = new Map<string, string | null>([
        [matchedRoute.routeId, toIsoOrNull(rec.last_checked_at)],
      ]);

      const intervalRows = await sql`
        SELECT *
        FROM price_intervals
        WHERE route_id = ${matchedRoute.routeId}
        ORDER BY valid_from ASC
      `;

      const intervals = intervalRows.map((row) =>
        mapIntervalRow(row as Record<string, unknown>)
      );
      const routes = enrichRoutesWithStats(
        [matchedRoute],
        intervals,
        lastCheckedByRouteId,
        false
      ).map((r) => ({
        ...r,
        latestFlights: sanitizeDailyFlights(rec.latest_flights),
        latestFlightsUpdatedAt: toIsoOrNull(rec.latest_flights_updated_at),
      }));

      return NextResponse.json(
        {
          source: "live",
          routes,
          intervals,
        },
        {
          headers: {
            "Cache-Control": isFresh
              ? "no-store"
              : "public, s-maxage=20, stale-while-revalidate=120",
          },
        }
      );
    }

    // Default full mode
    const [routeRows, intervalRows, pollRows] = await Promise.all([
      sql`
        SELECT *
        FROM tracked_routes
        ORDER BY created_at DESC
      `,
      sql`
        SELECT *
        FROM price_intervals
        ORDER BY valid_from ASC
      `,
      sql`
        SELECT *
        FROM poll_runs
        ORDER BY polled_at DESC
        LIMIT 200
      `,
    ]);

    const rawRoutes = routeRows.map((row) =>
      mapRouteRow(row as Record<string, unknown>)
    );
    const lastCheckedByRouteId = new Map<string, string | null>();
    for (const row of routeRows) {
      const rec = row as Record<string, unknown>;
      lastCheckedByRouteId.set(
        String(rec.route_id ?? ""),
        toIsoOrNull(rec.last_checked_at)
      );
    }
    const routePairById = new Map<string, string>();
    for (const r of rawRoutes) {
      routePairById.set(r.routeId, `${r.origin}-${r.destination}`);
    }

    const intervals = intervalRows.map((row) =>
      mapIntervalRow(row as Record<string, unknown>)
    );
    const routes = enrichRoutesWithStats(
      rawRoutes,
      intervals,
      lastCheckedByRouteId
    );
    const pollRuns = pollRows.map((row) =>
      mapPollRunRow(row as Record<string, unknown>, routePairById)
    );

    return NextResponse.json(
      {
        source: "live",
        routes,
        intervals,
        pollRuns,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: sanitizeError(err) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON request body" },
      { status: 400 }
    );
  }

  const parsed = addRouteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "Validation failed",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const origin = parsed.data.origin.toUpperCase();
  const destination = parsed.data.destination.toUpperCase();
  const departDate = parsed.data.departDate;
  const stopsBucket = parsed.data.stopsBucket;
  const posCountry = (parsed.data.posCountry ?? "IN").toUpperCase();
  const currency = (parsed.data.currency ?? "INR").toUpperCase();
  const rawTargetLocal =
    parsed.data.targetPriceLocal ?? parsed.data.targetPriceInr ?? null;
  const targetPriceInr =
    rawTargetLocal !== null
      ? convertCurrency(rawTargetLocal, currency, "INR")
      : undefined;

  const synthetic = buildSyntheticRoute({
    origin,
    destination,
    departDate,
    stopsBucket,
    targetPriceInr,
  });

  const sql = getSql();
  if (!sql) {
    return NextResponse.json(
      {
        source: "mock",
        route: {
          ...synthetic.route,
          posCountry,
          currency,
          routeKey: parsed.data.routeKey,
        },
        intervals: synthetic.intervals,
        pollRun: synthetic.pollRun,
      },
      { status: 201 }
    );
  }

  try {
    await ensureDatabaseReady();

    // Lightweight per-IP rate limit (max 6 new routes/hour) reusing subscription_rate_events
    const ipHash = sha256Hex(`route-ip:${getClientIp(request)}`);
    const [existingRouteRows, rateRows] = await Promise.all([
      sql`
        SELECT route_id
        FROM tracked_routes
        WHERE origin = ${origin}
          AND destination = ${destination}
          AND depart_date = ${departDate}
          AND return_date IS NULL
          AND cabin = ${"ECONOMY"}
          AND stops_bucket = ${stopsBucket}
          AND currency = ${currency}
          AND pos_country = ${posCountry}
        LIMIT 1
      `,
      sql`
        SELECT COUNT(*)::int AS count
        FROM subscription_rate_events
        WHERE ip_hash = ${ipHash}
          AND created_at >= NOW() - INTERVAL '1 hour'
      `,
    ]);
    const isNewRoute = existingRouteRows.length === 0;

    if (isNewRoute && Number(rateRows[0]?.count ?? 0) >= 6) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Rate limit reached: you can add up to 6 new routes per hour. Please try again later.",
        },
        { status: 429, headers: { "Cache-Control": "no-store" } }
      );
    }

    const routeIdToInsert =
      posCountry === "IN" && currency === "INR"
        ? synthetic.route.routeId
        : `${synthetic.route.routeId}-${posCountry.toLowerCase()}-${currency.toLowerCase()}`;
    const slot5TypLocal =
      currency === "INR"
        ? synthetic.route.slot5TypicalInr
        : convertCurrency(synthetic.route.slot5TypicalInr, "INR", currency);
    const slot5LowLocal =
      currency === "INR"
        ? synthetic.route.slot5LowInr
        : convertCurrency(synthetic.route.slot5LowInr, "INR", currency);
    const slot5HighLocal =
      currency === "INR"
        ? synthetic.route.slot5HighInr
        : convertCurrency(synthetic.route.slot5HighInr, "INR", currency);

    const upsertedRows = await sql`
      INSERT INTO tracked_routes (
        route_id,
        origin,
        destination,
        depart_date,
        return_date,
        cabin,
        stops_bucket,
        currency,
        pos_country,
        target_price_inr,
        slot5_typical_inr,
        slot5_low_inr,
        slot5_high_inr,
        slot5_typical_local,
        slot5_low_local,
        slot5_high_local,
        slot5_history,
        subscriber_count,
        poll_tier,
        last_checked_at,
        next_poll_at,
        consecutive_fails,
        created_at
      ) VALUES (
        ${routeIdToInsert},
        ${origin},
        ${destination},
        ${departDate},
        ${null},
        ${"ECONOMY"},
        ${stopsBucket},
        ${currency},
        ${posCountry},
        ${targetPriceInr ?? null},
        ${synthetic.route.slot5TypicalInr},
        ${synthetic.route.slot5LowInr},
        ${synthetic.route.slot5HighInr},
        ${slot5TypLocal},
        ${slot5LowLocal},
        ${slot5HighLocal},
        ${JSON.stringify(synthetic.route.dailyHistory)}::jsonb,
        ${1},
        ${"STANDARD"},
        NOW(),
        NOW() + INTERVAL '4 hours',
        ${0},
        NOW()
      )
      ON CONFLICT (
        origin,
        destination,
        depart_date,
        return_date,
        cabin,
        stops_bucket,
        currency,
        pos_country
      )
      DO UPDATE SET
        subscriber_count = tracked_routes.subscriber_count + 1,
        target_price_inr = COALESCE(EXCLUDED.target_price_inr, tracked_routes.target_price_inr)
      RETURNING *
    `;

    const routeRow = upsertedRows[0] as Record<string, unknown>;
    const hydratedRoute = mapRouteRow(routeRow);
    const routePairById = new Map<string, string>([
      [hydratedRoute.routeId, `${origin}-${destination}`],
    ]);

    const [, existingIntervals] = await Promise.all([
      isNewRoute
        ? sql`
            INSERT INTO subscription_rate_events (id, ip_hash, email_hash, created_at)
            VALUES (${`rrl_${crypto.randomBytes(8).toString("hex")}`}, ${ipHash}, ${sha256Hex(`route:${hydratedRoute.routeId}`)}, NOW())
          `
        : Promise.resolve([]),
      sql`
        SELECT COUNT(*)::int AS count
        FROM price_intervals
        WHERE route_id = ${hydratedRoute.routeId}
      `,
    ]);
    const intervalCount = Number(existingIntervals[0]?.count ?? 0);

    let insertedPollRun: PollRun | null = null;

    if (intervalCount === 0) {
      const nowIso = new Date().toISOString();
      const departMs = new Date(`${departDate}T08:00:00+05:30`).getTime();
      const daysToDepart = Math.max(
        1,
        Math.round((departMs - Date.now()) / 86400000)
      );
      const seedIntervalId = `${hydratedRoute.routeId}-seed-001`;
      const seedRunId = `poll-seed-${hydratedRoute.routeId}-${Date.now()}`;

      await sql`
        INSERT INTO price_intervals (
          interval_id,
          route_id,
          itinerary_rank,
          airline_code,
          flight_numbers,
          stops,
          duration_min,
          price_inr,
          price_local,
          currency,
          source_layer,
          is_verified,
          valid_from,
          valid_to,
          days_to_depart
        ) VALUES (
          ${seedIntervalId},
          ${hydratedRoute.routeId},
          ${1},
          ${"6E"},
          ${"6E-SEED"},
          ${stopsBucket === "ONE_STOP" ? 1 : 0},
          ${150},
          ${hydratedRoute.slot5TypicalInr},
          ${hydratedRoute.slot5TypicalLocal ?? slot5TypLocal},
          ${hydratedRoute.currency},
          ${"slot5_seed"},
          ${false},
          ${nowIso},
          ${null},
          ${daysToDepart}
        )
        ON CONFLICT (interval_id) DO NOTHING
      `;

      const pollInserted = await sql`
        INSERT INTO poll_runs (
          run_id,
          route_id,
          polled_at,
          status,
          latency_ms,
          worker_region
        ) VALUES (
          ${seedRunId},
          ${hydratedRoute.routeId},
          ${nowIso},
          ${"OK"},
          ${synthetic.pollRun.latencyMs},
          ${"bom1"}
        )
        RETURNING *
      `;
      if (pollInserted[0]) {
        insertedPollRun = mapPollRunRow(
          pollInserted[0] as Record<string, unknown>,
          routePairById
        );
      }
    }

    const hydratedIntervalRows = await sql`
      SELECT *
      FROM price_intervals
      WHERE route_id = ${hydratedRoute.routeId}
      ORDER BY valid_from ASC
    `;

    const hydratedIntervals: PriceInterval[] = hydratedIntervalRows.map((row) =>
      mapIntervalRow(row as Record<string, unknown>)
    );

    return NextResponse.json(
      {
        source: "live",
        route: hydratedRoute,
        intervals: hydratedIntervals,
        pollRun: insertedPollRun,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: sanitizeError(err) },
      { status: 500 }
    );
  }
}
