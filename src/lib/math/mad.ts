import type {
  AnomalyEvent,
  AnomalyType,
  HeatmapCell,
  MadEvaluation,
  PriceInterval,
  RouteDerivedMetrics,
  TrackedRoute,
} from "@/lib/types";
import { getIstWeekdayAndHour } from "@/lib/format";

const MAD_SCALE_CONSTANT = 0.6745;
const ROLLING_WINDOW_MS = 168 * 60 * 60 * 1000; // Trailing 7-day (168h) window
const FENCE_DAYS = [21, 14, 7] as const;

export function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

export function computeMad(values: number[], median: number): number {
  if (values.length === 0) return 0;
  const absDeviations = values.map((v) => Math.abs(v - median));
  return computeMedian(absDeviations);
}

/**
 * Calculates the Modified Z-Score using a trailing 7-day (168h) rolling median and MAD
 * with a volatility floor of max(0.03 * median, 150) INR.
 *
 * Classification rules:
 * - Error Fare: M <= -5.0 AND price >= 35% below rolling median
 * - Genuine Drop: M <= -3.5 AND price >= 15% below rolling median
 * - Peak Surge: M >= +4.0 AND price >= 40% above rolling median
 * - Advance-Purchase Escalation: step-up occurring across 21/14/7 days-to-depart fence
 */
export function calculateModifiedZScore(
  currentPriceInr: number,
  trailingWindowPrices: number[],
  fallbackBaselineInr: number,
  options?: {
    previousPriceInr?: number;
    daysToDepart?: number;
    previousDaysToDepart?: number;
  }
): MadEvaluation {
  const sample =
    trailingWindowPrices.length >= 3
      ? trailingWindowPrices
      : trailingWindowPrices.length > 0
        ? [...trailingWindowPrices, fallbackBaselineInr]
        : [fallbackBaselineInr];

  const rollingMedianInr = computeMedian(sample);
  const rawMadInr = computeMad(sample, rollingMedianInr);
  const effectiveMadInr = Math.max(rawMadInr, 0.03 * rollingMedianInr, 150);

  const modifiedZScore =
    (MAD_SCALE_CONSTANT * (currentPriceInr - rollingMedianInr)) /
    effectiveMadInr;

  const pctVsMedian =
    rollingMedianInr > 0
      ? ((currentPriceInr - rollingMedianInr) / rollingMedianInr) * 100
      : 0;

  let classification: AnomalyType = "NORMAL";

  if (modifiedZScore <= -5.0 && pctVsMedian <= -35) {
    classification = "ERROR_FARE";
  } else if (modifiedZScore <= -3.5 && pctVsMedian <= -15) {
    classification = "GENUINE_DROP";
  } else if (modifiedZScore >= 4.0 && pctVsMedian >= 40) {
    classification = "PEAK_SURGE";
  } else if (
    options?.previousPriceInr !== undefined &&
    options?.daysToDepart !== undefined &&
    options?.previousDaysToDepart !== undefined
  ) {
    const steppedUp = currentPriceInr > options.previousPriceInr * 1.07;
    const crossedFence = FENCE_DAYS.some(
      (fence) =>
        options.previousDaysToDepart! > fence && options.daysToDepart! <= fence
    );
    const onFenceDay = FENCE_DAYS.includes(
      options.daysToDepart as (typeof FENCE_DAYS)[number]
    );
    if (steppedUp && (crossedFence || onFenceDay)) {
      classification = "ADVANCE_ESCALATION";
    }
  }

  return {
    modifiedZScore: Number(modifiedZScore.toFixed(2)),
    rollingMedianInr: Math.round(rollingMedianInr),
    rawMadInr: Math.round(rawMadInr),
    effectiveMadInr: Math.round(effectiveMadInr),
    pctVsMedian: Number(pctVsMedian.toFixed(1)),
    classification,
    sampleCount: sample.length,
  };
}

export function getIntervalDurationMinutes(
  interval: PriceInterval,
  referenceIso?: string
): number {
  const start = new Date(interval.validFrom).getTime();
  const end = interval.validTo
    ? new Date(interval.validTo).getTime()
    : referenceIso
      ? new Date(referenceIso).getTime()
      : start + 180 * 60 * 1000;
  return Math.max(1, Math.round((end - start) / 60000));
}

export function evaluateRouteIntervals(
  route: TrackedRoute,
  intervals: PriceInterval[],
  referenceIso: string
): {
  evaluationsByIntervalId: Map<string, MadEvaluation>;
  anomalies: AnomalyEvent[];
} {
  const sorted = [...intervals].sort(
    (a, b) => new Date(a.validFrom).getTime() - new Date(b.validFrom).getTime()
  );

  const evaluationsByIntervalId = new Map<string, MadEvaluation>();
  const anomalies: AnomalyEvent[] = [];

  for (let i = 0; i < sorted.length; i += 1) {
    const current = sorted[i];
    const currentMs = new Date(current.validFrom).getTime();
    const prev = i > 0 ? sorted[i - 1] : undefined;

    const trailingPrices: number[] = [];
    for (let j = i - 1; j >= 0; j -= 1) {
      const candidate = sorted[j];
      const candidateMs = new Date(candidate.validFrom).getTime();
      if (currentMs - candidateMs <= ROLLING_WINDOW_MS) {
        trailingPrices.push(candidate.priceInr);
      } else {
        break;
      }
    }

    const evaluation = calculateModifiedZScore(
      current.priceInr,
      trailingPrices,
      route.slot5TypicalInr,
      {
        previousPriceInr: prev?.priceInr,
        daysToDepart: current.daysToDepart,
        previousDaysToDepart: prev?.daysToDepart,
      }
    );

    evaluationsByIntervalId.set(current.intervalId, evaluation);

    if (evaluation.classification !== "NORMAL") {
      const pctVsTypical =
        route.slot5TypicalInr > 0
          ? Number(
              (
                ((current.priceInr - route.slot5TypicalInr) /
                  route.slot5TypicalInr) *
                100
              ).toFixed(1)
            )
          : 0;

      anomalies.push({
        eventId: `evt-${current.intervalId}`,
        routeId: route.routeId,
        routeSlug: route.slug,
        routePair: `${route.origin}-${route.destination}`,
        departDate: route.departDate,
        intervalId: current.intervalId,
        type: evaluation.classification,
        airlineCode: current.airlineCode,
        airlineName: current.airlineName,
        flightNumbers: current.flightNumbers,
        priceInr: current.priceInr,
        rollingMedianInr: evaluation.rollingMedianInr,
        slot5TypicalInr: route.slot5TypicalInr,
        modifiedZScore: evaluation.modifiedZScore,
        pctVsMedian: evaluation.pctVsMedian,
        pctVsTypical,
        daysToDepart: current.daysToDepart,
        startedAt: current.validFrom,
        endedAt: current.validTo,
        durationOpenMin: getIntervalDurationMinutes(current, referenceIso),
        isVerified: current.isVerified,
      });
    }
  }

  anomalies.sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
  );

  return { evaluationsByIntervalId, anomalies };
}

export function computeRouteMetrics(
  route: TrackedRoute,
  intervals: PriceInterval[],
  referenceIso: string
): RouteDerivedMetrics {
  const sorted = [...intervals].sort(
    (a, b) => new Date(a.validFrom).getTime() - new Date(b.validFrom).getTime()
  );

  const { evaluationsByIntervalId, anomalies } = evaluateRouteIntervals(
    route,
    sorted,
    referenceIso
  );

  const activeIntervals = sorted.filter((iv) => iv.validTo === null);
  let currentBestInterval: PriceInterval | null = null;
  if (activeIntervals.length > 0) {
    for (const iv of activeIntervals) {
      if (
        !currentBestInterval ||
        iv.priceInr < currentBestInterval.priceInr ||
        (iv.priceInr === currentBestInterval.priceInr &&
          iv.validFrom > currentBestInterval.validFrom)
      ) {
        currentBestInterval = iv;
      }
    }
  } else {
    currentBestInterval = sorted[sorted.length - 1] ?? null;
  }

  const currentPriceInr =
    currentBestInterval?.priceInr ?? route.slot5TypicalInr;

  const pctVsTypical =
    route.slot5TypicalInr > 0
      ? Number(
          (
            ((currentPriceInr - route.slot5TypicalInr) /
              route.slot5TypicalInr) *
            100
          ).toFixed(1)
        )
      : 0;

  let lowestInterval: PriceInterval | null = null;
  for (const iv of sorted) {
    if (!lowestInterval || iv.priceInr < lowestInterval.priceInr) {
      lowestInterval = iv;
    }
  }

  const lowestWindow = lowestInterval
    ? {
        priceInr: lowestInterval.priceInr,
        startedAt: lowestInterval.validFrom,
        endedAt: lowestInterval.validTo,
        durationOpenMin: getIntervalDurationMinutes(lowestInterval, referenceIso),
        airlineCode: lowestInterval.airlineCode,
        flightNumbers: lowestInterval.flightNumbers,
      }
    : null;

  const maxSavingsInr = lowestWindow
    ? Math.max(0, route.slot5TypicalInr - lowestWindow.priceInr)
    : 0;
  const maxSavingsPct =
    lowestWindow && route.slot5TypicalInr > 0
      ? Number(
          (
            ((route.slot5TypicalInr - lowestWindow.priceInr) /
              route.slot5TypicalInr) *
            100
          ).toFixed(1)
        )
      : 0;

  const latestEval = currentBestInterval
    ? evaluationsByIntervalId.get(currentBestInterval.intervalId)
    : undefined;

  const recentSignificant = anomalies.find(
    (a) =>
      a.type === "ERROR_FARE" ||
      a.type === "GENUINE_DROP" ||
      a.type === "PEAK_SURGE"
  );

  const activeSignal: AnomalyType =
    latestEval && latestEval.classification !== "NORMAL"
      ? latestEval.classification
      : recentSignificant?.type ?? "NORMAL";

  // 18-point sparkline slice for compact table rendering
  const sparkSlice = sorted.slice(-18).map((iv) => iv.priceInr);

  return {
    routeId: route.routeId,
    currentBestInterval,
    currentPriceInr,
    pctVsTypical,
    lowestWindow,
    maxSavingsInr,
    maxSavingsPct,
    activeSignal,
    latestZScore: latestEval?.modifiedZScore ?? 0,
    latestRollingMedianInr:
      latestEval?.rollingMedianInr ?? route.slot5TypicalInr,
    sparkline: sparkSlice.length > 1 ? sparkSlice : [route.slot5TypicalInr, currentPriceInr],
    anomalies,
    intervalCount: sorted.length,
  };
}

/**
 * Generates a full 7x24 matrix (Mon-Sun x 00:00-23:00 IST) showing
 * % deviation from rolling median price for ECharts volatility heatmap.
 */
export function computeHeatmapMatrix(
  intervals: PriceInterval[],
  typicalInr: number
): HeatmapCell[] {
  const buckets = new Map<string, { sumPct: number; sumPrice: number; count: number }>();
  const median =
    intervals.length > 0
      ? computeMedian(intervals.map((iv) => iv.priceInr))
      : typicalInr;

  for (const iv of intervals) {
    const { dayIndex, hourIst } = getIstWeekdayAndHour(iv.validFrom);
    const key = `${dayIndex}-${hourIst}`;
    const devPct = median > 0 ? ((iv.priceInr - median) / median) * 100 : 0;
    const existing = buckets.get(key) ?? { sumPct: 0, sumPrice: 0, count: 0 };
    existing.sumPct += devPct;
    existing.sumPrice += iv.priceInr;
    existing.count += 1;
    buckets.set(key, existing);
  }

  const cells: HeatmapCell[] = [];
  for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
    for (let hourIst = 0; hourIst < 24; hourIst += 1) {
      const key = `${dayIndex}-${hourIst}`;
      const hit = buckets.get(key);
      if (hit && hit.count > 0) {
        cells.push({
          dayIndex,
          hourIst,
          pctDeviation: Number((hit.sumPct / hit.count).toFixed(1)),
          avgPriceInr: Math.round(hit.sumPrice / hit.count),
          sampleCount: hit.count,
        });
      } else {
        cells.push({
          dayIndex,
          hourIst,
          pctDeviation: null,
          avgPriceInr: null,
          sampleCount: 0,
        });
      }
    }
  }
  return cells;
}
