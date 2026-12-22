"use client";

import React, {
  createContext,
  useCallback,
  useContext,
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

interface RoutesContextValue {
  routes: TrackedRoute[];
  intervalsByRouteId: Map<string, PriceInterval[]>;
  metricsByRouteId: Map<string, RouteDerivedMetrics>;
  allAnomalies: AnomalyEvent[];
  pollRuns: PollRun[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  isAddModalOpen: boolean;
  openAddModal: () => void;
  closeAddModal: () => void;
  addRoute: (input: AddRouteInput) => TrackedRoute;
  toggleWatching: (routeId: string) => void;
  getRouteBySlug: (slug: string) => TrackedRoute | undefined;
  referenceNowIso: string;
}

const RoutesContext = createContext<RoutesContextValue | null>(null);

export function RoutesProvider({ children }: { children: React.ReactNode }) {
  const [routes, setRoutes] = useState<TrackedRoute[]>(SEEDED_ROUTES);
  const [intervals, setIntervals] = useState<PriceInterval[]>(SEEDED_INTERVALS);
  const [pollRuns, setPollRuns] = useState<PollRun[]>(SEEDED_POLL_RUNS);
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const openAddModal = useCallback(() => setIsAddModalOpen(true), []);
  const closeAddModal = useCallback(() => setIsAddModalOpen(false), []);

  const addRoute = useCallback(
    (input: AddRouteInput): TrackedRoute => {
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
      searchQuery,
      setSearchQuery,
      isAddModalOpen,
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
      searchQuery,
      isAddModalOpen,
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
