"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  buildSyntheticRoute,
  REFERENCE_NOW_ISO,
  SEEDED_INTERVALS,
  SEEDED_POLL_RUNS,
  SEEDED_ROUTES,
} from "@/lib/data/flights";
import { computeRouteMetrics } from "@/lib/math/mad";
import type {
  AddRouteInput,
  AnomalyEvent,
  PollRun,
  PriceInterval,
  RouteDerivedMetrics,
  TrackedRoute,
} from "@/lib/types";

export type DataSourceMode = "live" | "mock";

const SUMMARY_TTL_MS = 60_000;

interface RoutesApiGetResponse {
  source?: DataSourceMode;
  view?: string;
  routes?: TrackedRoute[];
  intervals?: PriceInterval[];
  pollRuns?: PollRun[];
}

interface RoutesApiPostResponse {
  source?: DataSourceMode;
  route?: TrackedRoute;
  intervals?: PriceInterval[];
  pollRun?: PollRun | null;
  error?: string;
}

interface AddModalPrefill {
  origin?: string;
  destination?: string;
  departDate?: string;
}

interface RoutesContextValue {
  routes: TrackedRoute[];
  intervalsByRouteId: Map<string, PriceInterval[]>;
  metricsByRouteId: Map<string, RouteDerivedMetrics>;
  allAnomalies: AnomalyEvent[];
  pollRuns: PollRun[];
  dataSource: DataSourceMode;
  isHydrating: boolean;
  isLoadingFull: boolean;
  hasFullIntervals: boolean;
  loadedDetailSlugs: Set<string>;
  refreshSummary: (force?: boolean) => Promise<void>;
  loadFullData: (force?: boolean) => Promise<void>;
  loadRouteDetail: (slug: string, force?: boolean, posCountry?: string) => Promise<void>;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  isAddModalOpen: boolean;
  addModalPrefill: AddModalPrefill | null;
  openAddModal: (prefill?: AddModalPrefill) => void;
  closeAddModal: () => void;
  addRoute: (input: AddRouteInput) => Promise<TrackedRoute>;
  toggleWatching: (routeId: string) => void;
  getRouteBySlug: (slug: string) => TrackedRoute | undefined;
  referenceNowIso: string;
}

const RoutesContext = createContext<RoutesContextValue | null>(null);

function buildSummaryMetrics(route: TrackedRoute): RouteDerivedMetrics {
  const currentPriceInr =
    typeof route.currentPriceInr === "number"
      ? route.currentPriceInr
      : route.slot5TypicalInr;
  const pctVsTypical =
    typeof route.pctVsTypical === "number"
      ? route.pctVsTypical
      : route.slot5TypicalInr > 0
        ? Math.round(
            ((currentPriceInr - route.slot5TypicalInr) /
              route.slot5TypicalInr) *
              1000
          ) / 10
        : 0;

  const syntheticBest: PriceInterval | null =
    route.currentBestAirlineCode || route.currentBestAirlineName
      ? {
          intervalId: `${route.routeId}-summary`,
          routeId: route.routeId,
          itineraryRank: 1,
          airlineCode: route.currentBestAirlineCode ?? "6E",
          airlineName:
            route.currentBestAirlineName ??
            route.currentBestAirlineCode ??
            "—",
          flightNumbers: route.currentBestFlightNumbers ?? "",
          stops: route.currentBestStops ?? 0,
          durationMin: 0,
          priceInr: currentPriceInr,
          sourceLayer: "GOOGLE_FLIGHTS_WEB",
          isVerified: true,
          validFrom: route.lastCheckedAt ?? route.createdAt,
          validTo: null,
          daysToDepart: 0,
        }
      : null;

  const lowPrice = route.historicalLowInr ?? currentPriceInr;
  const maxSavingsInr = Math.max(0, route.slot5TypicalInr - lowPrice);
  const maxSavingsPct =
    route.slot5TypicalInr > 0
      ? Math.round((maxSavingsInr / route.slot5TypicalInr) * 1000) / 10
      : 0;

  return {
    routeId: route.routeId,
    currentBestInterval: syntheticBest,
    currentPriceInr,
    pctVsTypical,
    lowestWindow:
      route.historicalLowInr !== null && route.historicalLowInr !== undefined
        ? {
            priceInr: route.historicalLowInr,
            startedAt: route.historicalLowAt ?? route.createdAt,
            endedAt: null,
            durationOpenMin: 0,
            airlineCode: route.currentBestAirlineCode ?? "6E",
            flightNumbers: route.currentBestFlightNumbers ?? "",
          }
        : null,
    maxSavingsInr,
    maxSavingsPct,
    activeSignal: "NORMAL",
    latestZScore: 0,
    latestRollingMedianInr: route.slot5TypicalInr,
    sparkline: route.sparklinePoints ?? [],
    anomalies: [],
    intervalCount: route.intervalCount ?? 0,
  };
}

export function RoutesProvider({ children }: { children: React.ReactNode }) {
  const [routes, setRoutes] = useState<TrackedRoute[]>(SEEDED_ROUTES);
  const [intervals, setIntervals] = useState<PriceInterval[]>(SEEDED_INTERVALS);
  const [pollRuns, setPollRuns] = useState<PollRun[]>(SEEDED_POLL_RUNS);
  const [dataSource, setDataSource] = useState<DataSourceMode>("mock");
  const [isHydrating, setIsHydrating] = useState<boolean>(true);
  const [isLoadingFull, setIsLoadingFull] = useState<boolean>(false);
  const [hasFullIntervals, setHasFullIntervals] = useState<boolean>(false);
  const [loadedDetailSlugs, setLoadedDetailSlugs] = useState<Set<string>>(
    () => new Set()
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addModalPrefill, setAddModalPrefill] = useState<AddModalPrefill | null>(
    null
  );

  const lastSummaryFetchRef = useRef<number>(0);
  const summaryInFlightRef = useRef<Promise<void> | null>(null);
  const fullInFlightRef = useRef<Promise<void> | null>(null);
  const detailInFlightRef = useRef<Map<string, Promise<void>>>(new Map());
  const loadedDetailSlugsRef = useRef<Set<string>>(new Set());

  const openAddModal = useCallback((prefill?: AddModalPrefill) => {
    setAddModalPrefill(prefill ?? null);
    setIsAddModalOpen(true);
  }, []);
  const closeAddModal = useCallback(() => {
    setIsAddModalOpen(false);
    setAddModalPrefill(null);
  }, []);

  const refreshSummary = useCallback(async (force = false) => {
    const now = Date.now();
    if (
      !force &&
      lastSummaryFetchRef.current > 0 &&
      now - lastSummaryFetchRef.current < SUMMARY_TTL_MS
    ) {
      return;
    }
    if (summaryInFlightRef.current) {
      return summaryInFlightRef.current;
    }

    const promise = (async () => {
      try {
        const res = await fetch(
          force ? "/api/routes?view=summary&fresh=1" : "/api/routes?view=summary",
          {
            cache: force ? "no-store" : "default",
          }
        );
        if (!res.ok) return;
        const data = (await res.json()) as RoutesApiGetResponse;

        if (Array.isArray(data.routes) && data.routes.length > 0) {
          setRoutes((prev) => {
            // Preserve dailyHistory if already hydrated for a route via detail/full fetch
            const prevById = new Map(prev.map((r) => [r.routeId, r]));
            return data.routes!.map((incoming) => {
              const existing = prevById.get(incoming.routeId);
              if (
                existing &&
                existing.dailyHistory.length > 0 &&
                incoming.dailyHistory.length === 0
              ) {
                return { ...incoming, dailyHistory: existing.dailyHistory };
              }
              return incoming;
            });
          });
        }
        if (data.source === "live" || data.source === "mock") {
          setDataSource(data.source);
        }
        lastSummaryFetchRef.current = Date.now();
      } catch {
        // Keep current fallback state on transient network errors
      } finally {
        setIsHydrating(false);
        summaryInFlightRef.current = null;
      }
    })();

    summaryInFlightRef.current = promise;
    return promise;
  }, []);

  const loadFullData = useCallback(
    async (force = false) => {
      if (!force && hasFullIntervals) return;
      if (fullInFlightRef.current) return fullInFlightRef.current;

      setIsLoadingFull(true);
      const promise = (async () => {
        try {
          const res = await fetch("/api/routes", { cache: "no-store" });
          if (!res.ok) return;
          const data = (await res.json()) as RoutesApiGetResponse;
          if (Array.isArray(data.routes) && data.routes.length > 0) {
            setRoutes(data.routes);
          }
          if (Array.isArray(data.intervals)) {
            setIntervals(data.intervals);
            setHasFullIntervals(true);
          }
          if (Array.isArray(data.pollRuns)) {
            setPollRuns(data.pollRuns);
          }
          if (data.source === "live" || data.source === "mock") {
            setDataSource(data.source);
          }
          lastSummaryFetchRef.current = Date.now();
        } catch {
          // Keep current state on transient network error
        } finally {
          setIsLoadingFull(false);
          fullInFlightRef.current = null;
        }
      })();

      fullInFlightRef.current = promise;
      return promise;
    },
    [hasFullIntervals]
  );

  const loadRouteDetail = useCallback(
    async (slug: string, force = false, posCountry?: string) => {
      const normalized = slug.trim().toLowerCase();
      if (!normalized) return;
      const cacheKey = posCountry ? `${normalized}:${posCountry.toUpperCase()}` : normalized;
      if (
        !force &&
        (hasFullIntervals || loadedDetailSlugsRef.current.has(cacheKey))
      ) {
        return;
      }
      const inflight = detailInFlightRef.current.get(cacheKey);
      if (inflight) return inflight;

      const query = posCountry
        ? `slug=${encodeURIComponent(normalized)}&pos=${encodeURIComponent(posCountry.toUpperCase())}`
        : `slug=${encodeURIComponent(normalized)}`;
      const freshQuery = force ? `${query}&fresh=1` : query;
      const promise = (async () => {
        try {
          const res = await fetch(
            `/api/routes?${freshQuery}`,
            { cache: force ? "no-store" : "default" }
          );
          if (!res.ok) return;
          const data = (await res.json()) as RoutesApiGetResponse;
          if (Array.isArray(data.routes) && data.routes.length > 0) {
            const incomingRoute = data.routes[0];
            setRoutes((prev) => {
              const exists = prev.some(
                (r) => r.routeId === incomingRoute.routeId
              );
              if (!exists) return [incomingRoute, ...prev];
              return prev.map((r) =>
                r.routeId === incomingRoute.routeId
                  ? {
                      ...r,
                      ...incomingRoute,
                      sparklinePoints:
                        incomingRoute.sparklinePoints ?? r.sparklinePoints,
                      sparklineDaysToDepart:
                        incomingRoute.sparklineDaysToDepart ??
                        r.sparklineDaysToDepart,
                      latestFlights:
                        incomingRoute.latestFlights ?? r.latestFlights,
                      latestFlightsUpdatedAt:
                        incomingRoute.latestFlightsUpdatedAt ??
                        r.latestFlightsUpdatedAt,
                    }
                  : r
              );
            });

            if (Array.isArray(data.intervals)) {
              setIntervals((prev) => {
                const kept = prev.filter(
                  (iv) => iv.routeId !== incomingRoute.routeId
                );
                return [...kept, ...data.intervals!];
              });
            }
            loadedDetailSlugsRef.current.add(cacheKey);
            loadedDetailSlugsRef.current.add(normalized);
            setLoadedDetailSlugs(new Set(loadedDetailSlugsRef.current));
          }
          if (data.source === "live" || data.source === "mock") {
            setDataSource(data.source);
          }
        } catch {
          // Keep current state on transient error
        } finally {
          detailInFlightRef.current.delete(cacheKey);
        }
      })();

      detailInFlightRef.current.set(cacheKey, promise);
      return promise;
    },
    [hasFullIntervals]
  );

  // Single shared summary fetch once per session
  useEffect(() => {
    void refreshSummary(false);
  }, [refreshSummary]);

  const addRoute = useCallback(
    async (input: AddRouteInput): Promise<TrackedRoute> => {
      try {
        const res = await fetch("/api/routes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });

        if (res.ok) {
          const data = (await res.json()) as RoutesApiPostResponse;
          if (data.route) {
            const persistedRoute = data.route;
            setRoutes((prev) => {
              const filtered = prev.filter(
                (r) => r.routeId !== persistedRoute.routeId
              );
              return [persistedRoute, ...filtered];
            });

            if (Array.isArray(data.intervals) && data.intervals.length > 0) {
              const incoming = data.intervals;
              setIntervals((prev) => {
                const incomingIds = new Set(incoming.map((iv) => iv.intervalId));
                const kept = prev.filter((iv) => !incomingIds.has(iv.intervalId));
                return [...kept, ...incoming];
              });
            }

            if (data.pollRun) {
              const createdRun = data.pollRun;
              setPollRuns((prev) => {
                const filtered = prev.filter(
                  (p) => p.pollRunId !== createdRun.pollRunId
                );
                return [createdRun, ...filtered];
              });
            }

            if (data.source === "live" || data.source === "mock") {
              setDataSource(data.source);
            }

            // Force uncached summary refresh so newly added route is immediately synced
            void refreshSummary(true);
            return persistedRoute;
          }
        }
      } catch {
        // Fall through to local synthetic fallback when offline
      }

      const origin = input.origin.trim().toUpperCase();
      const destination = input.destination.trim().toUpperCase();
      const existing = routes.find(
        (r) =>
          r.origin === origin &&
          r.destination === destination &&
          r.departDate === input.departDate &&
          r.stopsBucket === input.stopsBucket
      );
      if (existing) {
        return existing;
      }

      const generated = buildSyntheticRoute(input);
      setRoutes((prev) => [generated.route, ...prev]);
      setIntervals((prev) => [...prev, ...generated.intervals]);
      setPollRuns((prev) => [generated.pollRun, ...prev]);
      return generated.route;
    },
    [routes, refreshSummary]
  );

  const toggleWatching = useCallback((routeId: string) => {
    setRoutes((prev) =>
      prev.map((route) =>
        route.routeId === routeId
          ? { ...route, isWatching: !route.isWatching }
          : route
      )
    );
  }, []);

  const intervalsByRouteId = useMemo(() => {
    const map = new Map<string, PriceInterval[]>();
    for (const iv of intervals) {
      const list = map.get(iv.routeId);
      if (list) {
        list.push(iv);
      } else {
        map.set(iv.routeId, [iv]);
      }
    }
    for (const [key, list] of map.entries()) {
      list.sort(
        (a, b) =>
          new Date(a.validFrom).getTime() - new Date(b.validFrom).getTime()
      );
      map.set(key, list);
    }
    return map;
  }, [intervals]);

  const metricsByRouteId = useMemo(() => {
    const map = new Map<string, RouteDerivedMetrics>();
    for (const route of routes) {
      const routeIntervals = intervalsByRouteId.get(route.routeId) ?? [];
      const hasDetail =
        hasFullIntervals ||
        loadedDetailSlugs.has(route.slug.toLowerCase());
      if (
        !hasDetail &&
        dataSource === "live" &&
        typeof route.currentPriceInr === "number"
      ) {
        map.set(route.routeId, buildSummaryMetrics(route));
      } else {
        map.set(
          route.routeId,
          computeRouteMetrics(route, routeIntervals, REFERENCE_NOW_ISO)
        );
      }
    }
    return map;
  }, [routes, intervalsByRouteId, hasFullIntervals, loadedDetailSlugs, dataSource]);

  const allAnomalies = useMemo(() => {
    const combined: AnomalyEvent[] = [];
    for (const metrics of metricsByRouteId.values()) {
      combined.push(...metrics.anomalies);
    }
    combined.sort(
      (a, b) =>
        new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
    );
    return combined;
  }, [metricsByRouteId]);

  const getRouteBySlug = useCallback(
    (slug: string) => routes.find((r) => r.slug === slug),
    [routes]
  );

  const value = useMemo<RoutesContextValue>(
    () => ({
      routes,
      intervalsByRouteId,
      metricsByRouteId,
      allAnomalies,
      pollRuns,
      dataSource,
      isHydrating,
      isLoadingFull,
      hasFullIntervals,
      loadedDetailSlugs,
      refreshSummary,
      loadFullData,
      loadRouteDetail,
      searchQuery,
      setSearchQuery,
      isAddModalOpen,
      addModalPrefill,
      openAddModal,
      closeAddModal,
      addRoute,
      toggleWatching,
      getRouteBySlug,
      referenceNowIso: REFERENCE_NOW_ISO,
    }),
    [
      routes,
      intervalsByRouteId,
      metricsByRouteId,
      allAnomalies,
      pollRuns,
      dataSource,
      isHydrating,
      isLoadingFull,
      hasFullIntervals,
      loadedDetailSlugs,
      refreshSummary,
      loadFullData,
      loadRouteDetail,
      searchQuery,
      isAddModalOpen,
      addModalPrefill,
      openAddModal,
      closeAddModal,
      addRoute,
      toggleWatching,
      getRouteBySlug,
    ]
  );

  return (
    <RoutesContext.Provider value={value}>{children}</RoutesContext.Provider>
  );
}

export function useRoutes(): RoutesContextValue {
  const ctx = useContext(RoutesContext);
  if (!ctx) {
    throw new Error("useRoutes must be used within a RoutesProvider");
  }
  return ctx;
}
