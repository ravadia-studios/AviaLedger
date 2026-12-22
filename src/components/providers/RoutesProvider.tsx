"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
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

export type DataSourceMode = "neon" | "mock";

interface RoutesApiGetResponse {
  source?: DataSourceMode;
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
}

interface RoutesContextValue {
  routes: TrackedRoute[];
  intervalsByRouteId: Map<string, PriceInterval[]>;
  metricsByRouteId: Map<string, RouteDerivedMetrics>;
  allAnomalies: AnomalyEvent[];
  pollRuns: PollRun[];
  dataSource: DataSourceMode;
  isHydrating: boolean;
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

export function RoutesProvider({ children }: { children: React.ReactNode }) {
  const [routes, setRoutes] = useState<TrackedRoute[]>(SEEDED_ROUTES);
  const [intervals, setIntervals] = useState<PriceInterval[]>(SEEDED_INTERVALS);
  const [pollRuns, setPollRuns] = useState<PollRun[]>(SEEDED_POLL_RUNS);
  const [dataSource, setDataSource] = useState<DataSourceMode>("mock");
  const [isHydrating, setIsHydrating] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addModalPrefill, setAddModalPrefill] = useState<AddModalPrefill | null>(
    null
  );

  const openAddModal = useCallback((prefill?: AddModalPrefill) => {
    setAddModalPrefill(prefill ?? null);
    setIsAddModalOpen(true);
  }, []);
  const closeAddModal = useCallback(() => {
    setIsAddModalOpen(false);
    setAddModalPrefill(null);
  }, []);

  useEffect(() => {
    let active = true;

    async function hydrateFromApi() {
      try {
        const res = await fetch("/api/routes", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as RoutesApiGetResponse;
        if (!active) return;

        if (Array.isArray(data.routes) && data.routes.length > 0) {
          setRoutes(data.routes);
        }
        if (Array.isArray(data.intervals)) {
          setIntervals(data.intervals);
        }
        if (Array.isArray(data.pollRuns)) {
          setPollRuns(data.pollRuns);
        }
        if (data.source === "neon" || data.source === "mock") {
          setDataSource(data.source);
        }
      } catch {
        // Keep seeded fallback state on transient network errors
      } finally {
        if (active) {
          setIsHydrating(false);
        }
      }
    }

    void hydrateFromApi();

    return () => {
      active = false;
    };
  }, []);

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

            if (data.source === "neon" || data.source === "mock") {
              setDataSource(data.source);
            }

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
    [routes]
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
      map.set(
        route.routeId,
        computeRouteMetrics(route, routeIntervals, REFERENCE_NOW_ISO)
      );
    }
    return map;
  }, [routes, intervalsByRouteId]);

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
