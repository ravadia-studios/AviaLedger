import type { DailyFlightOption } from "@/lib/flights";

export type CurrencyCode = "INR" | "USD" | "GBP" | "EUR" | "AED" | "SGD" | (string & {});
export type PosCountry = "IN" | "US" | "GB" | "DE" | "AE" | "SG" | (string & {});
export type StopsBucket = "ANY" | "NONSTOP" | "ONE_STOP";
export type CabinClass = "ECONOMY" | "PREMIUM_ECONOMY" | "BUSINESS";
export type SourceLayer =
  | "GOOGLE_FLIGHTS_WEB"
  | "GRPC_BATCH"
  | "SLOT5_BACKFILL"
  | (string & {});
export type PollStatus =
  | "OK"
  | "EMPTY_PARSE"
  | "GRPC_13"
  | "HTTP_429"
  | "TIMEOUT";

export type AnomalyType =
  | "ERROR_FARE"
  | "GENUINE_DROP"
  | "PEAK_SURGE"
  | "ADVANCE_ESCALATION"
  | "NORMAL";

/**
 * Mirrors PostgreSQL `daily_baseline_points` table derived from Google Flights slot-5 payload.
 */
export interface DailyBaselinePoint {
  date: string; // YYYY-MM-DD
  typicalInr: number;
  lowInr: number;
  highInr: number;
}

/**
 * Mirrors PostgreSQL `tracked_routes` table (canonical corridor definition).
 */
export interface TrackedRoute {
  routeId: string;
  slug: string;
  routeKey: string; // e.g., "DEL-BOM:2027-01-19:NONSTOP:ECONOMY:IN:INR"
  origin: string; // 3-letter IATA
  originCity: string;
  destination: string; // 3-letter IATA
  destinationCity: string;
  departDate: string; // YYYY-MM-DD
  stopsBucket: StopsBucket;
  cabin: CabinClass;
  currency: CurrencyCode;
  posCountry: PosCountry;
  targetPriceInr?: number | null;
  isWatching: boolean;
  createdAt: string; // ISO-8601
  slot5TypicalInr: number;
  slot5LowInr: number;
  slot5HighInr: number;
  slot5TypicalLocal?: number | null;
  slot5LowLocal?: number | null;
  slot5HighLocal?: number | null;
  dailyHistory: DailyBaselinePoint[];
  historicalLowInr?: number | null;
  historicalLowLocal?: number | null;
  historicalLowAt?: string | null;
  historicalHighInr?: number | null;
  historicalHighLocal?: number | null;
  historicalHighAt?: string | null;
  lastCheckedAt?: string | null;
  // Optional slim summary fields populated by GET /api/routes?view=summary
  currentPriceInr?: number | null;
  currentPriceLocal?: number | null;
  currentBestAirlineCode?: string | null;
  currentBestAirlineName?: string | null;
  currentBestFlightNumbers?: string | null;
  currentBestStops?: number | null;
  pctVsTypical?: number | null;
  sparklinePoints?: number[];
  sparklineDaysToDepart?: number[];
  intervalCount?: number;
  // Populated on single-route detail GET /api/routes?slug=...
  latestFlights?: DailyFlightOption[];
  latestFlightsUpdatedAt?: string | null;
}

/**
 * Mirrors PostgreSQL SCD Type 2 `price_intervals` table.
 * Strictly isolated from `poll_runs` retrieval telemetry.
 */
export interface PriceInterval {
  intervalId: string;
  routeId: string;
  itineraryRank: number;
  airlineCode: string;
  airlineName: string;
  flightNumbers: string; // e.g., "6E-2104" or "AI-865 / AI-441"
  stops: number;
  durationMin: number;
  priceInr: number;
  priceLocal?: number;
  currency?: string;
  sourceLayer: SourceLayer;
  isVerified: boolean;
  validFrom: string; // ISO-8601 UTC
  validTo: string | null; // null = currently active interval
  daysToDepart: number;
}

/**
 * Mirrors PostgreSQL `poll_runs` telemetry table.
 * Never writes fabricated rows into `price_intervals`.
 */
export interface PollRun {
  pollRunId: string;
  routeId: string;
  routePair: string;
  status: PollStatus;
  latencyMs: number;
  workerRegion: string;
  httpCode: number | null;
  intervalsChanged: number;
  executedAt: string; // ISO-8601 UTC
  errorSummary?: string;
}

/**
 * Mirrors PostgreSQL `anomaly_events` table computed via rolling 7-day (168h) MAD.
 */
export interface AnomalyEvent {
  eventId: string;
  routeId: string;
  routeSlug: string;
  routePair: string; // e.g., "DEL-BOM"
  departDate: string;
  intervalId: string;
  type: Exclude<AnomalyType, "NORMAL">;
  airlineCode: string;
  airlineName: string;
  flightNumbers: string;
  priceInr: number;
  rollingMedianInr: number;
  slot5TypicalInr: number;
  modifiedZScore: number;
  pctVsMedian: number;
  pctVsTypical: number;
  daysToDepart: number;
  startedAt: string; // ISO-8601 UTC
  endedAt: string | null;
  durationOpenMin: number;
  isVerified: boolean;
}

export interface MadEvaluation {
  modifiedZScore: number;
  rollingMedianInr: number;
  rawMadInr: number;
  effectiveMadInr: number;
  pctVsMedian: number;
  classification: AnomalyType;
  sampleCount: number;
}

export interface LowestWindow {
  priceInr: number;
  startedAt: string;
  endedAt: string | null;
  durationOpenMin: number;
  airlineCode: string;
  flightNumbers: string;
}

export interface RouteDerivedMetrics {
  routeId: string;
  currentBestInterval: PriceInterval | null;
  currentPriceInr: number;
  pctVsTypical: number;
  lowestWindow: LowestWindow | null;
  maxSavingsInr: number;
  maxSavingsPct: number;
  activeSignal: AnomalyType;
  latestZScore: number;
  latestRollingMedianInr: number;
  sparkline: number[];
  anomalies: AnomalyEvent[];
  intervalCount: number;
}

export interface HeatmapCell {
  dayIndex: number; // 0 = Mon ... 6 = Sun
  hourIst: number; // 0 ... 23
  pctDeviation: number | null;
  avgPriceInr: number | null;
  sampleCount: number;
}

export interface AddRouteInput {
  origin: string;
  destination: string;
  departDate: string;
  stopsBucket: StopsBucket;
  targetPriceInr?: number;
  targetPriceLocal?: number;
  posCountry?: string;
  currency?: string;
}
