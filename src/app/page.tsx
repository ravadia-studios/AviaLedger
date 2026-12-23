"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bell,
  Plus,
} from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";
import { FlightLookupBar } from "@/components/routes/FlightLookupBar";
import { ActivityAccordion } from "@/components/routes/ActivityAccordion";
import {
  computePriceVerdict,
  formatCompactInr,
  formatDepartureCountdown,
  formatDisplayDate,
  formatRelativeTime,
  formatStopsLabel,
} from "@/lib/format";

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
    trackedRoutes: number;
    priceIntervals: number;
    pollRuns: number;
    alertsSent?: number;
    activeSubscriptions?: number;
  };
  recentPolls?: HealthRecentPoll[];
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
      ? "border-emerald-500/30 bg-emerald-500/12 text-emerald-300"
      : tone === "rose"
        ? "border-rose-500/30 bg-rose-500/12 text-rose-300"
        : "border-white/[0.1] bg-white/[0.04] text-[#8A94A6]";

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
      <span className="inline-flex items-center gap-0.5 text-[11px] font-medium tabular-nums text-emerald-400">
        <ArrowDown className="h-3 w-3" />
        {rounded}%
      </span>
    );
  }
  if (pct >= 3) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[11px] font-medium tabular-nums text-rose-400">
        <ArrowUp className="h-3 w-3" />
        {rounded}%
      </span>
    );
  }
  return (
    <span className="text-[11px] font-medium text-[#8A94A6]">Steady</span>
  );
}

export default function OverviewPage() {
  const router = useRouter();
  const { routes, metricsByRouteId, searchQuery, openAddModal } = useRoutes();

  const [health, setHealth] = useState<HealthSummaryResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);

  const loadHealth = useCallback(async () => {
    setHealthLoading(true);
    try {
      const res = await fetch("/api/health?detail=1", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as HealthSummaryResponse;
      if (json.ok) setHealth(json);
    } catch {
      // keep last snapshot
    } finally {
      setHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  const filteredRoutes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return routes;
    return routes.filter((route) => {
      const metrics = metricsByRouteId.get(route.routeId);
      const carrier =
        metrics?.currentBestInterval?.airlineName.toLowerCase() ?? "";
      const carrierCode =
        metrics?.currentBestInterval?.airlineCode.toLowerCase() ?? "";
      const flightNo =
        metrics?.currentBestInterval?.flightNumbers.toLowerCase() ?? "";
      const haystack = [
        route.origin,
        route.destination,
        route.originCity,
        route.destinationCity,
        `${route.origin}-${route.destination}`,
        `${route.origin} ${route.destination}`,
        carrier,
        carrierCode,
        flightNo,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [routes, metricsByRouteId, searchQuery]);

  const kpis = useMemo(() => {
    let upcoming = 0;
    let departed = 0;
    let lowestFare = Number.POSITIVE_INFINITY;
    let lowestPair = "—";
    let routeSubsSum = 0;

    for (const route of routes) {
      const countdown = formatDepartureCountdown(route.departDate);
      if (countdown.isPast) departed += 1;
      else upcoming += 1;

      routeSubsSum += route.alertSubscriberCount ?? 0;

      const m = metricsByRouteId.get(route.routeId);
      if (m && m.currentPriceInr > 0 && m.currentPriceInr < lowestFare) {
        lowestFare = m.currentPriceInr;
        lowestPair = `${route.origin} → ${route.destination}`;
      }
    }

    const recentPolls = health?.recentPolls ?? [];
    const latestThree = recentPolls.slice(0, 3);
    const okCount = latestThree.filter(
      (p) => p.status.toLowerCase() === "ok"
    ).length;
    const isHealthy =
      latestThree.length === 0 ? true : okCount === latestThree.length;

    return {
      totalRoutes: routes.length,
      upcoming,
      departed,
      lowestFare: Number.isFinite(lowestFare) ? lowestFare : null,
      lowestPair,
      activeSubscribers:
        health?.counts?.activeSubscriptions ?? routeSubsSum,
      isHealthy,
      lastPolledAt: recentPolls[0]?.polledAt ?? null,
    };
  }, [routes, metricsByRouteId, health]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F5F7FA]">
            Tracked Flights
          </h1>
          <p className="mt-1 text-sm text-[#8A94A6]">
            Automatic fare monitoring and email price-drop alerts in INR.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => void loadHealth()}
            className="inline-flex items-center gap-2 h-9 rounded-lg border border-white/[0.08] bg-[#0D1118] px-3 text-xs text-[#8A94A6] hover:text-[#F5F7FA] hover:border-white/[0.14] transition-colors"
            title="Refresh live tracking status"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                kpis.isHealthy ? "bg-[#10B981]" : "bg-amber-400"
              }`}
            />
            <span>
              Last checked{" "}
              {kpis.lastPolledAt ? formatRelativeTime(kpis.lastPolledAt) : "—"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => openAddModal()}
            className="inline-flex items-center justify-center gap-2 h-9 rounded-lg bg-[#00B8EE] px-4 text-xs font-semibold text-[#05070A] hover:bg-[#00CFEB] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            Track Route
          </button>
        </div>
      </div>

      {/* 4 Clean KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel rounded-xl p-4 sm:p-5 space-y-2">
          <div className="text-xs font-medium text-[#8A94A6]">
            Tracked Routes
          </div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-[#F5F7FA]">
            {kpis.totalRoutes}
          </div>
          <div className="text-xs text-[#8A94A6]">
            {kpis.departed > 0
              ? `${kpis.upcoming} upcoming · ${kpis.departed} departed`
              : `${kpis.upcoming} upcoming`}
          </div>
        </div>

        <div className="glass-panel rounded-xl p-4 sm:p-5 space-y-2">
          <div className="text-xs font-medium text-[#8A94A6]">
            Lowest Current Fare
          </div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-emerald-400">
            {kpis.lowestFare !== null ? formatCompactInr(kpis.lowestFare) : "—"}
          </div>
          <div className="text-xs font-mono text-[#8A94A6]">
            {kpis.lowestPair}
          </div>
        </div>

        <div className="glass-panel rounded-xl p-4 sm:p-5 space-y-2">
          <div className="text-xs font-medium text-[#8A94A6]">
            Active Alert Subscribers
          </div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-[#F5F7FA]">
            {kpis.activeSubscribers}
          </div>
          <div className="text-xs text-[#8A94A6]">
            {kpis.activeSubscribers === 1
              ? "1 verified email alert"
              : `${kpis.activeSubscribers} verified email alerts`}
          </div>
        </div>

        <div className="glass-panel rounded-xl p-4 sm:p-5 space-y-2">
          <div className="text-xs font-medium text-[#8A94A6]">
            Tracking Status
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                kpis.isHealthy ? "bg-[#10B981]" : "bg-amber-400"
              }`}
            />
            <span
              className={`text-xl font-semibold tracking-tight ${
                kpis.isHealthy ? "text-emerald-400" : "text-amber-300"
              }`}
            >
              {kpis.isHealthy ? "Healthy" : "Checking"}
            </span>
          </div>
          <div className="text-xs text-[#8A94A6]">
            {kpis.isHealthy ? "All routes synced" : "Updating route fares"}
          </div>
        </div>
      </section>

      {/* Primary Focal Point — Clean OPZDesk-Style Routes Table */}
      <section className="glass-panel rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <h2 className="text-sm font-semibold text-[#F5F7FA]">
            Your Flight Routes
          </h2>
          <span className="text-xs tabular-nums text-[#8A94A6]">
            {filteredRoutes.length}{" "}
            {filteredRoutes.length === 1 ? "route" : "routes"}
          </span>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-white/[0.07] bg-white/[0.015] text-[11px] font-medium text-[#8A94A6]">
                <th className="py-3 pl-5 pr-3">Route</th>
                <th className="py-3 px-3">Departure</th>
                <th className="py-3 px-3 text-right">Current Fare</th>
                <th className="py-3 px-5">Price Range</th>
                <th className="py-3 px-3">Verdict</th>
                <th className="py-3 pl-3 pr-5 text-right">Alerts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs">
              {filteredRoutes.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-14 px-5 text-center text-[#8A94A6]"
                  >
                    No routes match your search.
                  </td>
                </tr>
              ) : (
                filteredRoutes.map((route) => {
                  const metrics = metricsByRouteId.get(route.routeId);
                  if (!metrics) return null;
                  const best = metrics.currentBestInterval;
                  const countdown = formatDepartureCountdown(route.departDate);
                  const low =
                    route.historicalLowInr ??
                    metrics.lowestWindow?.priceInr ??
                    route.slot5LowInr;
                  const high =
                    route.historicalHighInr ??
                    Math.max(route.slot5HighInr, metrics.currentPriceInr);
                  const rangeSpan = Math.max(1, high - low);
                  const markerPct = Math.max(
                    0,
                    Math.min(100, ((metrics.currentPriceInr - low) / rangeSpan) * 100)
                  );
                  const verdict = computePriceVerdict(
                    metrics.currentPriceInr,
                    route.slot5LowInr,
                    route.slot5HighInr
                  );
                  const subs = route.alertSubscriberCount ?? 0;

                  return (
                    <tr
                      key={route.routeId}
                      onClick={() => router.push(`/route/${route.slug}`)}
                      className="group cursor-pointer hover:bg-white/[0.025] transition-colors"
                    >
                      {/* Route */}
                      <td className="py-4 pl-5 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-semibold text-[#F5F7FA]">
                            {route.origin}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 text-[#8A94A6]" />
                          <span className="font-mono text-sm font-semibold text-[#F5F7FA]">
                            {route.destination}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-[11px] text-[#8A94A6]">
                          <span>
                            {route.originCity} to {route.destinationCity}
                          </span>
                          <span className="rounded bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-[#8A94A6]">
                            {formatStopsLabel(route.stopsBucket)}
                          </span>
                        </div>
                      </td>

                      {/* Departure */}
                      <td className="py-4 px-3 whitespace-nowrap">
                        <div className="font-mono text-xs tabular-nums text-[#F5F7FA]">
                          {formatDisplayDate(route.departDate)}
                        </div>
                        <div className="mt-1 text-[11px] text-[#8A94A6]">
                          {countdown.isPast ? (
                            <span className="rounded bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-[#8A94A6]">
                              Departed
                            </span>
                          ) : (
                            countdown.label
                          )}
                        </div>
                      </td>

                      {/* Current Fare */}
                      <td className="py-4 px-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <TrendChip pct={metrics.pctVsTypical} />
                          <span className="font-mono text-sm font-semibold tabular-nums text-[#F5F7FA]">
                            {formatCompactInr(metrics.currentPriceInr)}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-[#8A94A6]">
                          {best?.airlineName ?? "—"}{" "}
                          {best?.airlineCode ? best.airlineCode : ""}
                        </div>
                      </td>

                      {/* Visual Price Range */}
                      <td className="py-4 px-5 min-w-[190px]">
                        <div className="relative h-1.5 w-full rounded-full bg-white/[0.08]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-400/70 via-[#00B8EE]/60 to-rose-400/70"
                            style={{ width: "100%" }}
                          />
                          <span
                            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3 w-3 rounded-full bg-[#F5F7FA] ring-2 ring-[#0D1118]"
                            style={{ left: `${markerPct}%` }}
                          />
                        </div>
                        <div className="mt-2 flex items-center justify-between text-[10px] font-mono tabular-nums text-[#8A94A6]">
                          <span>Low {formatCompactInr(low)}</span>
                          <span>High {formatCompactInr(high)}</span>
                        </div>
                      </td>

                      {/* Verdict */}
                      <td className="py-4 px-3 whitespace-nowrap">
                        <VerdictPill label={verdict.label} tone={verdict.tone} />
                      </td>

                      {/* Alerts / Action */}
                      <td className="py-4 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          {subs > 0 && (
                            <span
                              className="inline-flex items-center gap-1 text-[11px] tabular-nums text-[#8A94A6]"
                              title={`${subs} alert subscriber${subs === 1 ? "" : "s"}`}
                            >
                              <Bell className="h-3.5 w-3.5 text-[#00B8EE]" />
                              {subs}
                            </span>
                          )}
                          <span className="text-xs font-medium text-[#00B8EE] group-hover:text-[#00CFEB] transition-colors">
                            View →
                          </span>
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
        <div className="md:hidden divide-y divide-white/[0.07]">
          {filteredRoutes.length === 0 ? (
            <p className="py-10 px-5 text-center text-xs text-[#8A94A6]">
              No routes match your search.
            </p>
          ) : (
            filteredRoutes.map((route) => {
              const metrics = metricsByRouteId.get(route.routeId);
              if (!metrics) return null;
              const best = metrics.currentBestInterval;
              const countdown = formatDepartureCountdown(route.departDate);
              const low =
                route.historicalLowInr ??
                metrics.lowestWindow?.priceInr ??
                route.slot5LowInr;
              const high =
                route.historicalHighInr ??
                Math.max(route.slot5HighInr, metrics.currentPriceInr);
              const verdict = computePriceVerdict(
                metrics.currentPriceInr,
                route.slot5LowInr,
                route.slot5HighInr
              );
              const subs = route.alertSubscriberCount ?? 0;

              return (
                <button
                  key={route.routeId}
                  type="button"
                  onClick={() => router.push(`/route/${route.slug}`)}
                  className="w-full text-left p-4 hover:bg-white/[0.025] transition-colors space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-1.5 font-mono text-sm font-semibold text-[#F5F7FA]">
                        <span>{route.origin}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#8A94A6]" />
                        <span>{route.destination}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#8A94A6]">
                        {formatDisplayDate(route.departDate)} · {countdown.label}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-base font-semibold tabular-nums text-[#F5F7FA]">
                        {formatCompactInr(metrics.currentPriceInr)}
                      </div>
                      <div className="flex items-center justify-end gap-1.5 text-[11px] text-[#8A94A6]">
                        <span>{best?.airlineCode ?? ""}</span>
                        <TrendChip pct={metrics.pctVsTypical} />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono tabular-nums text-[#8A94A6]">
                      Low {formatCompactInr(low)} · High {formatCompactInr(high)}
                    </span>
                    <div className="flex items-center gap-2">
                      {subs > 0 && (
                        <span className="inline-flex items-center gap-1 text-[#8A94A6]">
                          <Bell className="h-3 w-3 text-[#00B8EE]" />
                          {subs}
                        </span>
                      )}
                      <VerdictPill label={verdict.label} tone={verdict.tone} />
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Compact Flight Number Lookup Bar */}
      <FlightLookupBar />

      {/* Collapsed-by-default Activity & System Status Accordion */}
      <ActivityAccordion
        recentPolls={health?.recentPolls ?? []}
        onRefreshHealth={() => void loadHealth()}
        healthLoading={healthLoading}
      />

      <footer className="text-[11px] text-[#8A94A6] text-center sm:text-left">
        Fares shown in INR as listed on Google Flights. Taxes included; optional baggage and payment fees may vary.
      </footer>
    </div>
  );
}
