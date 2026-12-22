import {
  buildRouteSlug,
  normalizeRouteKey,
} from "@/lib/format";
import type {
  AddRouteInput,
  DailyBaselinePoint,
  PollRun,
  PollStatus,
  PriceInterval,
  SourceLayer,
  TrackedRoute,
} from "@/lib/types";

export const REFERENCE_NOW_ISO = "2026-12-22T15:30:00+05:30";
const REFERENCE_NOW_MS = new Date(REFERENCE_NOW_ISO).getTime();

const AIRPORT_CITIES: Record<string, string> = {
  DEL: "New Delhi",
  BOM: "Mumbai",
  BLR: "Bengaluru",
  DXB: "Dubai",
  SIN: "Singapore",
  HYD: "Hyderabad",
  MAA: "Chennai",
  CCU: "Kolkata",
  GOI: "Goa",
  PNQ: "Pune",
  AMD: "Ahmedabad",
  COK: "Kochi",
  LHR: "London",
  BKK: "Bangkok",
  KUL: "Kuala Lumpur",
  DOH: "Doha",
};

interface CarrierSpec {
  code: string;
  name: string;
  flightPool: string[];
  baseDurationMin: number;
}

/**
 * Deterministic PRNG (Mulberry32) so SSR and client hydration stay 100% identical.
 */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function buildDailyHistory(
  seed: number,
  typicalInr: number,
  lowInr: number,
  highInr: number,
  days = 60
): DailyBaselinePoint[] {
  const rng = createSeededRng(seed);
  const points: DailyBaselinePoint[] = [];
  const halfSpread = (highInr - lowInr) / 2;

  for (let i = days - 1; i >= 0; i -= 1) {
    const dt = new Date(REFERENCE_NOW_MS - i * 86400000);
    const dateStr = dt.toISOString().slice(0, 10);
    const wave = Math.sin((days - i) * 0.24) * 0.22;
    const jitter = (rng() - 0.5) * 0.14;
    const dayTypical = Math.round(
      (typicalInr + halfSpread * (wave + jitter)) / 10
    ) * 10;
    const dayLow = Math.max(
      Math.round(lowInr * 0.88),
      Math.round((dayTypical - halfSpread * 0.92) / 10) * 10
    );
    const dayHigh = Math.round((dayTypical + halfSpread * 0.98) / 10) * 10;
    points.push({
      date: dateStr,
      typicalInr: dayTypical,
      lowInr: dayLow,
      highInr: dayHigh,
    });
  }
  return points;
}

interface IntervalBlueprint {
  routeId: string;
  seed: number;
  departDate: string;
  baseTypicalInr: number;
  carriers: CarrierSpec[];
  stops: number;
  totalIntervals: number;
  startDaysAgo: number;
  anomalies: {
    flashSaleIndex: number;
    flashSaleFactor: number;
    errorFareIndex?: number;
    errorFareFactor?: number;
    surgeIndex: number;
    surgeFactor: number;
    currentPriceOverride?: number;
  };
}

function buildScd2Intervals(spec: IntervalBlueprint): PriceInterval[] {
  const rng = createSeededRng(spec.seed);
  const departMs = new Date(`${spec.departDate}T08:00:00+05:30`).getTime();
  const startMs = REFERENCE_NOW_MS - spec.startDaysAgo * 86400000;
  const totalSpanMs = REFERENCE_NOW_MS - startMs;

  // Build sorted monotonically increasing validFrom timestamps
  const timestamps: number[] = [];
  for (let i = 0; i < spec.totalIntervals; i += 1) {
    const progress = i / Math.max(1, spec.totalIntervals - 1);
    const baseTime = startMs + progress * totalSpanMs * 0.98;
    const maxStepMs = totalSpanMs / (spec.totalIntervals * 4);
    const jitter = i === 0 ? 0 : (rng() - 0.5) * maxStepMs;
    const candidate = Math.round(baseTime + jitter);
    const prev = timestamps.length > 0 ? timestamps[timestamps.length - 1] : 0;
    timestamps.push(Math.max(prev + 45 * 60 * 1000, candidate));
  }

  // Ensure last interval starts cleanly before REFERENCE_NOW_MS
  const lastCap = REFERENCE_NOW_MS - 35 * 60 * 1000;
  if (timestamps[timestamps.length - 1] > lastCap) {
    const overshoot = timestamps[timestamps.length - 1] - lastCap;
    for (let i = 0; i < timestamps.length; i += 1) {
      timestamps[i] = Math.max(startMs, timestamps[i] - overshoot);
    }
  }

  const intervals: PriceInterval[] = [];

  for (let i = 0; i < spec.totalIntervals; i += 1) {
    const validFromMs = timestamps[i];
    const validToMs = i < spec.totalIntervals - 1 ? timestamps[i + 1] : null;
    const daysToDepart = Math.max(
      1,
      Math.round((departMs - validFromMs) / 86400000)
    );

    const carrier = spec.carriers[Math.floor(rng() * spec.carriers.length)];
    const flightNumbers =
      carrier.flightPool[Math.floor(rng() * carrier.flightPool.length)];
    const durationMin = carrier.baseDurationMin + Math.floor((rng() - 0.4) * 18);

    // Baseline fare climbs cleanly across 21 / 14 / 7-day advance purchase fences
    let baseFactor = 0.96;
    if (daysToDepart <= 21) baseFactor += 0.08;
    if (daysToDepart <= 14) baseFactor += 0.1;
    if (daysToDepart <= 7) baseFactor += 0.14;

    const noise = (rng() - 0.5) * 0.05;
    let priceInr = Math.round((spec.baseTypicalInr * (baseFactor + noise)) / 10) * 10;
    let sourceLayer: SourceLayer = i % 3 === 0 ? "GRPC_BATCH" : "GOOGLE_FLIGHTS_WEB";
    let isVerified = true;

    // Inject realistic market events for MAD detection
    if (i === spec.anomalies.flashSaleIndex) {
      priceInr = Math.round((spec.baseTypicalInr * spec.anomalies.flashSaleFactor) / 10) * 10;
      sourceLayer = "GOOGLE_FLIGHTS_WEB";
      isVerified = true;
    } else if (
      spec.anomalies.errorFareIndex !== undefined &&
      spec.anomalies.errorFareFactor !== undefined &&
      i === spec.anomalies.errorFareIndex
    ) {
      priceInr = Math.round((spec.baseTypicalInr * spec.anomalies.errorFareFactor) / 10) * 10;
      sourceLayer = "GRPC_BATCH";
      isVerified = true;
    } else if (i === spec.anomalies.surgeIndex) {
      priceInr = Math.round((spec.baseTypicalInr * spec.anomalies.surgeFactor) / 10) * 10;
      sourceLayer = "GOOGLE_FLIGHTS_WEB";
      isVerified = true;
    } else if (i === spec.totalIntervals - 1 && spec.anomalies.currentPriceOverride) {
      priceInr = spec.anomalies.currentPriceOverride;
      sourceLayer = "GOOGLE_FLIGHTS_WEB";
      isVerified = true;
    } else if (i % 19 === 4) {
      sourceLayer = "SLOT5_BACKFILL";
      isVerified = false;
    }

    // Keep exact fence transitions crisp when crossing 21, 14, or 7 days
    if (i > 0) {
      const prevDays = intervals[i - 1].daysToDepart;
      const crossedFence =
        (prevDays > 21 && daysToDepart <= 21) ||
        (prevDays > 14 && daysToDepart <= 14) ||
        (prevDays > 7 && daysToDepart <= 7);
      if (crossedFence && i !== spec.anomalies.flashSaleIndex && i !== spec.anomalies.errorFareIndex) {
        priceInr = Math.max(
          priceInr,
          Math.round((intervals[i - 1].priceInr * 1.11) / 10) * 10
        );
      }
    }

    intervals.push({
      intervalId: `${spec.routeId}-iv-${String(i + 1).padStart(3, "0")}`,
      routeId: spec.routeId,
      itineraryRank: 1,
      airlineCode: carrier.code,
      airlineName: carrier.name,
      flightNumbers,
      stops: spec.stops,
      durationMin,
      priceInr,
      sourceLayer,
      isVerified,
      validFrom: new Date(validFromMs).toISOString(),
      validTo: validToMs ? new Date(validToMs).toISOString() : null,
      daysToDepart,
    });
  }

  return intervals;
}

const DEL_BOM_CARRIERS: CarrierSpec[] = [
  {
    code: "6E",
    name: "IndiGo",
    flightPool: ["6E-2104", "6E-5312", "6E-6122", "6E-2041"],
    baseDurationMin: 135,
  },
  {
    code: "AI",
    name: "Air India",
    flightPool: ["AI-865", "AI-805", "AI-677", "AI-887"],
    baseDurationMin: 140,
  },
  {
    code: "QP",
    name: "Akasa Air",
    flightPool: ["QP-1102", "QP-1128", "QP-1114"],
    baseDurationMin: 138,
  },
];

const BLR_DEL_CARRIERS: CarrierSpec[] = [
  {
    code: "6E",
    name: "IndiGo",
    flightPool: ["6E-2481", "6E-6207", "6E-2195"],
    baseDurationMin: 170,
  },
  {
    code: "AI",
    name: "Air India",
    flightPool: ["AI-505", "AI-804", "AI-503"],
    baseDurationMin: 175,
  },
  {
    code: "QP",
    name: "Akasa Air",
    flightPool: ["QP-1352", "QP-1360"],
    baseDurationMin: 172,
  },
];

const BOM_DXB_CARRIERS: CarrierSpec[] = [
  {
    code: "6E",
    name: "IndiGo",
    flightPool: ["6E-1451", "6E-1455"],
    baseDurationMin: 215,
  },
  {
    code: "AI",
    name: "Air India",
    flightPool: ["AI-983", "AI-915"],
    baseDurationMin: 210,
  },
  {
    code: "IX",
    name: "Air India Express",
    flightPool: ["IX-247", "IX-243"],
    baseDurationMin: 220,
  },
  {
    code: "EK",
    name: "Emirates",
    flightPool: ["EK-505", "EK-507"],
    baseDurationMin: 205,
  },
];

const DEL_SIN_CARRIERS: CarrierSpec[] = [
  {
    code: "6E",
    name: "IndiGo",
    flightPool: ["6E-1013 / 6E-1011", "6E-1015"],
    baseDurationMin: 350,
  },
  {
    code: "AI",
    name: "Air India",
    flightPool: ["AI-380", "AI-382"],
    baseDurationMin: 345,
  },
  {
    code: "SQ",
    name: "Singapore Airlines",
    flightPool: ["SQ-403", "SQ-401"],
    baseDurationMin: 335,
  },
];

export const SEEDED_ROUTES: TrackedRoute[] = [
  {
    routeId: "rt-del-bom",
    slug: buildRouteSlug("DEL", "BOM", "2026-12-29"),
    routeKey: normalizeRouteKey("DEL", "BOM", "2026-12-29", "NONSTOP"),
    origin: "DEL",
    originCity: "New Delhi",
    destination: "BOM",
    destinationCity: "Mumbai",
    departDate: "2026-12-29",
    stopsBucket: "NONSTOP",
    cabin: "ECONOMY",
    currency: "INR",
    posCountry: "IN",
    targetPriceInr: 4600,
    isWatching: true,
    createdAt: "2026-11-28T09:15:00+05:30",
    slot5TypicalInr: 5480,
    slot5LowInr: 4450,
    slot5HighInr: 7150,
    dailyHistory: buildDailyHistory(101, 5480, 4450, 7150, 60),
  },
  {
    routeId: "rt-blr-del",
    slug: buildRouteSlug("BLR", "DEL", "2027-01-03"),
    routeKey: normalizeRouteKey("BLR", "DEL", "2027-01-03", "NONSTOP"),
    origin: "BLR",
    originCity: "Bengaluru",
    destination: "DEL",
    destinationCity: "New Delhi",
    departDate: "2027-01-03",
    stopsBucket: "NONSTOP",
    cabin: "ECONOMY",
    currency: "INR",
    posCountry: "IN",
    targetPriceInr: 5900,
    isWatching: true,
    createdAt: "2026-11-30T11:40:00+05:30",
    slot5TypicalInr: 6850,
    slot5LowInr: 5450,
    slot5HighInr: 8900,
    dailyHistory: buildDailyHistory(202, 6850, 5450, 8900, 60),
  },
  {
    routeId: "rt-bom-dxb",
    slug: buildRouteSlug("BOM", "DXB", "2027-01-05"),
    routeKey: normalizeRouteKey("BOM", "DXB", "2027-01-05", "NONSTOP"),
    origin: "BOM",
    originCity: "Mumbai",
    destination: "DXB",
    destinationCity: "Dubai",
    departDate: "2027-01-05",
    stopsBucket: "NONSTOP",
    cabin: "ECONOMY",
    currency: "INR",
    posCountry: "IN",
    targetPriceInr: 12200,
    isWatching: true,
    createdAt: "2026-12-01T14:20:00+05:30",
    slot5TypicalInr: 14650,
    slot5LowInr: 11800,
    slot5HighInr: 19400,
    dailyHistory: buildDailyHistory(303, 14650, 11800, 19400, 60),
  },
  {
    routeId: "rt-del-sin",
    slug: buildRouteSlug("DEL", "SIN", "2027-01-06"),
    routeKey: normalizeRouteKey("DEL", "SIN", "2027-01-06", "ANY"),
    origin: "DEL",
    originCity: "New Delhi",
    destination: "SIN",
    destinationCity: "Singapore",
    departDate: "2027-01-06",
    stopsBucket: "ANY",
    cabin: "ECONOMY",
    currency: "INR",
    posCountry: "IN",
    targetPriceInr: 18500,
    isWatching: false,
    createdAt: "2026-12-02T17:05:00+05:30",
    slot5TypicalInr: 22400,
    slot5LowInr: 17900,
    slot5HighInr: 28900,
    dailyHistory: buildDailyHistory(404, 22400, 17900, 28900, 60),
  },
];

export const SEEDED_INTERVALS: PriceInterval[] = [
  ...buildScd2Intervals({
    routeId: "rt-del-bom",
    seed: 1101,
    departDate: "2026-12-29",
    baseTypicalInr: 5480,
    carriers: DEL_BOM_CARRIERS,
    stops: 0,
    totalIntervals: 52,
    startDaysAgo: 28,
    anomalies: {
      flashSaleIndex: 22,
      flashSaleFactor: 0.74, // Genuine drop (~-26% vs median)
      errorFareIndex: 37,
      errorFareFactor: 0.52, // Error fare (~-50% vs median)
      surgeIndex: 45,
      surgeFactor: 1.72, // Disruption surge
      currentPriceOverride: 4490,
    },
  }),
  ...buildScd2Intervals({
    routeId: "rt-blr-del",
    seed: 2202,
    departDate: "2027-01-03",
    baseTypicalInr: 6850,
    carriers: BLR_DEL_CARRIERS,
    stops: 0,
    totalIntervals: 48,
    startDaysAgo: 26,
    anomalies: {
      flashSaleIndex: 18,
      flashSaleFactor: 0.73,
      errorFareIndex: 33,
      errorFareFactor: 0.54,
      surgeIndex: 42,
      surgeFactor: 1.74,
      currentPriceOverride: 7190,
    },
  }),
  ...buildScd2Intervals({
    routeId: "rt-bom-dxb",
    seed: 3303,
    departDate: "2027-01-05",
    baseTypicalInr: 14650,
    carriers: BOM_DXB_CARRIERS,
    stops: 0,
    totalIntervals: 48,
    startDaysAgo: 25,
    anomalies: {
      flashSaleIndex: 20,
      flashSaleFactor: 0.71,
      errorFareIndex: 35,
      errorFareFactor: 0.56,
      surgeIndex: 41,
      surgeFactor: 1.76,
      currentPriceOverride: 12180,
    },
  }),
  ...buildScd2Intervals({
    routeId: "rt-del-sin",
    seed: 4404,
    departDate: "2027-01-06",
    baseTypicalInr: 22400,
    carriers: DEL_SIN_CARRIERS,
    stops: 1,
    totalIntervals: 48,
    startDaysAgo: 25,
    anomalies: {
      flashSaleIndex: 19,
      flashSaleFactor: 0.76,
      surgeIndex: 40,
      surgeFactor: 1.78,
      currentPriceOverride: 21850,
    },
  }),
];

const WORKER_REGIONS = ["bom1", "sin1", "iad1", "fra1"];

function buildSeededPollRuns(): PollRun[] {
  const rng = createSeededRng(777);
  const runs: PollRun[] = [];
  const routePairs = SEEDED_ROUTES.map((r) => ({
    routeId: r.routeId,
    pair: `${r.origin}-${r.destination}`,
  }));

  const statusPlan: PollStatus[] = [
    "OK",
    "OK",
    "OK",
    "OK",
    "OK",
    "OK",
    "OK",
    "HTTP_429",
    "OK",
    "OK",
    "EMPTY_PARSE",
    "OK",
    "OK",
    "GRPC_13",
    "OK",
    "OK",
    "TIMEOUT",
    "OK",
    "OK",
    "OK",
    "OK",
    "OK",
    "HTTP_429",
    "OK",
    "OK",
    "OK",
    "EMPTY_PARSE",
    "OK",
    "OK",
    "OK",
    "GRPC_13",
    "OK",
    "OK",
    "OK",
    "OK",
    "TIMEOUT",
    "OK",
    "OK",
    "OK",
    "OK",
  ];

  const errorMap: Record<Exclude<PollStatus, "OK">, { httpCode: number | null; summary: string }> = {
    EMPTY_PARSE: {
      httpCode: 200,
      summary: "Slot-5 itinerary array returned 0 rows; skipped SCD-2 insert",
    },
    GRPC_13: {
      httpCode: 500,
      summary: "Upstream gRPC INTERNAL (code 13) during batch fare decode",
    },
    HTTP_429: {
      httpCode: 429,
      summary: "Rate limited by Google Flights edge; exponential backoff queued",
    },
    TIMEOUT: {
      httpCode: 504,
      summary: "Worker exceeded 12,000ms deadline waiting for response stream",
    },
  };

  for (let i = 0; i < statusPlan.length; i += 1) {
    const status = statusPlan[i];
    const target = routePairs[i % routePairs.length];
    const executedMs = REFERENCE_NOW_MS - i * 42 * 60 * 1000 - Math.floor(rng() * 900000);
    const region = WORKER_REGIONS[i % WORKER_REGIONS.length];

    if (status === "OK") {
      runs.push({
        pollRunId: `poll-${String(i + 1).padStart(4, "0")}`,
        routeId: target.routeId,
        routePair: target.pair,
        status: "OK",
        latencyMs: 620 + Math.floor(rng() * 940),
        workerRegion: region,
        httpCode: 200,
        intervalsChanged: i % 3 === 0 ? 1 : 0,
        executedAt: new Date(executedMs).toISOString(),
      });
    } else {
      const meta = errorMap[status];
      runs.push({
        pollRunId: `poll-${String(i + 1).padStart(4, "0")}`,
        routeId: target.routeId,
        routePair: target.pair,
        status,
        latencyMs: status === "TIMEOUT" ? 12000 : 1400 + Math.floor(rng() * 2100),
        workerRegion: region,
        httpCode: meta.httpCode,
        intervalsChanged: 0,
        executedAt: new Date(executedMs).toISOString(),
        errorSummary: meta.summary,
      });
    }
  }

  return runs;
}

export const SEEDED_POLL_RUNS: PollRun[] = buildSeededPollRuns();

/**
 * Generates a realistic deterministic TrackedRoute + SCD-2 interval history
 * when a user adds a new corridor via the Track Route modal in Pass 1.
 */
export function buildSyntheticRoute(input: AddRouteInput): {
  route: TrackedRoute;
  intervals: PriceInterval[];
  pollRun: PollRun;
} {
  const origin = input.origin.trim().toUpperCase();
  const destination = input.destination.trim().toUpperCase();
  const routeKey = normalizeRouteKey(
    origin,
    destination,
    input.departDate,
    input.stopsBucket
  );
  const slug = buildRouteSlug(origin, destination, input.departDate);
  const seed = hashString(routeKey);
  const rng = createSeededRng(seed);

  const isInternational =
    ["DXB", "SIN", "LHR", "BKK", "KUL", "DOH"].includes(origin) ||
    ["DXB", "SIN", "LHR", "BKK", "KUL", "DOH"].includes(destination);

  const baseTypical = input.targetPriceInr
    ? Math.round((input.targetPriceInr * 1.15) / 10) * 10
    : isInternational
      ? 14500 + Math.round(rng() * 8500 / 100) * 100
      : 4800 + Math.round(rng() * 3400 / 100) * 100;

  const lowInr = Math.round((baseTypical * 0.8) / 10) * 10;
  const highInr = Math.round((baseTypical * 1.32) / 10) * 10;
  const routeId = `rt-${origin.toLowerCase()}-${destination.toLowerCase()}-${seed.toString(36).slice(0, 4)}`;

  const route: TrackedRoute = {
    routeId,
    slug,
    routeKey,
    origin,
    originCity: AIRPORT_CITIES[origin] ?? origin,
    destination,
    destinationCity: AIRPORT_CITIES[destination] ?? destination,
    departDate: input.departDate,
    stopsBucket: input.stopsBucket,
    cabin: "ECONOMY",
    currency: "INR",
    posCountry: "IN",
    targetPriceInr: input.targetPriceInr,
    isWatching: true,
    createdAt: new Date(REFERENCE_NOW_MS).toISOString(),
    slot5TypicalInr: baseTypical,
    slot5LowInr: lowInr,
    slot5HighInr: highInr,
    dailyHistory: buildDailyHistory(seed, baseTypical, lowInr, highInr, 60),
  };

  const intervals = buildScd2Intervals({
    routeId,
    seed: seed + 17,
    departDate: input.departDate,
    baseTypicalInr: baseTypical,
    carriers: isInternational ? BOM_DXB_CARRIERS : DEL_BOM_CARRIERS,
    stops: input.stopsBucket === "ONE_STOP" ? 1 : 0,
    totalIntervals: 46,
    startDaysAgo: 24,
    anomalies: {
      flashSaleIndex: 18,
      flashSaleFactor: 0.74,
      surgeIndex: 38,
      surgeFactor: 1.72,
    },
  });

  const pollRun: PollRun = {
    pollRunId: `poll-new-${seed.toString(36).slice(0, 5)}`,
    routeId,
    routePair: `${origin}-${destination}`,
    status: "OK",
    latencyMs: 740 + Math.floor(rng() * 480),
    workerRegion: "bom1",
    httpCode: 200,
    intervalsChanged: 1,
    executedAt: new Date(REFERENCE_NOW_MS).toISOString(),
  };

  return { route, intervals, pollRun };
}
