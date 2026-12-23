"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  ChevronRight,
  Plus,
  Route,
  SlidersHorizontal,
  TrendingDown,
  Zap,
} from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";
import { FlightLookupBar } from "@/components/routes/FlightLookupBar";
import { PollerStatusStrip } from "@/components/routes/PollerStatusStrip";
import { RecentAlertsPanel } from "@/components/routes/RecentAlertsPanel";
import {
  DeviationPill,
  KpiCard,
  SignalBadge,
  Sparkline,
  StopsBadge,
} from "@/components/ui/Badges";
import {
  formatCompactInr,
  formatDisplayDate,
  formatDuration,
  formatIstDateTime,
  formatIstDateTime12h,
  formatSignedPct,
  formatSourceLayerBadge,
} from "@/lib/format";
import type { StopsBucket } from "@/lib/types";

export default function OverviewPage() {
  const router = useRouter();
  const {
    routes,
    metricsByRouteId,
    allAnomalies,
    pollRuns,
    searchQuery,
    setSearchQuery,
    openAddModal,
    referenceNowIso,
  } = useRoutes();

  const [originFilter, setOriginFilter] = useState("");
  const [destFilter, setDestFilter] = useState("");
  const [stopsFilter, setStopsFilter] = useState<"ALL" | StopsBucket>("ALL");

  const filteredRoutes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const o = originFilter.trim().toUpperCase();
    const d = destFilter.trim().toUpperCase();

    return routes.filter((route) => {
      if (o && !route.origin.includes(o)) return false;
      if (d && !route.destination.includes(d)) return false;
      if (stopsFilter !== "ALL" && route.stopsBucket !== stopsFilter) {
        return false;
      }

      if (q) {
        const metrics = metricsByRouteId.get(route.routeId);
        const carrier = metrics?.currentBestInterval?.airlineName.toLowerCase() ?? "";
        const carrierCode = metrics?.currentBestInterval?.airlineCode.toLowerCase() ?? "";
        const flightNo = metrics?.currentBestInterval?.flightNumbers.toLowerCase() ?? "";
        const haystack = [
          route.origin,
          route.destination,
          route.originCity,
          route.destinationCity,
          `${route.origin}-${route.destination}`,
          carrier,
          carrierCode,
          flightNo,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [routes, metricsByRouteId, searchQuery, originFilter, destFilter, stopsFilter]);

  const kpis = useMemo(() => {
    const refMs = new Date(referenceNowIso).getTime();
    const dayAgoMs = refMs - 86400000;

    const drops24h = allAnomalies.filter((a) => {
      if (a.type !== "ERROR_FARE" && a.type !== "GENUINE_DROP") return false;
      return new Date(a.startedAt).getTime() >= dayAgoMs;
    }).length;

    // Fallback to total verified drops if seeded timeline puts drops earlier in the 28d window
    const totalVerifiedDrops = allAnomalies.filter(
      (a) => a.type === "ERROR_FARE" || a.type === "GENUINE_DROP"
    ).length;

    let bestSavingsInr = 0;
    let bestSavingsPct = 0;
    let bestSavingsPair = "—";

    for (const route of routes) {
      const m = metricsByRouteId.get(route.routeId);
      if (m && m.maxSavingsInr > bestSavingsInr) {
        bestSavingsInr = m.maxSavingsInr;
        bestSavingsPct = m.maxSavingsPct;
        bestSavingsPair = `${route.origin}-${route.destination}`;
      }
    }

    const okCount = pollRuns.filter((p) => p.status === "OK").length;
    const successRate =
      pollRuns.length > 0 ? (okCount / pollRuns.length) * 100 : 100;

    return {
      trackedCount: routes.length,
      dropsDisplay: drops24h > 0 ? drops24h : totalVerifiedDrops,
      dropsSubtext:
        drops24h > 0
          ? `${totalVerifiedDrops} total across rolling history`
          : `0 in last 24h · ${totalVerifiedDrops} verified in window`,
      bestSavingsInr,
      bestSavingsPct,
      bestSavingsPair,
      successRate,
      okCount,
      totalPolls: pollRuns.length,
    };
  }, [routes, metricsByRouteId, allAnomalies, pollRuns, referenceNowIso]);

  const hasFilters =
    originFilter.trim() !== "" ||
    destFilter.trim() !== "" ||
    stopsFilter !== "ALL" ||
    searchQuery.trim() !== "";

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
            Corridor Overview
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            Live SCD Type 2 fare ledger pinned to Google Flights India POS (INR) with trailing 168h MAD detection.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openAddModal()}
          className="inline-flex items-center justify-center gap-2 self-start sm:self-auto h-9 rounded-lg border border-[#00B8EE]/45 bg-[#00B8EE]/12 px-3.5 text-xs font-medium text-[#38BDF8] hover:bg-[#00B8EE]/20 transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          Track Route
        </button>
      </div>

      {/* Live Poller Status Strip */}
      <PollerStatusStrip />

      {/* Inline Glass Route Search & Filter Bar */}
      <section className="glass-panel rounded-xl p-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-2">
            <label
              htmlFor="filter-origin"
              className="block text-[10px] font-medium uppercase tracking-wider text-zinc-500 mb-1"
            >
              Origin IATA
            </label>
            <input
              id="filter-origin"
              type="text"
              maxLength={3}
              value={originFilter}
              onChange={(e) => setOriginFilter(e.target.value.toUpperCase())}
              placeholder="ALL"
              className="glass-input h-9 w-full rounded-lg px-3 font-mono text-xs uppercase tracking-wider"
            />
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor="filter-dest"
              className="block text-[10px] font-medium uppercase tracking-wider text-zinc-500 mb-1"
            >
              Destination IATA
            </label>
            <input
              id="filter-dest"
              type="text"
              maxLength={3}
              value={destFilter}
              onChange={(e) => setDestFilter(e.target.value.toUpperCase())}
              placeholder="ALL"
              className="glass-input h-9 w-full rounded-lg px-3 font-mono text-xs uppercase tracking-wider"
            />
          </div>

          <div className="lg:col-span-3">
            <label
              htmlFor="filter-stops"
              className="block text-[10px] font-medium uppercase tracking-wider text-zinc-500 mb-1"
            >
              Stops Filter
            </label>
            <select
              id="filter-stops"
              value={stopsFilter}
              onChange={(e) =>
                setStopsFilter(e.target.value as "ALL" | StopsBucket)
              }
              className="glass-input h-9 w-full rounded-lg px-3 text-xs bg-[#0C0E13]"
            >
              <option value="ALL">Any (All Tracked)</option>
              <option value="NONSTOP">Nonstop Only</option>
              <option value="ONE_STOP">1-Stop Only</option>
              <option value="ANY">Flexible Stops</option>
            </select>
          </div>

          <div className="lg:col-span-3">
            <label
              htmlFor="filter-inline-search"
              className="block text-[10px] font-medium uppercase tracking-wider text-zinc-500 mb-1"
            >
              Search Corridor / Carrier
            </label>
            <input
              id="filter-inline-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="DEL-BOM, IndiGo, 6E..."
              className="glass-input h-9 w-full rounded-lg px-3 text-xs"
            />
          </div>

          <div className="lg:col-span-2 flex items-center justify-end gap-2">
            {hasFilters ? (
              <button
                type="button"
                onClick={() => {
                  setOriginFilter("");
                  setDestFilter("");
                  setStopsFilter("ALL");
                  setSearchQuery("");
                }}
                className="h-9 w-full rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 text-xs font-medium text-zinc-300 hover:bg-white/[0.07] transition-colors"
              >
                Reset Filters
              </button>
            ) : (
              <div className="h-9 w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 text-[11px] text-zinc-400">
                <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-500" />
                <span className="font-mono tabular-nums">
                  {filteredRoutes.length}/{routes.length}
                </span>{" "}
                shown
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4 Glass KPI Cards */}
      <FlightLookupBar />

      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Tracked Routes"
          value={kpis.trackedCount}
          subtext={`${routes.filter((r) => r.isWatching).length} actively watched`}
          accentColor="neutral"
          icon={<Route className="h-4 w-4" />}
        />
        <KpiCard
          label="Verified Drops (24h)"
          value={kpis.dropsDisplay}
          subtext={kpis.dropsSubtext}
          accentColor="emerald"
          icon={<TrendingDown className="h-4 w-4" />}
        />
        <KpiCard
          label="Max Savings Captured"
          value={formatCompactInr(kpis.bestSavingsInr)}
          subtext={
            <span className="font-mono tabular-nums">
              -{kpis.bestSavingsPct.toFixed(1)}% vs 60d typical ·{" "}
              {kpis.bestSavingsPair}
            </span>
          }
          accentColor="emerald"
          icon={<Zap className="h-4 w-4" />}
        />
        <KpiCard
          label="Poller Success Rate"
          value={`${kpis.successRate.toFixed(1)}%`}
          subtext={`${kpis.okCount}/${kpis.totalPolls} runs OK · Isolated telemetry`}
          accentColor="cyan"
          icon={<Activity className="h-4 w-4" />}
        />
      </section>

      {/* OPZDesk-Style Glass Data Table */}
      <section className="glass-panel rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-semibold text-zinc-100">
              Tracked Corridors
            </h2>
            <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-zinc-400">
              {filteredRoutes.length}
            </span>
          </div>
          <span className="hidden sm:inline text-[11px] text-zinc-500">
            Click any corridor row to open SCD-2 step chart &amp; heatmap
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[920px]">
            <thead>
              <tr className="border-b border-white/[0.07] bg-white/[0.015] text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                <th className="py-3 pl-5 pr-3">Corridor</th>
                <th className="py-3 px-3">Depart Date</th>
                <th className="py-3 px-3">Carrier / Flight</th>
                <th className="py-3 px-3 text-right">Current Fare</th>
                <th className="py-3 px-3">vs 60d Typical</th>
                <th className="py-3 px-3">Lowest Window (IST)</th>
                <th className="py-3 px-3">Signal</th>
                <th className="py-3 px-3">Trend</th>
                <th className="py-3 pl-2 pr-5 text-right" aria-label="Open" />
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-xs">
              {filteredRoutes.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-12 px-5 text-center text-zinc-400"
                  >
                    No tracked corridors match the active filters.
                  </td>
                </tr>
              ) : (
                filteredRoutes.map((route) => {
                  const metrics = metricsByRouteId.get(route.routeId);
                  if (!metrics) return null;
                  const best = metrics.currentBestInterval;
                  const lowest = metrics.lowestWindow;

                  return (
                    <tr
                      key={route.routeId}
                      onClick={() => router.push(`/route/${route.slug}`)}
                      className="group cursor-pointer hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-3.5 pl-5 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-semibold text-zinc-100 tabular-nums">
                            {route.origin}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
                          <span className="font-mono text-sm font-semibold text-zinc-100 tabular-nums">
                            {route.destination}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <StopsBadge stopsBucket={route.stopsBucket} />
                          {route.targetPriceInr !== undefined &&
                            route.targetPriceInr !== null && (
                              <span className="rounded border border-[#00B8EE]/25 bg-[#00B8EE]/10 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[#38BDF8]">
                                Target: {formatCompactInr(route.targetPriceInr)}
                              </span>
                            )}
                          {(route.alertSubscriberCount ?? 0) > 0 && (
                            <span className="rounded border border-[#10B981]/30 bg-[#10B981]/10 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[#34D399]">
                              {route.alertSubscriberCount} alert{" "}
                              {route.alertSubscriberCount === 1 ? "sub" : "subs"}
                            </span>
                          )}
                          <span className="text-[11px] text-zinc-500 truncate max-w-[140px]">
                            {route.originCity} to {route.destinationCity}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 font-mono text-xs tabular-nums text-zinc-200 whitespace-nowrap">
                        {formatDisplayDate(route.departDate)}
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="text-zinc-200 font-medium">
                          {best?.airlineName ?? "—"}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-zinc-400 tabular-nums">
                          {best?.flightNumbers ?? "—"}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        <div className="font-mono text-sm font-semibold tabular-nums text-zinc-100">
                          {formatCompactInr(metrics.currentPriceInr)}
                        </div>
                        <div className="mt-0.5 flex items-center justify-end gap-1.5 font-mono text-[10px] tabular-nums text-zinc-500">
                          <span>typ {formatCompactInr(route.slot5TypicalInr)}</span>
                          <span className="rounded border border-[#00B8EE]/25 bg-[#00B8EE]/10 px-1 text-[#38BDF8]">
                            {formatSourceLayerBadge(
                              route.latestSourceLayer ?? best?.sourceLayer
                            )}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <DeviationPill pct={metrics.pctVsTypical} />
                        <div className="mt-1 font-mono text-[10px] tabular-nums text-zinc-500">
                          M={formatSignedPct(metrics.latestZScore, 2).replace("%", "")}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {route.historicalLowInr !== undefined &&
                        route.historicalLowInr !== null ? (
                          <div>
                            <div className="font-mono text-[11px] font-semibold tabular-nums text-[#10B981]">
                              Low {formatCompactInr(route.historicalLowInr)}
                              <span className="ml-1 font-normal text-[10px] text-zinc-400">
                                ({formatIstDateTime12h(route.historicalLowAt)})
                              </span>
                            </div>
                            <div className="mt-0.5 font-mono text-[10px] tabular-nums text-zinc-400">
                              High{" "}
                              {route.historicalHighInr !== undefined &&
                              route.historicalHighInr !== null
                                ? formatCompactInr(route.historicalHighInr)
                                : "—"}
                              {route.historicalHighAt
                                ? ` (${formatIstDateTime12h(route.historicalHighAt)})`
                                : ""}
                            </div>
                          </div>
                        ) : lowest ? (
                          <div>
                            <div className="font-mono text-xs font-semibold tabular-nums text-[#10B981]">
                              {formatCompactInr(lowest.priceInr)}
                            </div>
                            <div className="mt-0.5 font-mono text-[10px] tabular-nums text-zinc-400">
                              {formatIstDateTime(lowest.startedAt)} ·{" "}
                              {formatDuration(lowest.durationOpenMin)}
                            </div>
                          </div>
                        ) : (
                          <span className="text-zinc-500">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <SignalBadge type={metrics.activeSignal} />
                      </td>

                      <td className="py-3.5 px-3">
                        <Sparkline
                          data={metrics.sparkline}
                          positive={metrics.pctVsTypical <= -5}
                        />
                      </td>

                      <td className="py-3.5 pl-2 pr-5 text-right">
                        <ChevronRight className="h-4 w-4 text-zinc-600 group-hover:text-[#00B8EE] transition-colors inline-block" />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <RecentAlertsPanel />

      <footer className="text-[11px] text-zinc-500 text-center sm:text-left">
        Raw Google Flights INR fare · Excludes Indian OTA convenience fees (₹150–₹499) &amp; paid baggage.
      </footer>
    </div>
  );
}
