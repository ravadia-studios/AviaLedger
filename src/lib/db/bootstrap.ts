import {
  SEEDED_INTERVALS,
  SEEDED_POLL_RUNS,
  SEEDED_ROUTES,
} from "@/lib/data/flights";
import { getSql, type NeonSqlClient } from "@/lib/db/neon";
import { getAirportCityName } from "@/lib/airports";
import { buildRouteSlug, normalizeRouteKey } from "@/lib/format";
import type {
  CabinClass,
  DailyBaselinePoint,
  PollRun,
  PollStatus,
  PriceInterval,
  SourceLayer,
  StopsBucket,
  TrackedRoute,
} from "@/lib/types";

const AIRLINE_NAMES: Record<string, string> = {
  "6E": "IndiGo",
  AI: "Air India",
  QP: "Akasa Air",
  IX: "Air India Express",
  EK: "Emirates",
  SQ: "Singapore Airlines",
  UK: "Vistara",
  SG: "SpiceJet",
};

export function getAirportCity(iata: string): string {
  return getAirportCityName(iata);
}

export function getAirlineName(code: string): string {
  const upper = code.trim().toUpperCase();
  return AIRLINE_NAMES[upper] ?? upper;
}

function toDateOnly(value: unknown): string {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  const str = String(value ?? "");
  return str.slice(0, 10);
}

function toIsoString(value: unknown): string {
  if (value instanceof Date) {
    return value.toISOString();
  }
  const parsed = new Date(String(value ?? ""));
  return Number.isNaN(parsed.getTime())
    ? new Date().toISOString()
    : parsed.toISOString();
}

function normalizeSourceLayer(raw: unknown): SourceLayer {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return "SLOT5_BACKFILL";
  const lower = trimmed.toLowerCase();
  if (lower.includes("seed") || lower.includes("backfill")) {
    return "SLOT5_BACKFILL";
  }
  return "GOOGLE_FLIGHTS_WEB";
}

function normalizePollStatus(raw: unknown): PollStatus {
  const val = String(raw ?? "").toUpperCase();
  if (
    val === "OK" ||
    val === "EMPTY_PARSE" ||
    val === "GRPC_13" ||
    val === "HTTP_429" ||
    val === "TIMEOUT"
  ) {
    return val;
  }
  return "EMPTY_PARSE";
}

function pollMetaForStatus(status: PollStatus): {
  httpCode: number | null;
  errorSummary?: string;
} {
  switch (status) {
    case "OK":
      return { httpCode: 200 };
    case "EMPTY_PARSE":
      return {
        httpCode: 200,
        errorSummary: "Slot-5 itinerary array returned 0 rows; skipped SCD-2 insert",
      };
    case "GRPC_13":
      return {
        httpCode: 500,
        errorSummary: "Upstream gRPC INTERNAL (code 13) during batch fare decode",
      };
    case "HTTP_429":
      return {
        httpCode: 429,
        errorSummary: "Rate limited by Google Flights edge; exponential backoff queued",
      };
    case "TIMEOUT":
      return {
        httpCode: 504,
        errorSummary: "Worker exceeded 12,000ms deadline waiting for response stream",
      };
  }
}

export function mapRouteRow(row: Record<string, unknown>): TrackedRoute {
  const origin = String(row.origin).trim().toUpperCase();
  const destination = String(row.destination).trim().toUpperCase();
  const departDate = toDateOnly(row.depart_date);
  const stopsBucketRaw = String(row.stops_bucket ?? "ANY").toUpperCase();
  const stopsBucket: StopsBucket =
    stopsBucketRaw === "NONSTOP" || stopsBucketRaw === "ONE_STOP"
      ? stopsBucketRaw
      : "ANY";
  const cabinRaw = String(row.cabin ?? "ECONOMY").toUpperCase();
  const cabin: CabinClass =
    cabinRaw === "PREMIUM_ECONOMY" || cabinRaw === "BUSINESS"
      ? cabinRaw
      : "ECONOMY";
  const currency = String(row.currency ?? "INR").trim().toUpperCase() || "INR";
  const posCountry = String(row.pos_country ?? "IN").trim().toUpperCase() || "IN";

  let dailyHistory: DailyBaselinePoint[] = [];
  if (Array.isArray(row.slot5_history)) {
    dailyHistory = row.slot5_history as DailyBaselinePoint[];
  } else if (typeof row.slot5_history === "string") {
    try {
      const parsed = JSON.parse(row.slot5_history);
      if (Array.isArray(parsed)) {
        dailyHistory = parsed as DailyBaselinePoint[];
      }
    } catch {
      dailyHistory = [];
    }
  }

  const slot5TypicalInr = Number(row.slot5_typical_inr ?? 0);
  const slot5LowInr = Number(row.slot5_low_inr ?? 0);
  const slot5HighInr = Number(row.slot5_high_inr ?? 0);
  const slot5TypicalLocal =
    row.slot5_typical_local !== null && row.slot5_typical_local !== undefined
      ? Number(row.slot5_typical_local)
      : currency === "INR"
        ? slot5TypicalInr
        : null;
  const slot5LowLocal =
    row.slot5_low_local !== null && row.slot5_low_local !== undefined
      ? Number(row.slot5_low_local)
      : currency === "INR"
        ? slot5LowInr
        : null;
  const slot5HighLocal =
    row.slot5_high_local !== null && row.slot5_high_local !== undefined
      ? Number(row.slot5_high_local)
      : currency === "INR"
        ? slot5HighInr
        : null;

  return {
    routeId: String(row.route_id),
    slug: buildRouteSlug(origin, destination, departDate),
    routeKey: `${origin}-${destination}:${departDate}:${stopsBucket}:${cabin}:${posCountry}:${currency}`,
    origin,
    originCity: getAirportCity(origin),
    destination,
    destinationCity: getAirportCity(destination),
    departDate,
    stopsBucket,
    cabin,
    currency,
    posCountry,
    targetPriceInr:
      row.target_price_inr !== null && row.target_price_inr !== undefined
        ? Number(row.target_price_inr)
        : null,
    isWatching: Number(row.subscriber_count ?? 1) > 0,
    createdAt: toIsoString(row.created_at),
    slot5TypicalInr,
    slot5LowInr,
    slot5HighInr,
    slot5TypicalLocal,
    slot5LowLocal,
    slot5HighLocal,
    dailyHistory,
  };
}

export function mapIntervalRow(row: Record<string, unknown>): PriceInterval {
  const airlineCode = String(row.airline_code ?? "6E").trim().toUpperCase();
  const priceInr = Number(row.price_inr ?? 0);
  const currency = String(row.currency ?? "INR").trim().toUpperCase() || "INR";
  const priceLocal =
    row.price_local !== null && row.price_local !== undefined
      ? Number(row.price_local)
      : priceInr;
  return {
    intervalId: String(row.interval_id),
    routeId: String(row.route_id),
    itineraryRank: Number(row.itinerary_rank ?? 1),
    airlineCode,
    airlineName: getAirlineName(airlineCode),
    flightNumbers: String(row.flight_numbers ?? ""),
    stops: Number(row.stops ?? 0),
    durationMin: Number(row.duration_min ?? 0),
    priceInr,
    priceLocal,
    currency,
    sourceLayer: normalizeSourceLayer(row.source_layer),
    isVerified: Boolean(row.is_verified),
    validFrom: toIsoString(row.valid_from),
    validTo: row.valid_to ? toIsoString(row.valid_to) : null,
    daysToDepart: Number(row.days_to_depart ?? 0),
  };
}

export function mapPollRunRow(
  row: Record<string, unknown>,
  routePairById: Map<string, string>
): PollRun {
  const routeId = String(row.route_id);
  const status = normalizePollStatus(row.status);
  const meta = pollMetaForStatus(status);
  return {
    pollRunId: String(row.run_id),
    routeId,
    routePair: routePairById.get(routeId) ?? routeId,
    status,
    latencyMs: Number(row.latency_ms ?? 0),
    workerRegion: String(row.worker_region ?? "bom1"),
    httpCode: meta.httpCode,
    intervalsChanged: status === "OK" ? 1 : 0,
    executedAt: toIsoString(row.polled_at),
    errorSummary: meta.errorSummary,
  };
}

export const CURRENT_SCHEMA_VERSION = 32;

async function createSchema(sql: NeonSqlClient): Promise<boolean> {
  // Fast-path: 1 DB round-trip when schema is already at CURRENT_SCHEMA_VERSION
  try {
    const metaRows = await sql`
      SELECT version
      FROM app_schema_meta
      WHERE key = 'core'
      LIMIT 1
    `;
    const version = Number(metaRows[0]?.version ?? 0);
    if (Number.isFinite(version) && version >= CURRENT_SCHEMA_VERSION) {
      return true;
    }
  } catch {
    // app_schema_meta does not exist yet on first run
  }

  await sql`
    CREATE TABLE IF NOT EXISTS app_schema_meta (
      key TEXT PRIMARY KEY,
      version INTEGER NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  // 1. tracked_routes
  await sql`
    CREATE TABLE IF NOT EXISTS tracked_routes (
      route_id TEXT PRIMARY KEY,
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      depart_date DATE NOT NULL,
      return_date DATE NULL,
      cabin TEXT NOT NULL DEFAULT 'ECONOMY',
      stops_bucket TEXT NOT NULL DEFAULT 'ANY',
      currency TEXT NOT NULL DEFAULT 'INR',
      pos_country TEXT NOT NULL DEFAULT 'IN',
      slot5_typical_inr INTEGER NOT NULL,
      slot5_low_inr INTEGER NOT NULL,
      slot5_high_inr INTEGER NOT NULL,
      slot5_history JSONB NOT NULL DEFAULT '[]'::jsonb,
      subscriber_count INTEGER NOT NULL DEFAULT 1,
      poll_tier TEXT NOT NULL DEFAULT 'STANDARD',
      last_checked_at TIMESTAMPTZ NULL,
      next_poll_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      consecutive_fails INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE NULLS NOT DISTINCT (
        origin,
        destination,
        depart_date,
        return_date,
        cabin,
        stops_bucket,
        currency,
        pos_country
      )
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_routes_due
    ON tracked_routes (next_poll_at)
  `;

  // 2. price_intervals (SCD Type 2)
  await sql`
    CREATE TABLE IF NOT EXISTS price_intervals (
      interval_id TEXT PRIMARY KEY,
      route_id TEXT NOT NULL REFERENCES tracked_routes(route_id) ON DELETE CASCADE,
      itinerary_rank INTEGER NOT NULL DEFAULT 1,
      airline_code TEXT NOT NULL,
      flight_numbers TEXT NOT NULL,
      stops INTEGER NOT NULL DEFAULT 0,
      duration_min INTEGER NOT NULL,
      price_inr INTEGER NOT NULL,
      source_layer TEXT NOT NULL,
      is_verified BOOLEAN NOT NULL DEFAULT TRUE,
      valid_from TIMESTAMPTZ NOT NULL,
      valid_to TIMESTAMPTZ NULL,
      days_to_depart INTEGER NOT NULL
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_intervals_active
    ON price_intervals (route_id, valid_from DESC)
    WHERE valid_to IS NULL
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_intervals_valid_from_brin
    ON price_intervals USING BRIN (valid_from)
  `;

  // 3. poll_runs (isolated telemetry)
  await sql`
    CREATE TABLE IF NOT EXISTS poll_runs (
      run_id TEXT PRIMARY KEY,
      route_id TEXT NOT NULL REFERENCES tracked_routes(route_id) ON DELETE CASCADE,
      polled_at TIMESTAMPTZ NOT NULL,
      status TEXT NOT NULL,
      latency_ms INTEGER NOT NULL,
      worker_region TEXT NOT NULL
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_poll_runs_polled_at_brin
    ON poll_runs USING BRIN (polled_at)
  `;

  // 4. user_watches (alert subscriptions & DPDP consent timestamp)
  await sql`
    CREATE TABLE IF NOT EXISTS user_watches (
      watch_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      route_id TEXT NOT NULL REFERENCES tracked_routes(route_id) ON DELETE CASCADE,
      target_price_inr INTEGER NULL,
      min_drop_pct NUMERIC(5,2) NULL,
      notify_telegram BOOLEAN NOT NULL DEFAULT FALSE,
      notify_email BOOLEAN NOT NULL DEFAULT FALSE,
      notify_webpush BOOLEAN NOT NULL DEFAULT FALSE,
      last_alert_price INTEGER NULL,
      last_alerted_at TIMESTAMPTZ NULL,
      dpdp_consent_at TIMESTAMPTZ NULL
    )
  `;

  // 5. Idempotent Pass 4C alert schema
  await sql`
    ALTER TABLE tracked_routes
    ADD COLUMN IF NOT EXISTS target_price_inr INTEGER
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS price_alert_logs (
      id TEXT PRIMARY KEY,
      route_id TEXT REFERENCES tracked_routes(route_id) ON DELETE CASCADE,
      trigger_type TEXT NOT NULL,
      price_inr INTEGER,
      previous_price_inr INTEGER,
      target_price_inr INTEGER,
      channel TEXT NOT NULL DEFAULT 'brevo_email',
      recipient_email TEXT,
      status TEXT NOT NULL,
      provider_message_id TEXT,
      error_msg TEXT,
      sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_price_alert_logs_route_sent
    ON price_alert_logs (route_id, sent_at DESC)
  `;

  // 6. Idempotent Pass 4D multi-user alert subscriptions
  await sql`
    CREATE TABLE IF NOT EXISTS route_alert_subscriptions (
      id TEXT PRIMARY KEY,
      route_id TEXT NOT NULL REFERENCES tracked_routes(route_id) ON DELETE CASCADE,
      email TEXT NOT NULL,
      target_price_inr INTEGER,
      notify_on_drop BOOLEAN NOT NULL DEFAULT TRUE,
      unsubscribe_token TEXT NOT NULL UNIQUE,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      last_alerted_price_inr INTEGER,
      last_alerted_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (route_id, email)
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_route_subs_active
    ON route_alert_subscriptions (route_id, is_active)
  `;

  await sql`
    ALTER TABLE price_alert_logs
    ADD COLUMN IF NOT EXISTS subscription_id TEXT REFERENCES route_alert_subscriptions(id) ON DELETE SET NULL
  `;

  // 7. Idempotent Pass 4E cleanup, double opt-in columns, and rate limiting
  await sql`
    DELETE FROM route_alert_subscriptions
    WHERE id = 'sub_c0e43f5651408bfe' OR email = 'smoke-test@example.com'
  `;

  await sql`
    ALTER TABLE route_alert_subscriptions
      ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS verification_token TEXT UNIQUE,
      ADD COLUMN IF NOT EXISTS verification_sent_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS pending_target_price_inr INTEGER,
      ADD COLUMN IF NOT EXISTS pending_notify_on_drop BOOLEAN
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS subscription_rate_events (
      id TEXT PRIMARY KEY,
      ip_hash TEXT NOT NULL,
      email_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_sub_rate_ip_created
    ON subscription_rate_events (ip_hash, created_at DESC)
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_sub_rate_email_created
    ON subscription_rate_events (email_hash, created_at DESC)
  `;

  // 8. Idempotent Pass 25 daily flight offers & preferred departure time windows
  await sql`
    ALTER TABLE tracked_routes
      ADD COLUMN IF NOT EXISTS latest_flights JSONB NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS latest_flights_updated_at TIMESTAMPTZ
  `;

  await sql`
    ALTER TABLE route_alert_subscriptions
      ADD COLUMN IF NOT EXISTS preferred_time_window TEXT NOT NULL DEFAULT 'ANY',
      ADD COLUMN IF NOT EXISTS pending_time_window TEXT
  `;

  // 9. Idempotent Pass 27 real per-country local pricing columns + safe backfills
  await sql`
    ALTER TABLE price_intervals
      ADD COLUMN IF NOT EXISTS price_local INTEGER,
      ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'INR'
  `;

  await sql`
    UPDATE price_intervals
    SET price_local = price_inr
    WHERE price_local IS NULL
  `;

  await sql`
    ALTER TABLE tracked_routes
      ADD COLUMN IF NOT EXISTS slot5_typical_local INTEGER,
      ADD COLUMN IF NOT EXISTS slot5_low_local INTEGER,
      ADD COLUMN IF NOT EXISTS slot5_high_local INTEGER
  `;

  await sql`
    UPDATE tracked_routes
    SET slot5_typical_local = COALESCE(slot5_typical_local, slot5_typical_inr),
        slot5_low_local = COALESCE(slot5_low_local, slot5_low_inr),
        slot5_high_local = COALESCE(slot5_high_local, slot5_high_inr)
    WHERE currency = 'INR'
      AND (
        slot5_typical_local IS NULL
        OR slot5_low_local IS NULL
        OR slot5_high_local IS NULL
      )
  `;

  await sql`
    ALTER TABLE route_alert_subscriptions
      ADD COLUMN IF NOT EXISTS target_price_local INTEGER,
      ADD COLUMN IF NOT EXISTS pending_target_price_local INTEGER,
      ADD COLUMN IF NOT EXISTS last_alerted_price_local INTEGER,
      ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'INR'
  `;

  await sql`
    UPDATE route_alert_subscriptions
    SET target_price_local = target_price_inr
    WHERE target_price_local IS NULL
      AND target_price_inr IS NOT NULL
      AND currency = 'INR'
  `;

  await sql`
    UPDATE route_alert_subscriptions
    SET last_alerted_price_local = last_alerted_price_inr
    WHERE last_alerted_price_local IS NULL
      AND last_alerted_price_inr IS NOT NULL
      AND currency = 'INR'
  `;

  // 10. Idempotent Pass 32 self-serve email data deletion requests
  await sql`
    CREATE TABLE IF NOT EXISTS data_deletion_requests (
      id BIGSERIAL PRIMARY KEY,
      email TEXT NOT NULL,
      token TEXT NOT NULL UNIQUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      expires_at TIMESTAMPTZ NOT NULL,
      used_at TIMESTAMPTZ
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_data_deletion_expires
    ON data_deletion_requests (expires_at)
  `;

  await sql`
    INSERT INTO app_schema_meta (key, version, updated_at)
    VALUES ('core', ${CURRENT_SCHEMA_VERSION}, NOW())
    ON CONFLICT (key)
    DO UPDATE SET
      version = GREATEST(app_schema_meta.version, EXCLUDED.version),
      updated_at = NOW()
  `;

  return false;
}

async function seedIfEmpty(sql: NeonSqlClient): Promise<void> {
  const countRows = await sql`
    SELECT COUNT(*)::int AS count FROM tracked_routes
  `;
  const count = Number(countRows[0]?.count ?? 0);
  if (count > 0) return;

  for (const route of SEEDED_ROUTES) {
    await sql`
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
        slot5_typical_inr,
        slot5_low_inr,
        slot5_high_inr,
        slot5_history,
        subscriber_count,
        poll_tier,
        last_checked_at,
        next_poll_at,
        consecutive_fails,
        created_at
      ) VALUES (
        ${route.routeId},
        ${route.origin},
        ${route.destination},
        ${route.departDate},
        ${null},
        ${route.cabin},
        ${route.stopsBucket},
        ${route.currency},
        ${route.posCountry},
        ${route.slot5TypicalInr},
        ${route.slot5LowInr},
        ${route.slot5HighInr},
        ${JSON.stringify(route.dailyHistory)}::jsonb,
        ${route.isWatching ? 1 : 0},
        ${"STANDARD"},
        ${route.createdAt},
        NOW() + INTERVAL '4 hours',
        ${0},
        ${route.createdAt}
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
      ) DO NOTHING
    `;
  }

  for (const iv of SEEDED_INTERVALS) {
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
        source_layer,
        is_verified,
        valid_from,
        valid_to,
        days_to_depart
      ) VALUES (
        ${iv.intervalId},
        ${iv.routeId},
        ${iv.itineraryRank},
        ${iv.airlineCode},
        ${iv.flightNumbers},
        ${iv.stops},
        ${iv.durationMin},
        ${iv.priceInr},
        ${iv.sourceLayer},
        ${iv.isVerified},
        ${iv.validFrom},
        ${iv.validTo},
        ${iv.daysToDepart}
      )
      ON CONFLICT (interval_id) DO NOTHING
    `;
  }

  for (const run of SEEDED_POLL_RUNS) {
    await sql`
      INSERT INTO poll_runs (
        run_id,
        route_id,
        polled_at,
        status,
        latency_ms,
        worker_region
      ) VALUES (
        ${run.pollRunId},
        ${run.routeId},
        ${run.executedAt},
        ${run.status},
        ${run.latencyMs},
        ${run.workerRegion}
      )
      ON CONFLICT (run_id) DO NOTHING
    `;
  }
}

const globalForAviaDb = globalThis as typeof globalThis & {
  __aviaBootstrapPromise?: Promise<boolean> | null;
};

/**
 * Idempotent, instance-cached database bootstrap (memoized on globalThis).
 * Ensures all SCD Type 2 tables & indexes exist and seeds starter corridors
 * when `tracked_routes` is empty — executing at most once per serverless cold start.
 *
 * Returns `true` when Neon is configured and ready, `false` when DATABASE_URL is absent.
 */
export async function ensureDatabaseReady(): Promise<boolean> {
  const sql = getSql();
  if (!sql) return false;

  if (!globalForAviaDb.__aviaBootstrapPromise) {
    globalForAviaDb.__aviaBootstrapPromise = (async () => {
      try {
        const alreadyCurrent = await createSchema(sql);
        if (!alreadyCurrent) {
          await seedIfEmpty(sql);
        }
        return true;
      } catch (err) {
        globalForAviaDb.__aviaBootstrapPromise = null;
        throw err;
      }
    })();
  }

  return globalForAviaDb.__aviaBootstrapPromise;
}
