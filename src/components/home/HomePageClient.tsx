"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  Bell,
  Bookmark,
  Check,
  ExternalLink,
  Loader2,
  Plane,
  Plus,
  Search,
  Share2,
  X,
} from "lucide-react";
import { CabinWindowBackdrop } from "@/components/layout/CabinWindowBackdrop";
import { FirstVisitGuide } from "@/components/onboarding/FirstVisitGuide";
import { useRoutes } from "@/components/providers/RoutesProvider";
import { usePersonalization } from "@/components/providers/PersonalizationProvider";
import { ActivityAccordion } from "@/components/routes/ActivityAccordion";
import { RouteArcNetwork } from "@/components/routes/RouteArcNetwork";
import {
  AnimatedCounter,
  AnimatedCurrency,
  RevealOnScroll,
  SpotlightCard,
  TiltGlassCard,
} from "@/components/ui/MotionPrimitives";
import { AirportCombobox } from "@/components/ui/AirportCombobox";
import { DatePicker } from "@/components/ui/DatePicker";
import { getAirportCityName, resolveAirportCode } from "@/lib/airports";
import { getDefaultTrackingDateIso } from "@/lib/regions";
import {
  buildGoogleFlightsUrl,
  computePriceVerdict,
  formatDepartureCountdown,
  formatDisplayDate,
  formatRelativeTime,
  formatStopsLabel,
  rankRoutesForCountry,
} from "@/lib/format";
import type { PriceInterval, TrackedRoute } from "@/lib/types";

interface HealthRecentPoll {
  route: string;
  departDate: string;
  status: string;
  latencyMs: number;
  polledAt: string;
}

interface HealthSummaryResponse {
  ok: boolean;
  counts?: {
    priceIntervals: number;
    pollRuns: number;
  };
  recentPolls?: HealthRecentPoll[];
}

interface LookupTrackedMatch {
  routeId: string;
  origin: string;
  destination: string;
  departDate: string;
  currentPriceInr: number | null;
}

interface LookupResponse {
  ok: boolean;
  error?: string;
  query?: string;
  flight?: { callsign: string; callsignIata: string | null };
  airline?: { name: string | null };
  origin?: { iata: string; city: string | null; name: string | null };
  destination?: { iata: string; city: string | null; name: string | null };
  trackedMatches?: LookupTrackedMatch[];
}

interface HeroSearchResult {
  kind: "multiple" | "missing";
  origin: string;
  originCity: string;
  destination: string;
  destinationCity: string;
  departDate: string;
  matchingRoutes: TrackedRoute[];
  googleFlightsUrl: string;
}

function VerdictPill({
  label,
  tone,
}: {
  label: "Good Deal" | "Fair Price" | "Price High";
  tone: "emerald" | "neutral" | "rose";
}) {
  const styles =
    tone === "emerald"
      ? "border-[#34D399]/25 bg-[#34D399]/12 text-[#34D399]"
      : tone === "rose"
        ? "border-[#F07167]/25 bg-[#F07167]/12 text-[#F07167]"
        : "border-[#E8D6B3]/[0.14] bg-[#221B15] text-[#E6C999]";

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${styles}`}
    >
      {label}
    </span>
  );
}

function TrendChip({ pct }: { pct: number }) {
  const rounded = Math.round(Math.abs(pct));
  if (pct <= -3) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[11px] font-medium tabular-nums text-[#34D399]">
        <ArrowDown className="h-3 w-3" />
        {rounded}%
      </span>
    );
  }
  if (pct >= 3) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[11px] font-medium tabular-nums text-[#F07167]">
        <ArrowUp className="h-3 w-3" />
        {rounded}%
      </span>
    );
  }
  return <span className="text-[11px] font-medium text-[#74685C]">Steady</span>;
}

function GoldStepPreview({
  intervals,
  sparklinePoints,
  sparklineDaysToDepart,
  formatFare,
}: {
  intervals: PriceInterval[];
  sparklinePoints?: number[];
  sparklineDaysToDepart?: number[];
  formatFare: (amountInr: number) => string;
}) {
  const series = useMemo<Array<{ priceInr: number; daysToDepart: number }>>(() => {
    if (intervals.length >= 2) {
      const sorted = [...intervals].sort(
        (a, b) =>
          new Date(a.validFrom).getTime() - new Date(b.validFrom).getTime()
      );
      const byMin = new Map<number, PriceInterval>();
      for (const iv of sorted) {
        const k = Math.floor(new Date(iv.validFrom).getTime() / 60000);
        const prev = byMin.get(k);
        if (!prev || iv.priceInr < prev.priceInr) byMin.set(k, iv);
      }
      const list = Array.from(byMin.values()).sort(
        (a, b) =>
          new Date(a.validFrom).getTime() - new Date(b.validFrom).getTime()
      );
      return list.length > 0 ? list : sorted;
    }
    if (sparklinePoints && sparklinePoints.length > 0) {
      return sparklinePoints.map((priceInr, idx) => ({
        priceInr,
        daysToDepart: sparklineDaysToDepart?.[idx] ?? 0,
      }));
    }
    return intervals;
  }, [intervals, sparklinePoints, sparklineDaysToDepart]);

  const width = 460;
  const height = 148;
  const padX = 12;
  const padY = 20;

  if (series.length < 2) {
    const val = series[0]?.priceInr ?? 0;
    return (
      <div className="h-[148px] flex flex-col justify-center items-center rounded-xl border border-[#E8D6B3]/[0.08] bg-[#110D0A]/60 text-xs text-[#A89C8E]">
        <span>Baseline recorded</span>
        {val > 0 && (
          <span className="mt-1 font-semibold tabular-nums text-[#E6C999]">
            {formatFare(val)}
          </span>
        )}
      </div>
    );
  }

  const prices = series.map((s) => s.priceInr);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const range = Math.max(1, max - min);
  const innerW = width - padX * 2;
  const innerH = height - padY * 2 - 14;

  const coords = series.map((s, idx) => ({
    x: padX + (idx / (series.length - 1)) * innerW,
    y: padY + (1 - (s.priceInr - min) / range) * innerH,
    days: s.daysToDepart,
  }));

  const parts: string[] = [
    `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`,
  ];
  for (let i = 1; i < coords.length; i += 1) {
    parts.push(`H ${coords[i].x.toFixed(1)} V ${coords[i].y.toFixed(1)}`);
  }
  const linePath = parts.join(" ");
  const last = coords[coords.length - 1];
  const baseLineY = padY + innerH + 6;
  const areaPath = `${linePath} V ${baseLineY} H ${coords[0].x.toFixed(1)} Z`;

  const markers: Array<{ x: number; label: string }> = [];
  const seen = new Set<number>();
  for (let i = 1; i < coords.length; i += 1) {
    for (const target of [21, 14, 7]) {
      if (
        !seen.has(target) &&
        coords[i - 1].days > target &&
        coords[i].days <= target
      ) {
        seen.add(target);
        markers.push({ x: coords[i].x, label: `${target}d` });
      }
    }
  }

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-[148px] overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="champagneArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E6C999" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#E6C999" stopOpacity="0" />
        </linearGradient>
      </defs>

      {[0.25, 0.55, 0.85].map((r) => {
        const gy = padY + r * innerH;
        return (
          <line
            key={r}
            x1={padX}
            y1={gy}
            x2={width - padX}
            y2={gy}
            stroke="rgba(232,214,179,0.08)"
            strokeDasharray="3 4"
          />
        );
      })}

      {markers.map((m) => (
        <g key={m.label}>
          <line
            x1={m.x}
            y1={padY - 4}
            x2={m.x}
            y2={baseLineY}
            stroke="rgba(232,214,179,0.16)"
            strokeDasharray="2 3"
          />
          <text
            x={m.x}
            y={height - 2}
            textAnchor="middle"
            fill="#74685C"
            fontSize="10"
          >
            {m.label}
          </text>
        </g>
      ))}

      <path d={areaPath} fill="url(#champagneArea)" />
      <path
        d={linePath}
        fill="none"
        stroke="#E6C999"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="anim-draw-stroke"
      />

      {/* Pulsing beacon halo dot on live endpoint */}
      <circle
        cx={last.x}
        cy={last.y}
        r="5"
        fill="none"
        stroke="#F3E1BF"
        strokeOpacity="0.7"
        strokeWidth="1.2"
        className="anim-radar-ping"
        style={{ transformOrigin: `${last.x}px ${last.y}px` }}
      />
      <circle cx={last.x} cy={last.y} r="3.2" fill="#F3E1BF" />
    </svg>
  );
}

function MicroSparkline({
  intervals,
  sparklinePoints,
  color,
}: {
  intervals: PriceInterval[];
  sparklinePoints?: number[];
  color: string;
}) {
  const prices = useMemo(() => {
    if (intervals.length >= 2) {
      const sorted = [...intervals].sort(
        (a, b) =>
          new Date(a.validFrom).getTime() - new Date(b.validFrom).getTime()
      );
      const slice = sorted.slice(-18).map((s) => s.priceInr);
      return slice.length >= 2 ? slice : [50, 50];
    }
    if (sparklinePoints && sparklinePoints.length >= 2) {
      return sparklinePoints.slice(-18);
    }
    return [50, 50];
  }, [intervals, sparklinePoints]);

  const w = 78;
  const h = 28;
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const range = Math.max(1, max - min);

  const pts = prices.map((p, i) => ({
    x: 2 + (i / (prices.length - 1)) * (w - 4),
    y: 4 + (1 - (p - min) / range) * (h - 8),
  }));
  const parts = [`M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`];
  for (let i = 1; i < pts.length; i += 1) {
    parts.push(`L ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)}`);
  }

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d={parts.join(" ")}
        fill="none"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={pts[pts.length - 1].x}
        cy={pts[pts.length - 1].y}
        r="2.2"
        fill={color}
      />
    </svg>
  );
}

export function HomePageClient() {
  const router = useRouter();
  const {
    routes,
    intervalsByRouteId,
    metricsByRouteId,
    isHydrating,
    searchQuery,
    setSearchQuery,
    openAddModal,
    addRoute,
  } = useRoutes();
  const {
    country,
    countryName,
    regionKey,
    regionProfile,
    currency,
    timezoneShort,
    isWatched,
    toggleWatch,
    addWatched,
    getPersonalTarget,
    personalTargets,
    viewScope,
    setViewScope,
    hasPersonalWatchlist,
    formatFare,
    formatRouteFare,
    copyWatchlistShareUrl,
    showNotice,
  } = usePersonalization();

  const [health, setHealth] = useState<HealthSummaryResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [browseScope, setBrowseScope] = useState<"region" | "global">("region");
  const [tableScope, setTableScope] = useState<"region" | "global" | "personal">("region");
  const [shareCopied, setShareCopied] = useState(false);
  const [activatingPair, setActivatingPair] = useState<string | null>(null);

  const [quickOrigin, setQuickOrigin] = useState("DEL");
  const [quickDest, setQuickDest] = useState("BOM");
  const [quickDate, setQuickDate] = useState("");
  const [quickError, setQuickError] = useState<string | null>(null);
  const [heroSearchResult, setHeroSearchResult] =
    useState<HeroSearchResult | null>(null);
  const quickTouchedRef = React.useRef(false);

  const heroTrackedDates = useMemo(() => {
    const o = quickOrigin.trim().toUpperCase();
    const d = quickDest.trim().toUpperCase();
    if (!o || !d) return [];
    return routes
      .filter((r) => r.origin === o && r.destination === d)
      .map((r) => r.departDate.slice(0, 10))
      .sort();
  }, [routes, quickOrigin, quickDest]);

  const [flightCode, setFlightCode] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<LookupResponse | null>(null);

  useEffect(() => {
    setSelectedRouteId(null);
    if (!quickTouchedRef.current) {
      setQuickOrigin(regionProfile.quickTrackDefault.origin);
      setQuickDest(regionProfile.quickTrackDefault.destination);
    }
  }, [regionKey, regionProfile.quickTrackDefault.origin, regionProfile.quickTrackDefault.destination]);

  useEffect(() => {
    if (!hasPersonalWatchlist && tableScope === "personal") {
      setTableScope("region");
    }
  }, [hasPersonalWatchlist, tableScope]);

  const handleShareWatchlist = async () => {
    const ok = await copyWatchlistShareUrl();
    if (ok) {
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 1800);
    }
  };

  const activateRegionalCorridor = useCallback(
    async (origin: string, destination: string, stops: 0 | 1 = 0) => {
      const pairKey = `${origin}-${destination}`;
      if (activatingPair) return;
      setActivatingPair(pairKey);
      try {
        const created = await addRoute({
          origin,
          destination,
          departDate: getDefaultTrackingDateIso(35),
          stopsBucket: stops === 1 ? "ONE_STOP" : "NONSTOP",
        });
        addWatched(created.slug);
        setViewScope("personal");
        setSelectedRouteId(created.routeId);
        showNotice(
          `Activated live tracking for ${created.origin} → ${created.destination}`
        );
      } catch {
        openAddModal({ origin, destination });
      } finally {
        setActivatingPair(null);
      }
    },
    [activatingPair, addRoute, addWatched, setViewScope, showNotice, openAddModal]
  );

  const healthAbortRef = React.useRef<AbortController | null>(null);

  const loadHealth = useCallback(async () => {
    healthAbortRef.current?.abort();
    const controller = new AbortController();
    healthAbortRef.current = controller;
    setHealthLoading(true);
    try {
      const res = await fetch("/api/health?detail=1", {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) return;
      const json = (await res.json()) as HealthSummaryResponse;
      if (!controller.signal.aborted && json.ok) setHealth(json);
    } catch {
      // keep last snapshot or ignore abort
    } finally {
      if (healthAbortRef.current === controller) {
        setHealthLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadHealth();
    return () => {
      healthAbortRef.current?.abort();
    };
  }, [loadHealth]);

  const rankedRoutes = useMemo(
    () => rankRoutesForCountry(routes, country),
    [routes, country]
  );

  const watchedMatchedRoutes = useMemo(
    () => rankedRoutes.filter((r) => isWatched(r.slug)),
    [rankedRoutes, isWatched]
  );

  const regionHubCodes = useMemo(
    () => new Set(regionProfile.hubs.map((h) => h.code)),
    [regionProfile.hubs]
  );

  const regionCorridorPairs = useMemo(
    () =>
      new Set(
        regionProfile.corridors.map((c) => `${c.origin}-${c.destination}`)
      ),
    [regionProfile.corridors]
  );

  const liveRouteByPair = useMemo(() => {
    const map = new Map<string, TrackedRoute>();
    for (const r of rankedRoutes) {
      const k = `${r.origin}-${r.destination}`;
      if (!map.has(k)) map.set(k, r);
    }
    return map;
  }, [rankedRoutes]);

  // Live polled routes belonging to the active region
  const regionLiveRoutes = useMemo(() => {
    return rankedRoutes.filter((r) => {
      const pair = `${r.origin}-${r.destination}`;
      if (regionCorridorPairs.has(pair)) return true;
      if (regionKey === "IN") return true;
      return regionHubCodes.has(r.origin) && regionHubCodes.has(r.destination);
    });
  }, [rankedRoutes, regionCorridorPairs, regionHubCodes, regionKey]);

  // Regional flagship corridors not yet polled live in Neon
  const regionReadyCorridors = useMemo(() => {
    return regionProfile.corridors.filter(
      (c) => !liveRouteByPair.has(`${c.origin}-${c.destination}`)
    );
  }, [regionProfile.corridors, liveRouteByPair]);

  // Effective homepage scope: "personal" | "region" | "global"
  const effectiveScope: "personal" | "region" | "global" = useMemo(() => {
    if (hasPersonalWatchlist && viewScope === "personal" && watchedMatchedRoutes.length > 0) {
      return "personal";
    }
    return browseScope;
  }, [hasPersonalWatchlist, viewScope, watchedMatchedRoutes.length, browseScope]);

  const isRegionEmptyLive =
    effectiveScope === "region" && regionLiveRoutes.length === 0;

  const activeScopeRoutes = useMemo(() => {
    if (effectiveScope === "personal" && watchedMatchedRoutes.length > 0) {
      return watchedMatchedRoutes;
    }
    if (effectiveScope === "region") {
      return regionLiveRoutes;
    }
    return rankedRoutes;
  }, [effectiveScope, watchedMatchedRoutes, regionLiveRoutes, rankedRoutes]);

  const featuredRoute = useMemo(() => {
    if (isRegionEmptyLive) return null;
    if (selectedRouteId) {
      const found = activeScopeRoutes.find((r) => r.routeId === selectedRouteId);
      if (found) return found;
    }
    return activeScopeRoutes[0] ?? null;
  }, [isRegionEmptyLive, activeScopeRoutes, selectedRouteId]);

  const featuredReadyCorridor = isRegionEmptyLive
    ? regionReadyCorridors[0] ?? regionProfile.corridors[0] ?? null
    : null;

  const featuredMetrics = featuredRoute
    ? metricsByRouteId.get(featuredRoute.routeId) ?? null
    : null;
  const featuredIntervals = featuredRoute
    ? intervalsByRouteId.get(featuredRoute.routeId) ?? []
    : [];

  // Unified 3-card strip items (live routes first, then honest ready-to-track corridors in region mode)
  type StripItem =
    | { kind: "live"; route: TrackedRoute }
    | {
        kind: "ready";
        origin: string;
        destination: string;
        stops: 0 | 1;
        tag: string;
      };

  const stripItems = useMemo<StripItem[]>(() => {
    const out: StripItem[] = [];
    if (effectiveScope === "region") {
      const othersLive = regionLiveRoutes.filter(
        (r) => r.routeId !== featuredRoute?.routeId
      );
      for (const r of othersLive) {
        if (out.length >= 3) break;
        out.push({ kind: "live", route: r });
      }
      for (const c of regionReadyCorridors) {
        if (out.length >= 3) break;
        if (
          featuredReadyCorridor &&
          c.origin === featuredReadyCorridor.origin &&
          c.destination === featuredReadyCorridor.destination
        ) {
          continue;
        }
        out.push({
          kind: "ready",
          origin: c.origin,
          destination: c.destination,
          stops: c.stops,
          tag: c.tag,
        });
      }
      return out;
    }

    const others = activeScopeRoutes.filter(
      (r) => r.routeId !== featuredRoute?.routeId
    );
    const pool = others.length >= 3 ? others : activeScopeRoutes;
    for (const r of pool.slice(0, 3)) {
      out.push({ kind: "live", route: r });
    }
    return out;
  }, [
    effectiveScope,
    regionLiveRoutes,
    regionReadyCorridors,
    featuredRoute,
    featuredReadyCorridor,
    activeScopeRoutes,
  ]);

  const personalStats = useMemo(() => {
    const pool = activeScopeRoutes;
    let lowestFareInr: number | null = null;
    let lowestFarePair = "";
    let bestDropPct = 0;
    let bestDropPair = "";
    let targetCount = 0;

    for (const r of pool) {
      const m = metricsByRouteId.get(r.routeId);
      const price = m?.currentPriceInr ?? r.slot5TypicalInr;
      if (price > 0 && (lowestFareInr === null || price < lowestFareInr)) {
        lowestFareInr = price;
        lowestFarePair = `${r.origin} → ${r.destination}`;
      }
      if (m && m.pctVsTypical < bestDropPct) {
        bestDropPct = m.pctVsTypical;
        bestDropPair = `${r.origin} → ${r.destination}`;
      }
      if (typeof personalTargets[r.slug.toLowerCase()] === "number") {
        targetCount += 1;
      }
    }

    return {
      count: pool.length,
      lowestFareInr,
      lowestFarePair,
      bestDropPct,
      bestDropPair,
      targetCount,
    };
  }, [activeScopeRoutes, metricsByRouteId, personalTargets]);

  type CorridorTableItem =
    | { kind: "live"; route: TrackedRoute }
    | {
        kind: "ready";
        origin: string;
        destination: string;
        stops: 0 | 1;
        tag: string;
      };

  const filteredTableItems = useMemo<CorridorTableItem[]>(() => {
    let base: CorridorTableItem[];
    if (tableScope === "personal" && watchedMatchedRoutes.length > 0) {
      base = watchedMatchedRoutes.map((route) => ({ kind: "live", route }));
    } else if (tableScope === "region") {
      base = [
        ...regionLiveRoutes.map((route) => ({ kind: "live" as const, route })),
        ...regionReadyCorridors.map((c) => ({
          kind: "ready" as const,
          origin: c.origin,
          destination: c.destination,
          stops: c.stops,
          tag: c.tag,
        })),
      ];
    } else {
      base = rankedRoutes.map((route) => ({ kind: "live", route }));
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter((item) => {
      if (item.kind === "ready") {
        const originCity = getAirportCityName(item.origin).toLowerCase();
        const destCity = getAirportCityName(item.destination).toLowerCase();
        return [
          item.origin,
          item.destination,
          originCity,
          destCity,
          item.tag,
          `${item.origin}-${item.destination}`,
          `${item.origin} ${item.destination}`,
        ]
          .join(" ")
          .toLowerCase()
          .includes(q);
      }
      const route = item.route;
      const metrics = metricsByRouteId.get(route.routeId);
      const originCity = getAirportCityName(route.origin).toLowerCase();
      const destCity = getAirportCityName(route.destination).toLowerCase();
      const carrier =
        metrics?.currentBestInterval?.airlineName.toLowerCase() ?? "";
      const carrierCode =
        metrics?.currentBestInterval?.airlineCode.toLowerCase() ?? "";
      return [
        route.origin,
        route.destination,
        originCity,
        destCity,
        `${route.origin}-${route.destination}`,
        `${route.origin} ${route.destination}`,
        carrier,
        carrierCode,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [
    tableScope,
    watchedMatchedRoutes,
    regionLiveRoutes,
    regionReadyCorridors,
    rankedRoutes,
    metricsByRouteId,
    searchQuery,
  ]);

  const runLookup = useCallback(async (rawCode: string) => {
    const trimmed = rawCode.trim();
    if (!trimmed) {
      setLookupError(
        `Enter a flight number, like ${regionProfile.sampleFlightCodes[0]} or ${regionProfile.sampleFlightCodes[1]}.`
      );
      setLookupResult(null);
      return;
    }
    setLookupLoading(true);
    setLookupError(null);
    try {
      const res = await fetch(
        `/api/flight-lookup?code=${encodeURIComponent(trimmed)}`
      );
      const data = (await res.json()) as LookupResponse;
      if (!res.ok || !data.ok) {
        setLookupResult(null);
        setLookupError(data.error ?? "We couldn't find that flight number.");
        return;
      }
      setLookupResult(data);
    } catch {
      setLookupResult(null);
      setLookupError("Unable to look up that flight right now.");
    } finally {
      setLookupLoading(false);
    }
  }, [regionProfile.sampleFlightCodes]);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    await runLookup(flightCode);
  };

  const lastPolledAt = health?.recentPolls?.[0]?.polledAt ?? null;
  const totalChecks = health?.counts?.pollRuns ?? 0;
  const primaryMatch = lookupResult?.trackedMatches?.[0] ?? null;

  return (
    <div className="space-y-14">
      {/* CINEMATIC FIRST CLASS LOUNGE HERO */}
      <section className="relative pt-2 sm:pt-4">
        <CabinWindowBackdrop />

        {/* Regional & Personal Scope Toggle Bar */}
        <div className="relative z-10 mb-5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="inline-flex items-center gap-1 rounded-full bg-[#18120E]/92 border border-[#E8D6B3]/[0.14] p-1 backdrop-blur-md overflow-x-auto max-w-full">
            {hasPersonalWatchlist && (
              <button
                type="button"
                onClick={() => {
                  setViewScope("personal");
                  setSelectedRouteId(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  effectiveScope === "personal"
                    ? "bg-[#2B221A] text-[#E6C999] border border-[#E6C999]/30"
                    : "text-[#A89C8E] border border-transparent hover:text-[#F6F1E9]"
                }`}
              >
                <Bookmark className="h-3 w-3 fill-current" />
                <span>My Watchlist ({watchedMatchedRoutes.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setViewScope("all");
                setBrowseScope("region");
                setTableScope("region");
                setSelectedRouteId(null);
              }}
              className={`rounded-full px-3.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                effectiveScope === "region"
                  ? "bg-[#2B221A] text-[#E6C999] border border-[#E6C999]/30"
                  : "text-[#A89C8E] border border-transparent hover:text-[#F6F1E9]"
              }`}
            >
              {regionProfile.regionLabel}
            </button>
            <button
              type="button"
              onClick={() => {
                setViewScope("all");
                setBrowseScope("global");
                setTableScope("global");
                setSelectedRouteId(null);
              }}
              className={`rounded-full px-3.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                effectiveScope === "global"
                  ? "bg-[#2B221A] text-[#F6F1E9] border border-[#E8D6B3]/[0.16]"
                  : "text-[#A89C8E] border border-transparent hover:text-[#F6F1E9]"
              }`}
            >
              Global Live ({routes.length})
            </button>
          </div>

          {hasPersonalWatchlist && (
            <button
              type="button"
              onClick={() => void handleShareWatchlist()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E8D6B3]/[0.14] bg-[#18120E]/90 hover:border-[#E6C999]/40 px-3.5 py-1.5 text-[11px] font-medium text-[#E6C999] transition-colors whitespace-nowrap"
            >
              {shareCopied ? (
                <>
                  <Check className="h-3 w-3 text-[#34D399]" />
                  <span className="text-[#34D399]">Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="h-3 w-3" />
                  <span>Share List</span>
                </>
              )}
            </button>
          )}
        </div>

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Column: Staggered Editorial Serif + Quick-Track Bar */}
          <div className="lg:col-span-6 space-y-6">
            <div className="anim-rise inline-flex items-center gap-2 rounded-full bg-[#1D1610]/85 border border-[#E8D6B3]/15 px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#E6C999]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#E6C999]" />
              <span>FIRST CLASS FARE INTELLIGENCE</span>
            </div>

            <h1 className="anim-rise-hero font-editorial text-5xl sm:text-6xl font-semibold leading-[1.04] text-[#F6F1E9]">
              Fly Smarter.
              <br />
              Pay Less.
            </h1>

            <p className="anim-rise anim-delay-2 text-base text-[#A89C8E] max-w-md leading-relaxed">
              Automated {currency} fare monitoring &amp; instant email drop alerts.
            </p>

            {/* Subtle live fare check summary */}
            <div className="anim-rise anim-delay-3 flex flex-wrap items-center gap-2 text-xs text-[#A89C8E] tabular-nums">
              <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
              <span>
                {routes.length} tracked {routes.length === 1 ? "route" : "routes"}
                {totalChecks > 0 ? ` · ${totalChecks} price checks` : ""}
                {lastPolledAt
                  ? ` · Updated ${formatRelativeTime(lastPolledAt)}`
                  : ""}
              </span>
            </div>
          </div>

          {/* Right Column: 3D Tilt Smoked-Bronze Liquid-Glass Featured Fare Card */}
          <div className="lg:col-span-6 anim-rise anim-delay-2">
            {featuredRoute && featuredMetrics ? (
              <TiltGlassCard className="glass-bronze rounded-2xl p-6">
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      href={`/route/${featuredRoute.slug}`}
                      className="group min-w-0"
                    >
                      <div className="flex items-center gap-2 text-xl font-semibold tracking-tight text-[#F6F1E9] group-hover:text-[#E6C999] transition-colors">
                        <span>{featuredRoute.origin}</span>
                        <ArrowRight className="h-4 w-4 text-[#E6C999]" />
                        <span>{featuredRoute.destination}</span>
                      </div>
                      <div className="mt-1 text-xs text-[#A89C8E]">
                        {featuredMetrics.currentBestInterval?.airlineName ?? "—"}
                        {featuredMetrics.currentBestInterval?.flightNumbers
                          ? ` · ${featuredMetrics.currentBestInterval.flightNumbers}`
                          : ""}{" "}
                        · Departing {formatDisplayDate(featuredRoute.departDate)}
                      </div>
                    </Link>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleWatch(featuredRoute.slug)}
                        aria-pressed={isWatched(featuredRoute.slug)}
                        aria-label={
                          isWatched(featuredRoute.slug)
                            ? "Remove from watchlist"
                            : "Add to watchlist"
                        }
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                          isWatched(featuredRoute.slug)
                            ? "border-[#E6C999]/45 bg-[#2B221A] text-[#E6C999]"
                            : "border-[#E8D6B3]/[0.14] bg-[#19130E] text-[#A89C8E] hover:text-[#F6F1E9] hover:border-[#E8D6B3]/30"
                        }`}
                      >
                        <Bookmark
                          className={`h-3 w-3 ${
                            isWatched(featuredRoute.slug)
                              ? "fill-[#E6C999] text-[#E6C999]"
                              : ""
                          }`}
                        />
                        <span>
                          {isWatched(featuredRoute.slug) ? "Watching" : "Watch"}
                        </span>
                      </button>

                      <Link
                        href={`/route/${featuredRoute.slug}`}
                        className="hidden sm:inline-flex rounded-full border border-[#E8D6B3]/18 bg-[#221B15] px-3 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 text-[#E6C999] hover:border-[#E8D6B3]/35 transition-colors"
                      >
                        Set Alert
                      </Link>
                    </div>
                  </div>

                  {(() => {
                    const featCurr = featuredRoute.currency || "INR";
                    const featCurPrice =
                      featuredRoute.currentPriceLocal ??
                      featuredMetrics.currentBestInterval?.priceLocal ??
                      featuredMetrics.currentPriceInr;
                    const featLow =
                      featuredRoute.slot5LowLocal ?? featuredRoute.slot5LowInr;
                    const featHigh =
                      featuredRoute.slot5HighLocal ?? featuredRoute.slot5HighInr;
                    const v = computePriceVerdict(
                      featCurPrice,
                      featLow,
                      featHigh
                    );
                    return (
                      <div className="flex flex-wrap items-end justify-between gap-3">
                        <div className="space-y-1">
                          <div className="text-4xl font-semibold tracking-tight text-[#F6F1E9]">
                            {isHydrating ? (
                              <span className="shimmer-bar inline-block h-10 w-36 rounded-lg align-middle" />
                            ) : (
                              <AnimatedCurrency
                                value={featCurPrice}
                                sourceCurrency={featCurr}
                              />
                            )}
                          </div>
                          <div className="text-xs text-[#A89C8E] tabular-nums">
                            Typical: {formatRouteFare(featLow, featCurr)} –{" "}
                            {formatRouteFare(featHigh, featCurr)}
                          </div>
                          {getPersonalTarget(featuredRoute.slug) !== null && (
                            <div className="text-[11px] font-medium text-[#E6C999] tabular-nums">
                              Your target:{" "}
                              {formatRouteFare(getPersonalTarget(featuredRoute.slug)!, featCurr)}
                            </div>
                          )}
                        </div>
                        <VerdictPill label={v.label} tone={v.tone} />
                      </div>
                    );
                  })()}

                  <div className="pt-1">
                    <GoldStepPreview
                      key={`${featuredRoute.routeId}-${currency}`}
                      intervals={featuredIntervals}
                      sparklinePoints={featuredRoute.sparklinePoints}
                      sparklineDaysToDepart={featuredRoute.sparklineDaysToDepart}
                      formatFare={(val) =>
                        formatRouteFare(val, featuredRoute.currency || "INR")
                      }
                    />
                  </div>

                  <div className="pt-3 border-t border-[#E8D6B3]/[0.09] flex items-center justify-between text-xs">
                    <span className="text-[#74685C]">
                      {getAirportCityName(featuredRoute.origin)} to{" "}
                      {getAirportCityName(featuredRoute.destination)}
                    </span>
                    <Link
                      href={`/route/${featuredRoute.slug}`}
                      className="font-medium text-[#E6C999] hover:text-[#F3E1BF] transition-colors"
                    >
                      Inspect full fare history →
                    </Link>
                  </div>
                </div>
              </TiltGlassCard>
            ) : featuredReadyCorridor ? (
              <TiltGlassCard className="glass-bronze rounded-2xl p-6">
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xl font-semibold tracking-tight text-[#F6F1E9]">
                        <span>{featuredReadyCorridor.origin}</span>
                        <ArrowRight className="h-4 w-4 text-[#E6C999]" />
                        <span>{featuredReadyCorridor.destination}</span>
                      </div>
                      <div className="mt-1 text-xs text-[#A89C8E]">
                        {getAirportCityName(featuredReadyCorridor.origin)} to{" "}
                        {getAirportCityName(featuredReadyCorridor.destination)} ·{" "}
                        {featuredReadyCorridor.tag}
                      </div>
                    </div>

                    <span className="rounded-full border border-[#E6C999]/30 bg-[#E6C999]/10 px-3 py-1 text-[11px] font-medium text-[#E6C999] whitespace-nowrap shrink-0">
                      Ready to Track
                    </span>
                  </div>

                  <div className="rounded-xl border border-dashed border-[#E8D6B3]/18 bg-[#110D0A]/65 p-5 space-y-2.5">
                    <div className="font-editorial text-2xl font-semibold text-[#F6F1E9]">
                      Ready for Live Tracking
                    </div>
                    <p className="text-xs leading-relaxed text-[#A89C8E]">
                      Start live tracking. Live price history in{" "}
                      {currency} begins on the next scheduled check. Zero
                      fabricated prices or estimates shown.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={
                        activatingPair ===
                        `${featuredReadyCorridor.origin}-${featuredReadyCorridor.destination}`
                      }
                      onClick={() =>
                        void activateRegionalCorridor(
                          featuredReadyCorridor.origin,
                          featuredReadyCorridor.destination,
                          featuredReadyCorridor.stops
                        )
                      }
                      className="btn-champagne inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold disabled:opacity-60"
                    >
                      {activatingPair ===
                      `${featuredReadyCorridor.origin}-${featuredReadyCorridor.destination}` ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Activating…</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                          <span>
                            Start Tracking {featuredReadyCorridor.origin} →{" "}
                            {featuredReadyCorridor.destination}
                          </span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setViewScope("all");
                        setBrowseScope("global");
                        setTableScope("global");
                        setSelectedRouteId(null);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E8D6B3]/16 bg-[#19130E] hover:border-[#E8D6B3]/35 px-4 py-2.5 text-xs font-medium text-[#E6C999] transition-colors"
                    >
                      View Global Live Fares →
                    </button>
                  </div>

                  <div className="pt-3 border-t border-[#E8D6B3]/[0.09] flex items-center justify-between text-xs">
                    <span className="text-[#74685C]">
                      {regionProfile.regionLabel} Flagship Corridor
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        openAddModal({
                          origin: featuredReadyCorridor.origin,
                          destination: featuredReadyCorridor.destination,
                        })
                      }
                      className="font-medium text-[#E6C999] hover:text-[#F3E1BF] transition-colors"
                    >
                      Choose custom date →
                    </button>
                  </div>
                </div>
              </TiltGlassCard>
            ) : null}
          </div>
        </div>

        {/* Unmistakable Hero Route Search Bar (Zero Airport Code Knowledge Needed) */}
        <div
          data-tour="hero-search"
          className="relative z-30 mt-7 anim-rise anim-delay-3"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setQuickError(null);
              setHeroSearchResult(null);
              const resolvedFrom = resolveAirportCode(quickOrigin, regionKey);
              const resolvedTo = resolveAirportCode(quickDest, regionKey);
              if (!resolvedFrom || !resolvedTo) {
                setQuickError("Choose both a departure and destination city.");
                return;
              }
              if (resolvedFrom.code === resolvedTo.code) {
                setQuickError("Departure and destination must be different.");
                return;
              }
              setQuickOrigin(resolvedFrom.code);
              setQuickDest(resolvedTo.code);

              // Collect all tracked routes for this pair, preferring active region if duplicate dates exist
              const rawMatches = routes.filter(
                (r) =>
                  r.origin === resolvedFrom.code &&
                  r.destination === resolvedTo.code
              );
              const byDate = new Map<string, TrackedRoute>();
              for (const r of rawMatches) {
                const dk = r.departDate.slice(0, 10);
                const prev = byDate.get(dk);
                if (
                  !prev ||
                  (r.posCountry.toUpperCase() === country.toUpperCase() &&
                    prev.posCountry.toUpperCase() !== country.toUpperCase())
                ) {
                  byDate.set(dk, r);
                }
              }
              const pairRoutes = Array.from(byDate.values()).sort((a, b) =>
                a.departDate.localeCompare(b.departDate)
              );

              const cleanDate = quickDate.trim();
              if (cleanDate) {
                const exactMatch = pairRoutes.find(
                  (r) => r.departDate.slice(0, 10) === cleanDate
                );
                if (exactMatch) {
                  router.push(`/route/${exactMatch.slug}`);
                  return;
                }
                setHeroSearchResult({
                  kind: "missing",
                  origin: resolvedFrom.code,
                  originCity: resolvedFrom.city,
                  destination: resolvedTo.code,
                  destinationCity: resolvedTo.city,
                  departDate: cleanDate,
                  matchingRoutes: pairRoutes,
                  googleFlightsUrl: buildGoogleFlightsUrl(
                    resolvedFrom.code,
                    resolvedTo.code,
                    cleanDate,
                    "ANY",
                    currency,
                    country
                  ),
                });
                return;
              }

              if (pairRoutes.length === 1) {
                router.push(`/route/${pairRoutes[0].slug}`);
                return;
              }

              if (pairRoutes.length >= 2) {
                setHeroSearchResult({
                  kind: "multiple",
                  origin: resolvedFrom.code,
                  originCity: resolvedFrom.city,
                  destination: resolvedTo.code,
                  destinationCity: resolvedTo.city,
                  departDate: "",
                  matchingRoutes: pairRoutes,
                  googleFlightsUrl: buildGoogleFlightsUrl(
                    resolvedFrom.code,
                    resolvedTo.code,
                    pairRoutes[0].departDate.slice(0, 10),
                    "ANY",
                    currency,
                    country
                  ),
                });
                return;
              }

              setHeroSearchResult({
                kind: "missing",
                origin: resolvedFrom.code,
                originCity: resolvedFrom.city,
                destination: resolvedTo.code,
                destinationCity: resolvedTo.city,
                departDate: "",
                matchingRoutes: [],
                googleFlightsUrl: buildGoogleFlightsUrl(
                  resolvedFrom.code,
                  resolvedTo.code,
                  getDefaultTrackingDateIso(35),
                  "ANY",
                  currency,
                  country
                ),
              });
            }}
            className="rounded-2xl border border-[#E6C999]/[0.20] bg-[#15100C]/92 backdrop-blur-md p-3.5 sm:p-4 shadow-[0_22px_58px_rgba(0,0,0,0.62)]"
          >
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_minmax(175px,0.72fr)_auto] gap-2.5 lg:gap-2 items-end">
              <AirportCombobox
                id="hero-from"
                label="From"
                value={quickOrigin}
                onChange={(code) => {
                  quickTouchedRef.current = true;
                  setQuickError(null);
                  setHeroSearchResult(null);
                  setQuickOrigin(code);
                }}
                placeholder="City or airport (e.g. Ranchi)"
                region={regionKey}
                compact
              />

              <div className="flex justify-center lg:pb-1">
                <button
                  type="button"
                  onClick={() => {
                    quickTouchedRef.current = true;
                    setQuickError(null);
                    setHeroSearchResult(null);
                    setQuickOrigin(quickDest);
                    setQuickDest(quickOrigin);
                  }}
                  aria-label="Swap departure and destination cities"
                  title="Swap cities"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E6C999]/[0.20] bg-[#1E1712] text-[#E6C999] hover:border-[#E6C999]/45 hover:bg-[#2B221A] transition-colors shrink-0"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <AirportCombobox
                id="hero-to"
                label="To"
                value={quickDest}
                onChange={(code) => {
                  quickTouchedRef.current = true;
                  setQuickError(null);
                  setHeroSearchResult(null);
                  setQuickDest(code);
                }}
                placeholder="City or airport (e.g. Bangalore)"
                region={regionKey}
                compact
              />

              <DatePicker
                id="hero-date"
                label="Departure (Optional)"
                value={quickDate}
                onChange={(val) => {
                  setHeroSearchResult(null);
                  setQuickDate(val);
                }}
                optional
                placeholder="Any date"
                highlightedDates={heroTrackedDates}
                align="right"
              />

              <button
                type="submit"
                className="btn-champagne inline-flex h-[46px] w-full lg:w-auto items-center justify-center gap-2 rounded-xl px-5 text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0"
              >
                <Search className="h-3.5 w-3.5 stroke-[2.4]" />
                <span>Search</span>
              </button>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-[#A89C8E]">
                Search by city or airport name. No airport codes needed.
              </span>
              {quickError && (
                <span className="text-[#F07167] font-medium">{quickError}</span>
              )}
            </div>
          </form>

          {heroSearchResult && (
            <div
              role="region"
              aria-label="Search results"
              className="mt-3 rounded-2xl border border-[#E6C999]/20 bg-[#15100C]/95 backdrop-blur-md p-4 sm:p-5 shadow-[0_18px_48px_rgba(0,0,0,0.58)] space-y-3.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="text-[11px] font-medium uppercase tracking-[0.1em] text-[#E6C999]">
                    Search Results
                  </div>
                  {heroSearchResult.kind === "multiple" ? (
                    <p className="text-sm font-medium text-[#F6F1E9]">
                      Tracked dates for {heroSearchResult.originCity} to{" "}
                      {heroSearchResult.destinationCity}:
                    </p>
                  ) : heroSearchResult.matchingRoutes.length > 0 &&
                    heroSearchResult.departDate ? (
                    <p className="text-sm text-[#F6F1E9]">
                      No tracked flights on{" "}
                      <span className="font-semibold text-[#E6C999]">
                        {formatDisplayDate(heroSearchResult.departDate)}
                      </span>{" "}
                      yet. Other tracked dates for{" "}
                      {heroSearchResult.originCity} to{" "}
                      {heroSearchResult.destinationCity}:
                    </p>
                  ) : (
                    <p className="text-sm text-[#F6F1E9]">
                      We are not tracking{" "}
                      <span className="font-semibold">
                        {heroSearchResult.originCity} ({heroSearchResult.origin})
                      </span>{" "}
                      to{" "}
                      <span className="font-semibold">
                        {heroSearchResult.destinationCity} (
                        {heroSearchResult.destination})
                      </span>
                      {heroSearchResult.departDate ? (
                        <>
                          {" "}
                          on{" "}
                          <span className="font-semibold text-[#E6C999]">
                            {formatDisplayDate(heroSearchResult.departDate)}
                          </span>
                        </>
                      ) : null}{" "}
                      yet.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setHeroSearchResult(null)}
                  aria-label="Close search results"
                  className="rounded-lg p-1 text-[#A89C8E] hover:bg-[#221B15] hover:text-[#F6F1E9] transition-colors shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {heroSearchResult.matchingRoutes.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {heroSearchResult.matchingRoutes.map((r) => {
                    const rm = metricsByRouteId.get(r.routeId);
                    const rCurr = r.currency || "INR";
                    const rPrice =
                      r.currentPriceLocal ??
                      rm?.currentBestInterval?.priceLocal ??
                      rm?.currentPriceInr ??
                      r.slot5TypicalLocal ??
                      r.slot5TypicalInr;
                    const rVerdict = computePriceVerdict(
                      rPrice,
                      r.slot5LowLocal ?? r.slot5LowInr,
                      r.slot5HighLocal ?? r.slot5HighInr
                    );
                    return (
                      <Link
                        key={r.routeId}
                        href={`/route/${r.slug}`}
                        className="group flex items-center justify-between gap-3 rounded-xl border border-[#E8D6B3]/[0.12] bg-[#120D0A] hover:border-[#E6C999]/40 hover:bg-[#1B1510] px-3.5 py-3 transition-colors min-w-0"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#F6F1E9] group-hover:text-[#E6C999] tabular-nums transition-colors">
                            {formatDisplayDate(r.departDate)}
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#A89C8E] truncate">
                            {formatStopsLabel(r.stopsBucket)}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span className="text-xs font-semibold tabular-nums text-[#F6F1E9]">
                            {formatRouteFare(rPrice, rCurr)}
                          </span>
                          <VerdictPill
                            label={rVerdict.label}
                            tone={rVerdict.tone}
                          />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}

              {heroSearchResult.kind === "multiple" ? (
                <div className="pt-1 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      openAddModal({
                        origin: heroSearchResult.origin,
                        destination: heroSearchResult.destination,
                      })
                    }
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-[#E6C999]/30 bg-[#1E1712] hover:border-[#E6C999]/55 px-4 text-xs font-medium text-[#E6C999] transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Track another date</span>
                  </button>
                </div>
              ) : (
                <div className="pt-1 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      openAddModal({
                        origin: heroSearchResult.origin,
                        destination: heroSearchResult.destination,
                        ...(heroSearchResult.departDate
                          ? { departDate: heroSearchResult.departDate }
                          : {}),
                      })
                    }
                    className="btn-champagne inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-5 text-xs font-semibold whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5 stroke-[2.4]" />
                    <span>Track this flight</span>
                  </button>

                  <a
                    href={heroSearchResult.googleFlightsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[#E6C999]/25 bg-[#19130E] hover:border-[#E6C999]/50 hover:text-[#F6F1E9] px-5 text-xs font-medium text-[#E6C999] transition-colors whitespace-nowrap"
                  >
                    <span>Check on Google Flights</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 3-Column Hero Sparkline / Regional Ready Strip */}
        {stripItems.length > 0 && (
          <div
            data-tour="route-cards"
            className="relative z-10 mt-8 grid grid-cols-1 md:grid-cols-3 gap-4 anim-rise anim-delay-4"
          >
            {stripItems.map((item) => {
              if (item.kind === "ready") {
                const pairKey = `${item.origin}-${item.destination}`;
                const isActivating = activatingPair === pairKey;
                return (
                  <SpotlightCard
                    key={`strip-ready-${regionKey}-${pairKey}`}
                    className="rounded-2xl bg-[#15100C]/90 border border-dashed border-[#E8D6B3]/18 hover:border-[#E6C999]/40 p-4 transition-colors"
                  >
                    <div className="space-y-3 h-full flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-sm font-semibold text-[#F6F1E9]">
                            <span>{item.origin}</span>
                            <ArrowRight className="h-3 w-3 text-[#E6C999]" />
                            <span>{item.destination}</span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#A89C8E] leading-snug">
                            {getAirportCityName(item.origin)} to{" "}
                            {getAirportCityName(item.destination)}
                          </div>
                        </div>
                        <span className="rounded-full border border-[#E6C999]/25 bg-[#E6C999]/10 px-2 py-0.5 text-[10px] font-medium text-[#E6C999] shrink-0 whitespace-nowrap">
                          Ready
                        </span>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[#E8D6B3]/[0.07]">
                        <span className="text-[10px] text-[#74685C] truncate">
                          {item.tag}
                        </span>
                        <button
                          type="button"
                          disabled={isActivating}
                          onClick={() =>
                            void activateRegionalCorridor(
                              item.origin,
                              item.destination,
                              item.stops
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-full border border-[#E6C999]/30 bg-[#221B15] hover:border-[#E6C999]/55 px-2.5 py-0.5 text-[10px] font-semibold text-[#E6C999] transition-colors disabled:opacity-60"
                        >
                          {isActivating ? (
                            <Loader2 className="h-2.5 w-2.5 animate-spin" />
                          ) : (
                            <Plus className="h-2.5 w-2.5" />
                          )}
                          <span>Track Live</span>
                        </button>
                      </div>
                    </div>
                  </SpotlightCard>
                );
              }

              const route = item.route;
              const m = metricsByRouteId.get(route.routeId);
              if (!m) return null;
              const ivs = intervalsByRouteId.get(route.routeId) ?? [];
              const sparkColor =
                m.pctVsTypical <= -3
                  ? "#34D399"
                  : m.pctVsTypical >= 15
                    ? "#F07167"
                    : "#E6C999";
              const isSelected = featuredRoute?.routeId === route.routeId;

              return (
                <SpotlightCard
                  key={route.routeId}
                  onClick={() => setSelectedRouteId(route.routeId)}
                  className={`cursor-pointer rounded-2xl bg-[#15100C]/90 border p-4 transition-colors ${
                    isSelected
                      ? "border-[#E6C999]/45 ring-1 ring-[#E6C999]/20"
                      : "border-[#E8D6B3]/10 hover:border-[#E8D6B3]/28"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-[#F6F1E9]">
                          <span>{route.origin}</span>
                          <ArrowRight className="h-3 w-3 text-[#E6C999]" />
                          <span>{route.destination}</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#A89C8E] leading-snug">
                          {getAirportCityName(route.origin)} to{" "}
                          {getAirportCityName(route.destination)}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        {isHydrating ? (
                          <span className="shimmer-bar inline-block h-5 w-16 rounded" />
                        ) : (
                          <>
                            <div className="text-sm font-semibold tabular-nums text-[#F6F1E9]">
                              {formatRouteFare(
                                route.currentPriceLocal ??
                                  m.currentBestInterval?.priceLocal ??
                                  m.currentPriceInr,
                                route.currency || "INR"
                              )}
                            </div>
                            <div className="mt-0.5 flex items-center justify-end gap-1 text-[10px]">
                              <TrendChip pct={m.pctVsTypical} />
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {getPersonalTarget(route.slug) !== null && (
                      <div className="text-[10px] font-medium text-[#E6C999] tabular-nums">
                        Your target:{" "}
                        {formatRouteFare(
                          getPersonalTarget(route.slug)!,
                          route.currency || "INR"
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-[#E8D6B3]/[0.07]">
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleWatch(route.slug);
                          }}
                          aria-pressed={isWatched(route.slug)}
                          aria-label={
                            isWatched(route.slug)
                              ? `Remove ${route.origin} to ${route.destination} from watchlist`
                              : `Watch ${route.origin} to ${route.destination}`
                          }
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                            isWatched(route.slug)
                              ? "border-[#E6C999]/40 bg-[#2B221A] text-[#E6C999]"
                              : "border-[#E8D6B3]/[0.10] bg-[#19130E] text-[#74685C] hover:text-[#E6C999]"
                          }`}
                        >
                          <Bookmark
                            className={`h-2.5 w-2.5 ${
                              isWatched(route.slug)
                                ? "fill-[#E6C999] text-[#E6C999]"
                                : ""
                            }`}
                          />
                          <span>
                            {isWatched(route.slug) ? "Watching" : "Watch"}
                          </span>
                        </button>
                        <span className="text-[10px] text-[#74685C] tabular-nums truncate">
                          {formatDisplayDate(route.departDate)}
                        </span>
                      </div>
                      <MicroSparkline
                        intervals={ivs}
                        sparklinePoints={route.sparklinePoints}
                        color={sparkColor}
                      />
                    </div>
                  </div>
                </SpotlightCard>
              );
            })}
          </div>
        )}
      </section>

      {/* Personal / Region-Scoped Stats Strip */}
      {isRegionEmptyLive ? (
        <div className="relative z-10 rounded-2xl border border-[#E8D6B3]/[0.11] overflow-hidden grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E8D6B3]/[0.09]">
          <div className="bg-[#15100C] p-4 sm:p-5 space-y-1">
            <div className="text-[11px] text-[#A89C8E]">Regional Corridors</div>
            <div className="text-xl sm:text-2xl font-semibold tabular-nums text-[#F6F1E9]">
              {regionProfile.corridors.length} flagship
            </div>
            <div className="text-[10px] text-[#74685C] truncate">
              {regionProfile.regionLabel} gateways
            </div>
          </div>
          <div className="bg-[#15100C] p-4 sm:p-5 space-y-1">
            <div className="text-[11px] text-[#A89C8E]">Live in Region</div>
            <div className="text-xl sm:text-2xl font-semibold tabular-nums text-[#E6C999]">
              0 live · {regionReadyCorridors.length} ready
            </div>
            <div className="text-[10px] text-[#74685C] truncate">
              Activate any corridor in 1 click
            </div>
          </div>
          <div className="bg-[#15100C] p-4 sm:p-5 space-y-1">
            <div className="text-[11px] text-[#A89C8E]">Global Live Network</div>
            <div className="text-xl sm:text-2xl font-semibold tabular-nums text-[#34D399]">
              {routes.length} live
            </div>
            <div className="text-[10px] text-[#74685C] truncate">
              Active automated polling
            </div>
          </div>
          <div className="bg-[#15100C] p-4 sm:p-5 space-y-1">
            <div className="text-[11px] text-[#A89C8E]">Active Region</div>
            <div className="text-xl sm:text-2xl font-semibold tabular-nums text-[#F6F1E9]">
              {country} · {currency} · {timezoneShort}
            </div>
            <div className="text-[10px] text-[#74685C] truncate">
              {countryName} display
            </div>
          </div>
        </div>
      ) : (
        <div className="relative z-10 rounded-2xl border border-[#E8D6B3]/[0.11] overflow-hidden grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E8D6B3]/[0.09]">
          <div className="bg-[#15100C] p-4 sm:p-5 space-y-1">
            <div className="text-[11px] text-[#A89C8E]">
              {effectiveScope === "personal"
                ? "Your Watched Routes"
                : effectiveScope === "region"
                  ? `Live in ${regionProfile.regionLabel}`
                  : "Tracked Corridors"}
            </div>
            <div className="text-xl sm:text-2xl font-semibold tabular-nums text-[#F6F1E9]">
              <AnimatedCounter value={personalStats.count} />
            </div>
            <div className="text-[10px] text-[#74685C] truncate">
              {effectiveScope === "personal"
                ? "Synced to this browser"
                : effectiveScope === "region"
                  ? `${regionReadyCorridors.length} more ready to track`
                  : `Ranked for ${countryName}`}
            </div>
          </div>

          <div className="bg-[#15100C] p-4 sm:p-5 space-y-1">
            <div className="text-[11px] text-[#A89C8E]">Lowest Fare</div>
            <div className="text-xl sm:text-2xl font-semibold tabular-nums text-[#34D399]">
              {personalStats.lowestFareInr !== null ? (
                formatFare(personalStats.lowestFareInr)
              ) : (
                "—"
              )}
            </div>
            <div className="text-[10px] text-[#74685C] truncate">
              {personalStats.lowestFarePair || "Updating"}
            </div>
          </div>

          <div className="bg-[#15100C] p-4 sm:p-5 space-y-1">
            <div className="text-[11px] text-[#A89C8E]">Best Drop vs Typical</div>
            <div className="text-xl sm:text-2xl font-semibold tabular-nums text-[#E6C999]">
              {personalStats.bestDropPct < 0
                ? `${personalStats.bestDropPct.toFixed(0)}%`
                : "Steady"}
            </div>
            <div className="text-[10px] text-[#74685C] truncate">
              {personalStats.bestDropPct < 0
                ? personalStats.bestDropPair
                : "Within typical range"}
            </div>
          </div>

          <div className="bg-[#15100C] p-4 sm:p-5 space-y-1">
            <div className="text-[11px] text-[#A89C8E]">
              {personalStats.targetCount > 0 ? "Personal Targets" : "Local View"}
            </div>
            <div className="text-xl sm:text-2xl font-semibold tabular-nums text-[#F6F1E9]">
              {personalStats.targetCount > 0
                ? personalStats.targetCount
                : `${currency} · ${timezoneShort}`}
            </div>
            <div className="text-[10px] text-[#74685C] truncate">
              {personalStats.targetCount > 0
                ? `Saved caps · ${currency}`
                : `${countryName} auto-view`}
            </div>
          </div>
        </div>
      )}

      {/* Subtle Champagne Section Divider */}
      <div className="h-px w-full bg-gradient-to-r from-transparent via-[#E8D6B3]/18 to-transparent" />

      {/* ANIMATED FLIGHT CORRIDOR ARC MAP */}
      <RouteArcNetwork
        onActivateCorridor={(origin, destination) =>
          openAddModal({ origin, destination })
        }
      />

      {/* HOW FARE PROTECTION WORKS — 3-Card Animated Spotlight Bento */}
      <RevealOnScroll>
        <section className="space-y-6">
          <div className="text-center space-y-2 max-w-xl mx-auto">
            <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#E6C999]">
              How Fare Protection Works
            </div>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F6F1E9]">
              Quiet vigilance for every ticket.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Card 1: Continuous Fare Monitoring */}
            <SpotlightCard className="glass-panel rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div className="flex items-center justify-between gap-3">
                <div className="relative h-11 w-11 rounded-full border border-[#E8D6B3]/20 bg-[#1B1510] flex items-center justify-center overflow-hidden shrink-0">
                  <div
                    className="anim-radar-sweep absolute inset-0"
                    style={{
                      background:
                        "conic-gradient(from 0deg, transparent 0deg, rgba(230,201,153,0.32) 70deg, transparent 72deg)",
                    }}
                  />
                  <span className="relative h-2.5 w-2.5 rounded-full bg-[#E6C999]" />
                </div>
                <div className="flex items-center gap-1.5 rounded-full border border-[#E8D6B3]/[0.10] bg-[#120D0A] px-2.5 py-1 text-[10px] text-[#A89C8E]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                  <span className="tabular-nums">Every ~2–4h</span>
                </div>
              </div>
              <div className="space-y-1.5">
                <h3 className="font-editorial text-xl font-semibold text-[#F6F1E9]">
                  Continuous Fare Monitoring
                </h3>
                <p className="text-xs leading-relaxed text-[#A89C8E]">
                  Watching{" "}
                  <span className="text-[#E6C999] font-semibold">
                    <AnimatedCounter value={routes.length} /> active routes
                  </span>{" "}
                  with{" "}
                  <span className="text-[#F6F1E9] font-semibold">
                    <AnimatedCounter value={totalChecks} /> price checks
                  </span>{" "}
                  logged automatically.
                </p>
              </div>
            </SpotlightCard>

            {/* Card 2: Typical-Range Intelligence */}
            <SpotlightCard className="glass-panel rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div className="h-11 flex flex-col justify-center gap-2">
                <div className="relative h-1.5 w-full rounded-full bg-[#2B221A]">
                  <div className="h-full w-full rounded-full bg-gradient-to-r from-[#34D399]/70 via-[#E6C999]/70 to-[#F07167]/70" />
                  <span className="anim-range-slide absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3.5 w-3.5 rounded-full bg-[#F6F1E9] shadow-[0_0_10px_rgba(230,201,153,0.75)] ring-2 ring-[#15100C]" />
                </div>
                <div className="flex justify-between text-[10px] text-[#74685C]">
                  <span className="text-[#34D399]">Good Deal</span>
                  <span>Fair Price</span>
                  <span className="text-[#F07167]">Price High</span>
                </div>
              </div>
              <div className="space-y-1.5">
                <h3 className="font-editorial text-xl font-semibold text-[#F6F1E9]">
                  Typical-Range Intelligence
                </h3>
                <p className="text-xs leading-relaxed text-[#A89C8E]">
                  Every live {currency} fare is measured against its own route
                  range so you know at a glance when to book or wait.
                </p>
              </div>
            </SpotlightCard>

            {/* Card 3: Verified Instant Alerts */}
            <SpotlightCard className="glass-panel rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div className="flex items-center justify-between gap-2.5">
                <div className="relative h-11 w-11 rounded-full border border-[#34D399]/25 bg-[#34D399]/10 flex items-center justify-center shrink-0">
                  <span className="anim-radar-ping absolute inset-1 rounded-full border border-[#34D399]/40" />
                  <Bell className="relative h-4 w-4 text-[#34D399]" />
                </div>
                <div className="rounded-lg border border-[#E8D6B3]/[0.12] bg-[#120D0A] px-2.5 py-1.5 text-[10px] leading-tight text-right">
                  <div className="font-semibold text-[#F6F1E9] tabular-nums">
                    {regionProfile.bentoPreview.pair} ·{" "}
                    {formatFare(regionProfile.bentoPreview.examplePriceInr)}
                  </div>
                  <div className="text-[#34D399]">
                    {regionProfile.bentoPreview.label}
                  </div>
                </div>
              </div>
              <div className="space-y-1.5">
                <h3 className="font-editorial text-xl font-semibold text-[#F6F1E9]">
                  Verified Instant Alerts
                </h3>
                <p className="text-xs leading-relaxed text-[#A89C8E]">
                  Protected by double opt-in email confirmation, anti-spam rate
                  limits, and one-click unsubscribe in every alert.
                </p>
              </div>
            </SpotlightCard>
          </div>
        </section>
      </RevealOnScroll>

      {/* ALL TRACKED CORRIDORS TABLE */}
      <RevealOnScroll>
        <section className="glass-panel rounded-2xl overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-[#E8D6B3]/[0.09]">
            <div>
              <h2 className="font-editorial text-xl font-semibold text-[#F6F1E9]">
                {tableScope === "personal"
                  ? "Your Watched Corridors"
                  : tableScope === "region"
                    ? `${regionProfile.regionLabel} Corridors`
                    : "All Tracked Corridors"}
              </h2>
              <p className="text-xs text-[#A89C8E]">
                {tableScope === "region"
                  ? "Live polled routes and flagship regional corridors ready to activate."
                  : "Click any route for full fare history and email drop alerts."}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full sm:w-auto">
              <div className="inline-flex items-center gap-0.5 rounded-full bg-[#19130E] border border-[#E8D6B3]/[0.10] p-0.5 self-start sm:self-auto">
                {hasPersonalWatchlist && (
                  <button
                    type="button"
                    onClick={() => setTableScope("personal")}
                    className={`rounded-full px-3 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                      tableScope === "personal"
                        ? "bg-[#2B221A] text-[#E6C999] border border-[#E6C999]/30"
                        : "text-[#A89C8E] border border-transparent hover:text-[#F6F1E9]"
                    }`}
                  >
                    Watchlist
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTableScope("region")}
                  className={`rounded-full px-3 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                    tableScope === "region"
                      ? "bg-[#2B221A] text-[#E6C999] border border-[#E6C999]/30"
                      : "text-[#A89C8E] border border-transparent hover:text-[#F6F1E9]"
                  }`}
                >
                  {regionProfile.regionLabel}
                </button>
                <button
                  type="button"
                  onClick={() => setTableScope("global")}
                  className={`rounded-full px-3 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                    tableScope === "global"
                      ? "bg-[#2B221A] text-[#F6F1E9] border border-[#E8D6B3]/[0.14]"
                      : "text-[#A89C8E] border border-transparent hover:text-[#F6F1E9]"
                  }`}
                >
                  Global Live
                </button>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#74685C]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter city or code..."
                  aria-label="Filter tracked corridors"
                  className="glass-input h-9 w-full rounded-full pl-9 pr-8 text-xs"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear filter"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#74685C] hover:text-[#F6F1E9]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead>
                <tr className="border-b border-[#E8D6B3]/[0.08] bg-[#19130E]/60 text-[11px] font-medium text-[#A89C8E]">
                  <th className="py-3 pl-5 pr-3">Route</th>
                  <th className="py-3 px-3">Departure</th>
                  <th className="py-3 px-3 text-right">Current Fare</th>
                  <th className="py-3 px-5">Historical Range</th>
                  <th className="py-3 px-3">Verdict</th>
                  <th className="py-3 pl-3 pr-5 text-right">Alerts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8D6B3]/[0.07] text-xs">
                {filteredTableItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-14 px-5 text-center text-[#A89C8E]"
                    >
                      No routes match your search.
                    </td>
                  </tr>
                ) : (
                  filteredTableItems.map((item) => {
                    if (item.kind === "ready") {
                      const pairKey = `${item.origin}-${item.destination}`;
                      const isActivating = activatingPair === pairKey;
                      return (
                        <tr
                          key={`tbl-ready-${regionKey}-${pairKey}`}
                          className="hover:bg-[#1E1712] transition-colors"
                        >
                          <td className="py-4 pl-5 pr-3">
                            <div className="flex items-center gap-2.5">
                              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-dashed border-[#E6C999]/35 bg-[#19130E] text-[#E6C999] shrink-0">
                                <Plus className="h-3.5 w-3.5" />
                              </span>
                              <div>
                                <div className="flex items-center gap-2 text-sm font-semibold text-[#F6F1E9]">
                                  <span>{item.origin}</span>
                                  <ArrowRight className="h-3.5 w-3.5 text-[#E6C999]" />
                                  <span>{item.destination}</span>
                                </div>
                                <div className="mt-1 text-[11px] text-[#A89C8E]">
                                  {getAirportCityName(item.origin)} to{" "}
                                  {getAirportCityName(item.destination)} ·{" "}
                                  {item.tag}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-3 whitespace-nowrap text-xs text-[#74685C]">
                            Flexible · +35d
                          </td>
                          <td className="py-4 px-3 text-right whitespace-nowrap text-xs text-[#A89C8E]">
                            Pending activation
                          </td>
                          <td className="py-4 px-5 min-w-[210px]">
                            <span className="inline-flex items-center rounded-full border border-dashed border-[#E8D6B3]/[0.16] bg-[#19130E] px-2.5 py-0.5 text-[10px] text-[#A89C8E]">
                              Starts on next scheduled check
                            </span>
                          </td>
                          <td className="py-4 px-3 whitespace-nowrap">
                            <span className="inline-flex items-center rounded-full border border-[#E6C999]/25 bg-[#E6C999]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#E6C999]">
                              Ready to Track
                            </span>
                          </td>
                          <td className="py-4 pl-3 pr-5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              disabled={isActivating}
                              onClick={() =>
                                void activateRegionalCorridor(
                                  item.origin,
                                  item.destination,
                                  item.stops
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-full border border-[#E6C999]/35 bg-[#2B221A] hover:border-[#E6C999]/60 px-3 py-1 text-[11px] font-semibold text-[#E6C999] transition-colors disabled:opacity-60"
                            >
                              {isActivating ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Plus className="h-3 w-3" />
                              )}
                              <span>Track Live</span>
                            </button>
                          </td>
                        </tr>
                      );
                    }

                    const route = item.route;
                    const metrics = metricsByRouteId.get(route.routeId);
                    if (!metrics) return null;
                    const best = metrics.currentBestInterval;
                    const originCity = getAirportCityName(route.origin);
                    const destCity = getAirportCityName(route.destination);
                    const countdown = formatDepartureCountdown(route.departDate);
                    const routeCurr = route.currency || "INR";
                    const curPrice =
                      route.currentPriceLocal ??
                      metrics.currentBestInterval?.priceLocal ??
                      metrics.currentPriceInr;
                    const low =
                      route.historicalLowLocal ??
                      route.historicalLowInr ??
                      metrics.lowestWindow?.priceInr ??
                      curPrice;
                    const high =
                      route.historicalHighLocal ??
                      route.historicalHighInr ??
                      Math.max(curPrice, low);
                    const hasRange = high > low;
                    const markerPct = hasRange
                      ? Math.max(
                          0,
                          Math.min(100, ((curPrice - low) / (high - low)) * 100)
                        )
                      : 0;
                    const verdict = computePriceVerdict(
                      curPrice,
                      route.slot5LowLocal ?? route.slot5LowInr,
                      route.slot5HighLocal ?? route.slot5HighInr
                    );
                    const watched = isWatched(route.slug);
                    const personalTarget = getPersonalTarget(route.slug);

                    return (
                      <tr
                        key={route.routeId}
                        onClick={() => router.push(`/route/${route.slug}`)}
                        className="group cursor-pointer hover:bg-[#1E1712] transition-colors"
                      >
                        <td className="py-4 pl-5 pr-3">
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleWatch(route.slug);
                              }}
                              aria-pressed={watched}
                              aria-label={
                                watched
                                  ? `Remove ${route.origin} to ${route.destination} from watchlist`
                                  : `Watch ${route.origin} to ${route.destination}`
                              }
                              title={watched ? "Remove from watchlist" : "Watch route"}
                              className={`flex h-7 w-7 items-center justify-center rounded-full border transition-colors shrink-0 ${
                                watched
                                  ? "border-[#E6C999]/45 bg-[#2B221A] text-[#E6C999]"
                                  : "border-[#E8D6B3]/[0.10] bg-[#19130E] text-[#74685C] hover:text-[#E6C999] hover:border-[#E8D6B3]/30"
                              }`}
                            >
                              <Bookmark
                                className={`h-3.5 w-3.5 ${
                                  watched ? "fill-[#E6C999]" : ""
                                }`}
                              />
                            </button>
                            <div>
                              <div className="flex items-center gap-2 text-sm font-semibold text-[#F6F1E9]">
                                <span>{route.origin}</span>
                                <ArrowRight className="h-3.5 w-3.5 text-[#E6C999]" />
                                <span>{route.destination}</span>
                              </div>
                              <div className="mt-1 text-[11px] text-[#A89C8E] flex flex-wrap items-center gap-1.5">
                                <span>
                                  {originCity} to {destCity} ·{" "}
                                  {formatStopsLabel(route.stopsBucket)}
                                </span>
                                {personalTarget !== null && (
                                  <span className="rounded-full border border-[#E6C999]/25 bg-[#E6C999]/10 px-2 py-0.5 text-[10px] font-medium text-[#E6C999] tabular-nums">
                                    Your target: {formatRouteFare(personalTarget, routeCurr)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-4 px-3 whitespace-nowrap">
                          <div className="text-xs tabular-nums text-[#F6F1E9]">
                            {formatDisplayDate(route.departDate)}
                          </div>
                          <div className="mt-1 text-[11px] text-[#74685C]">
                            {countdown.isPast ? (
                              <span className="rounded-full bg-[#221B15] px-2 py-0.5 text-[10px] text-[#A89C8E]">
                                Departed
                              </span>
                            ) : (
                              countdown.label
                            )}
                          </div>
                        </td>

                        <td className="py-4 px-3 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-2">
                            <TrendChip pct={metrics.pctVsTypical} />
                            <span className="text-sm font-semibold tabular-nums text-[#F6F1E9]">
                              {formatRouteFare(curPrice, routeCurr)}
                            </span>
                          </div>
                          <div className="mt-1 text-[11px] text-[#74685C]">
                            {best?.airlineName ?? "—"}{" "}
                            {best?.airlineCode ?? ""}
                          </div>
                        </td>

                        <td className="py-4 px-5 min-w-[210px]">
                          {hasRange ? (
                            <div>
                              <div className="relative h-1 w-full rounded-full bg-[#2B221A]">
                                <div className="h-full w-full rounded-full bg-gradient-to-r from-[#34D399]/60 via-[#E6C999]/60 to-[#F07167]/60" />
                                <span
                                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-2.5 w-2.5 rounded-full bg-[#F6F1E9] shadow-[0_0_8px_rgba(230,201,153,0.65)] ring-2 ring-[#15100C]"
                                  style={{ left: `${markerPct}%` }}
                                />
                              </div>
                              <div className="mt-2 flex items-center justify-between text-[10px] tabular-nums text-[#A89C8E]">
                                <span>Low {formatRouteFare(low, routeCurr)}</span>
                                <span>High {formatRouteFare(high, routeCurr)}</span>
                              </div>
                            </div>
                          ) : (
                            <div>
                              <span className="inline-flex items-center rounded-full border border-[#E8D6B3]/[0.12] bg-[#221B15] px-2.5 py-0.5 text-[10px] font-medium text-[#E6C999] tabular-nums">
                                Baseline recorded · {formatRouteFare(low, routeCurr)}
                              </span>
                              <div className="mt-1 text-[10px] text-[#74685C]">
                                Waiting for next price change
                              </div>
                            </div>
                          )}
                        </td>

                        <td className="py-4 px-3 whitespace-nowrap">
                          <VerdictPill label={verdict.label} tone={verdict.tone} />
                        </td>

                        <td className="py-4 pl-3 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2.5">
                            <span className="inline-flex items-center gap-1 text-[11px] text-[#74685C] group-hover:text-[#E6C999] transition-colors">
                              <Bell className="h-3 w-3" />
                              Set alert
                            </span>
                            <ArrowRight className="h-4 w-4 text-[#74685C] group-hover:text-[#E6C999] group-hover:translate-x-0.5 transition-all" />
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden divide-y divide-[#E8D6B3]/[0.07]">
            {filteredTableItems.map((item) => {
              if (item.kind === "ready") {
                const pairKey = `${item.origin}-${item.destination}`;
                const isActivating = activatingPair === pairKey;
                return (
                  <div
                    key={`mob-ready-${regionKey}-${pairKey}`}
                    className="w-full text-left p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-[#F6F1E9]">
                          <span>{item.origin}</span>
                          <ArrowRight className="h-3.5 w-3.5 text-[#E6C999]" />
                          <span>{item.destination}</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#A89C8E] truncate">
                          {getAirportCityName(item.origin)} to{" "}
                          {getAirportCityName(item.destination)} · {item.tag}
                        </div>
                      </div>
                      <span className="rounded-full border border-[#E6C999]/25 bg-[#E6C999]/10 px-2.5 py-0.5 text-[10px] font-medium text-[#E6C999] shrink-0 whitespace-nowrap">
                        Ready to Track
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#74685C]">
                        Starts on next scheduled check
                      </span>
                      <button
                        type="button"
                        disabled={isActivating}
                        onClick={() =>
                          void activateRegionalCorridor(
                            item.origin,
                            item.destination,
                            item.stops
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-full border border-[#E6C999]/35 bg-[#2B221A] px-3 py-1 text-[10px] font-semibold text-[#E6C999] disabled:opacity-60"
                      >
                        {isActivating ? (
                          <Loader2 className="h-2.5 w-2.5 animate-spin" />
                        ) : (
                          <Plus className="h-2.5 w-2.5" />
                        )}
                        <span>Track Live</span>
                      </button>
                    </div>
                  </div>
                );
              }

              const route = item.route;
              const metrics = metricsByRouteId.get(route.routeId);
              if (!metrics) return null;
              const originCity = getAirportCityName(route.origin);
              const destCity = getAirportCityName(route.destination);
              const countdown = formatDepartureCountdown(route.departDate);
              const mobCurr = route.currency || "INR";
              const mobPrice =
                route.currentPriceLocal ??
                metrics.currentBestInterval?.priceLocal ??
                metrics.currentPriceInr;
              const verdict = computePriceVerdict(
                mobPrice,
                route.slot5LowLocal ?? route.slot5LowInr,
                route.slot5HighLocal ?? route.slot5HighInr
              );
              const watched = isWatched(route.slug);
              const personalTarget = getPersonalTarget(route.slug);

              return (
                <div
                  key={route.routeId}
                  onClick={() => router.push(`/route/${route.slug}`)}
                  className="w-full cursor-pointer text-left p-4 hover:bg-[#1E1712] transition-colors space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleWatch(route.slug);
                        }}
                        aria-pressed={watched}
                        aria-label={
                          watched
                            ? `Remove ${route.origin} to ${route.destination} from watchlist`
                            : `Watch ${route.origin} to ${route.destination}`
                        }
                        className={`mt-0.5 flex h-7 w-7 items-center justify-center rounded-full border shrink-0 transition-colors ${
                          watched
                            ? "border-[#E6C999]/45 bg-[#2B221A] text-[#E6C999]"
                            : "border-[#E8D6B3]/[0.12] bg-[#19130E] text-[#74685C]"
                        }`}
                      >
                        <Bookmark
                          className={`h-3.5 w-3.5 ${
                            watched ? "fill-[#E6C999]" : ""
                          }`}
                        />
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-[#F6F1E9]">
                          <span>{route.origin}</span>
                          <ArrowRight className="h-3.5 w-3.5 text-[#E6C999]" />
                          <span>{route.destination}</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#A89C8E] truncate">
                          {originCity} to {destCity} · {countdown.label}
                        </div>
                        {personalTarget !== null && (
                          <div className="mt-1 text-[10px] font-medium text-[#E6C999] tabular-nums">
                            Your target: {formatRouteFare(personalTarget, mobCurr)}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-base font-semibold tabular-nums text-[#F6F1E9]">
                        {formatRouteFare(mobPrice, mobCurr)}
                      </div>
                      <TrendChip pct={metrics.pctVsTypical} />
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#74685C]">
                      {formatDisplayDate(route.departDate)} ·{" "}
                      {formatStopsLabel(route.stopsBucket)}
                    </span>
                    <div className="flex items-center gap-2">
                      <VerdictPill label={verdict.label} tone={verdict.tone} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </RevealOnScroll>

      {/* FLIGHT NUMBER LOOKUP (with Night City Lights Atmospheric Backdrop) */}
      <RevealOnScroll>
        <section
          id="flight-lookup"
          className="scroll-mt-24 relative glass-panel rounded-2xl p-5 sm:p-6 overflow-hidden space-y-4"
        >
          <img
            src="/images/night-city-lights.jpg"
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            fetchPriority="low"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
            className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-25"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg, rgba(13,10,8,0.92) 0%, rgba(13,10,8,0.68) 55%, rgba(13,10,8,0.88) 100%)",
            }}
          />

          <div className="relative z-10 space-y-4">
            <form
              onSubmit={handleLookup}
              className="flex flex-col sm:flex-row sm:items-center gap-3"
            >
              <div className="flex items-center gap-2.5 shrink-0">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E8D6B3]/18 bg-[#221B15]/90 text-[#E6C999]">
                  <Plane className="h-4 w-4" />
                </div>
                <div>
                  <label
                    htmlFor="flight-lookup-input"
                    className="block text-sm font-semibold text-[#F6F1E9]"
                  >
                    Flight Number Lookup
                  </label>
                  <span className="text-[11px] text-[#A89C8E]">
                    Resolve any airline callsign into a tracked route
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 sm:ml-auto w-full sm:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#74685C]" />
                  <input
                    id="flight-lookup-input"
                    type="text"
                    value={flightCode}
                    onChange={(e) => setFlightCode(e.target.value)}
                    placeholder={`e.g. ${regionProfile.sampleFlightCodes.join(", ")}`}
                    className="glass-input h-10 w-full rounded-full pl-9 pr-8 text-xs uppercase tracking-wider placeholder:normal-case placeholder:tracking-normal"
                  />
                  {(flightCode || lookupResult || lookupError) && (
                    <button
                      type="button"
                      onClick={() => {
                        setFlightCode("");
                        setLookupResult(null);
                        setLookupError(null);
                      }}
                      aria-label="Clear flight lookup"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#74685C] hover:text-[#F6F1E9]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className="btn-champagne inline-flex items-center justify-center gap-1.5 h-10 rounded-full px-5 text-xs font-semibold disabled:opacity-60 shrink-0"
                >
                  {lookupLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    "Lookup"
                  )}
                </button>
              </div>
            </form>

            {/* Region-aware quick-try flight pills */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-[#74685C] mr-1">
                Try ({regionProfile.regionLabel}):
              </span>
              {regionProfile.sampleFlightCodes.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    setFlightCode(code);
                    void runLookup(code);
                  }}
                  className="rounded-full border border-[#E8D6B3]/[0.14] bg-[#19130E]/90 hover:border-[#E6C999]/40 px-2.5 py-0.5 text-[11px] font-medium text-[#E6C999] transition-colors"
                >
                  {code}
                </button>
              ))}
            </div>

            {lookupError && (
              <div className="rounded-xl border border-[#F07167]/25 bg-[#F07167]/12 px-4 py-2.5 text-xs text-[#F07167]">
                {lookupError}
              </div>
            )}

            {lookupResult?.origin && lookupResult?.destination && (
              <div className="rounded-xl border border-[#E8D6B3]/16 bg-[#110D0A]/90 backdrop-blur-md px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full border border-[#E8D6B3]/20 bg-[#221B15] px-2.5 py-0.5 text-[11px] font-semibold text-[#E6C999]">
                      {lookupResult.flight?.callsignIata ??
                        lookupResult.flight?.callsign ??
                        lookupResult.query}
                    </span>
                    <span className="font-medium text-[#F6F1E9]">
                      {lookupResult.airline?.name ?? "Airline"}
                    </span>
                    <span className="text-[#74685C]">·</span>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#F6F1E9]">
                      {lookupResult.origin.iata}
                      <ArrowRight className="h-3 w-3 text-[#E6C999]" />
                      {lookupResult.destination.iata}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#A89C8E]">
                    {lookupResult.origin.city ??
                      getAirportCityName(lookupResult.origin.iata)}{" "}
                    to{" "}
                    {lookupResult.destination.city ??
                      getAirportCityName(lookupResult.destination.iata)}
                  </p>
                </div>

                {primaryMatch ? (
                  <button
                    type="button"
                    onClick={() => {
                      const found =
                        routes.find((r) => r.routeId === primaryMatch.routeId) ??
                        routes.find(
                          (r) =>
                            r.origin === primaryMatch.origin &&
                            r.destination === primaryMatch.destination
                        );
                      if (found) router.push(`/route/${found.slug}`);
                    }}
                    className="btn-champagne inline-flex items-center gap-2 h-9 rounded-full px-4 text-xs font-semibold shrink-0"
                  >
                    {primaryMatch.currentPriceInr !== null && (
                      <span className="tabular-nums">
                        {formatFare(primaryMatch.currentPriceInr)}
                      </span>
                    )}
                    <span>View Route →</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      openAddModal({
                        origin: lookupResult.origin!.iata,
                        destination: lookupResult.destination!.iata,
                      })
                    }
                    className="btn-champagne inline-flex items-center gap-1.5 h-9 rounded-full px-4 text-xs font-semibold shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Track Route
                  </button>
                )}
              </div>
            )}
          </div>
        </section>
      </RevealOnScroll>

      {/* Collapsed-by-default Activity & System Status Accordion */}
      <RevealOnScroll>
        <ActivityAccordion
          recentPolls={health?.recentPolls ?? []}
          onRefreshHealth={() => void loadHealth()}
          healthLoading={healthLoading}
        />
      </RevealOnScroll>

      {/* CLOSING CINEMATIC CTA BANNER */}
      <RevealOnScroll>
        <section className="relative rounded-3xl border border-[#E8D6B3]/16 overflow-hidden px-6 sm:px-10 py-14 sm:py-16 text-center">
          <img
            src="/images/wing-horizon.jpg"
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            fetchPriority="low"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
            className="anim-kenburns pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-55"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(13,10,8,0.62) 0%, rgba(13,10,8,0.78) 100%)",
            }}
          />

          <div className="relative z-10 max-w-xl mx-auto space-y-5">
            <h2 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#F6F1E9] leading-tight">
              Never miss a drop on your next flight.
            </h2>
            <p className="text-sm text-[#D8CFC2]">
              Pick any route and date. AviaLedger checks fares automatically and
              emails you the moment a real deal appears.
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => openAddModal()}
                className="btn-champagne inline-flex items-center gap-2 rounded-full px-7 py-3 text-sm font-semibold"
              >
                <Plus className="h-4 w-4 stroke-[2.5]" />
                Track a Route
              </button>
            </div>
          </div>
        </section>
      </RevealOnScroll>
      {/* First-visit interactive spotlight guide (auto-plays once after splash; replayable via footer Quick Guide or /?guide=1) */}
      <FirstVisitGuide />
    </div>
  );
}
