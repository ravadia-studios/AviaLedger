"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bell,
  Loader2,
  Plane,
  Plus,
  Search,
  X,
} from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";
import { ActivityAccordion } from "@/components/routes/ActivityAccordion";
import { getAirportCityName } from "@/lib/airports";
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
  flight?: {
    callsign: string;
    callsignIata: string | null;
  };
  airline?: {
    name: string | null;
  };
  origin?: { iata: string; city: string | null; name: string | null };
  destination?: { iata: string; city: string | null; name: string | null };
  trackedMatches?: LookupTrackedMatch[];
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
      ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-300"
      : tone === "rose"
        ? "border-rose-500/25 bg-rose-500/10 text-rose-300"
        : "border-white/[0.1] bg-white/[0.04] text-zinc-300";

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
  return <span className="text-[11px] font-medium text-zinc-500">Steady</span>;
}

export default function HomePage() {
  const router = useRouter();
  const { routes, metricsByRouteId, searchQuery, setSearchQuery, openAddModal } =
    useRoutes();

  const [health, setHealth] = useState<HealthSummaryResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);

  const [flightCode, setFlightCode] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<LookupResponse | null>(null);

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

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = flightCode.trim();
    if (!trimmed) {
      setLookupError("Enter a flight number, like EK501 or 6E320.");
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
  };

  const filteredRoutes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return routes;
    return routes.filter((route) => {
      const metrics = metricsByRouteId.get(route.routeId);
      const originCity = getAirportCityName(route.origin).toLowerCase();
      const destCity = getAirportCityName(route.destination).toLowerCase();
      const carrier =
        metrics?.currentBestInterval?.airlineName.toLowerCase() ?? "";
      const carrierCode =
        metrics?.currentBestInterval?.airlineCode.toLowerCase() ?? "";
      const haystack = [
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
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [routes, metricsByRouteId, searchQuery]);

  const kpis = useMemo(() => {
    let lowestFare = Number.POSITIVE_INFINITY;
    let lowestPair = "—";
    let routeSubsSum = 0;

    for (const route of routes) {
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
      activeRoutes: routes.length,
      lowestFare: Number.isFinite(lowestFare) ? lowestFare : null,
      lowestPair,
      activeSubscribers: health?.counts?.activeSubscriptions ?? routeSubsSum,
      isHealthy,
      lastPolledAt: recentPolls[0]?.polledAt ?? null,
    };
  }, [routes, metricsByRouteId, health]);

  const primaryMatch = lookupResult?.trackedMatches?.[0] ?? null;

  return (
    <div className="space-y-8">
      {/* Compact Editorial Hero */}
      <section className="space-y-5">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.09] bg-white/[0.03] px-3 py-1 text-xs text-zinc-300">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                kpis.isHealthy ? "bg-[#10B981]" : "bg-amber-400"
              }`}
            />
            <span>
              Live fare tracking · Checked{" "}
              {kpis.lastPolledAt ? formatRelativeTime(kpis.lastPolledAt) : "—"}
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
            Track flight fares. Catch every drop.
          </h1>
          <p className="text-sm sm:text-[15px] text-zinc-400 max-w-2xl">
            Automated INR fare history and instant email alerts across your
            watched routes.
          </p>
        </div>

        {/* Slim 3-Metric Glass Strip */}
        <div className="glass-panel rounded-2xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08]">
          <div className="px-5 py-4 flex items-center justify-between sm:block">
            <div className="text-xs text-zinc-400">Tracked Routes</div>
            <div className="sm:mt-1 font-mono text-lg font-semibold tabular-nums text-white">
              {kpis.activeRoutes}{" "}
              <span className="font-sans text-xs font-normal text-zinc-500">
                active
              </span>
            </div>
          </div>
          <div className="px-5 py-4 flex items-center justify-between sm:block">
            <div className="text-xs text-zinc-400">Lowest Active Fare</div>
            <div className="sm:mt-1 flex items-baseline gap-2">
              <span className="font-mono text-lg font-semibold tabular-nums text-emerald-400">
                {kpis.lowestFare !== null
                  ? formatCompactInr(kpis.lowestFare)
                  : "—"}
              </span>
              <span className="font-mono text-xs text-zinc-500">
                {kpis.lowestPair}
              </span>
            </div>
          </div>
          <div className="px-5 py-4 flex items-center justify-between sm:block">
            <div className="text-xs text-zinc-400">Email Alerts</div>
            <div className="sm:mt-1 font-mono text-lg font-semibold tabular-nums text-white">
              {kpis.activeSubscribers}{" "}
              <span className="font-sans text-xs font-normal text-zinc-500">
                active {kpis.activeSubscribers === 1 ? "subscriber" : "subscribers"}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Unified Search & Flight Lookup Bar */}
      <section className="space-y-3">
        <div className="glass-panel rounded-2xl p-2.5 flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
          {/* Left: Filter tracked routes */}
          <div className="relative flex-1 min-w-0">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by city or IATA (e.g. Ranchi, DEL, DXB)..."
              aria-label="Filter tracked routes"
              className="w-full h-10 rounded-xl bg-transparent pl-10 pr-8 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:bg-white/[0.03] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear filter"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="hidden md:block h-6 w-px bg-white/[0.08]" />

          {/* Right: Quick flight lookup */}
          <form
            onSubmit={handleLookup}
            className="flex items-center gap-2 md:w-[330px] shrink-0"
          >
            <div className="relative flex-1 min-w-0">
              <Plane className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#00B8EE]" />
              <input
                type="text"
                value={flightCode}
                onChange={(e) => setFlightCode(e.target.value)}
                placeholder="Flight # (e.g. EK501)"
                aria-label="Look up flight number"
                className="w-full h-10 rounded-xl bg-[#070A10] border border-white/[0.08] pl-9 pr-7 text-xs font-mono uppercase tracking-wider text-white placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-zinc-500 focus:outline-none focus:border-[#00B8EE]/60"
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
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={lookupLoading}
              className="inline-flex items-center justify-center gap-1.5 h-10 rounded-full border border-white/[0.12] bg-white/[0.06] hover:bg-white/[0.12] px-4 text-xs font-medium text-white disabled:opacity-60 transition-colors shrink-0"
            >
              {lookupLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#00B8EE]" />
              ) : (
                "Lookup"
              )}
            </button>
          </form>
        </div>

        {lookupError && (
          <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            {lookupError}
          </div>
        )}

        {lookupResult?.origin && lookupResult?.destination && (
          <div className="glass-panel rounded-2xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full border border-[#00B8EE]/30 bg-[#00B8EE]/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#00CFEB]">
                  {lookupResult.flight?.callsignIata ??
                    lookupResult.flight?.callsign ??
                    lookupResult.query}
                </span>
                <span className="font-medium text-white">
                  {lookupResult.airline?.name ?? "Airline"}
                </span>
                <span className="text-zinc-600">·</span>
                <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-white">
                  {lookupResult.origin.iata}
                  <ArrowRight className="h-3 w-3 text-zinc-500" />
                  {lookupResult.destination.iata}
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-400">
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
                className="inline-flex items-center gap-2 h-9 rounded-full bg-[#00B8EE] hover:bg-[#19C7FA] px-4 text-xs font-semibold text-[#041016] transition-colors shrink-0"
              >
                {primaryMatch.currentPriceInr !== null && (
                  <span className="font-mono">
                    {formatCompactInr(primaryMatch.currentPriceInr)}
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
                className="inline-flex items-center gap-1.5 h-9 rounded-full bg-[#00B8EE] hover:bg-[#19C7FA] px-4 text-xs font-semibold text-[#041016] transition-colors shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Track Route
              </button>
            )}
          </div>
        )}
      </section>

      {/* Sleek OPZDesk Routes Table Card */}
      <section className="rounded-2xl bg-[#0A0E15]/90 border border-white/[0.08] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.07]">
          <h2 className="text-sm font-semibold text-white">Watched Routes</h2>
          <span className="text-xs tabular-nums text-zinc-500">
            {filteredRoutes.length}{" "}
            {filteredRoutes.length === 1 ? "route" : "routes"}
          </span>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-white/[0.06] bg-white/[0.015] text-[11px] font-medium text-zinc-500">
                <th className="py-3 pl-5 pr-3">Route</th>
                <th className="py-3 px-3">Departure</th>
                <th className="py-3 px-3 text-right">Current Fare</th>
                <th className="py-3 px-5">Historical Range</th>
                <th className="py-3 px-3">Verdict</th>
                <th className="py-3 pl-3 pr-5 text-right">Alerts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs">
              {filteredRoutes.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-14 px-5 text-center text-zinc-400"
                  >
                    No routes match your search.
                  </td>
                </tr>
              ) : (
                filteredRoutes.map((route) => {
                  const metrics = metricsByRouteId.get(route.routeId);
                  if (!metrics) return null;
                  const best = metrics.currentBestInterval;
                  const originCity = getAirportCityName(route.origin);
                  const destCity = getAirportCityName(route.destination);
                  const countdown = formatDepartureCountdown(route.departDate);
                  const low =
                    route.historicalLowInr ??
                    metrics.lowestWindow?.priceInr ??
                    metrics.currentPriceInr;
                  const high =
                    route.historicalHighInr ??
                    Math.max(metrics.currentPriceInr, low);
                  const hasRange = high > low;
                  const markerPct = hasRange
                    ? Math.max(
                        0,
                        Math.min(
                          100,
                          ((metrics.currentPriceInr - low) / (high - low)) * 100
                        )
                      )
                    : 0;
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
                      className="group cursor-pointer hover:bg-white/[0.03] transition-colors"
                    >
                      {/* Route */}
                      <td className="py-4 pl-5 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-semibold text-white">
                            {route.origin}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 text-zinc-500" />
                          <span className="font-mono text-sm font-semibold text-white">
                            {route.destination}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-zinc-400">
                          {originCity} to {destCity} ·{" "}
                          {formatStopsLabel(route.stopsBucket)}
                        </div>
                      </td>

                      {/* Departure */}
                      <td className="py-4 px-3 whitespace-nowrap">
                        <div className="font-mono text-xs tabular-nums text-zinc-200">
                          {formatDisplayDate(route.departDate)}
                        </div>
                        <div className="mt-1 text-[11px] text-zinc-500">
                          {countdown.isPast ? (
                            <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-zinc-400">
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
                          <span className="font-mono text-sm font-semibold tabular-nums text-white">
                            {formatCompactInr(metrics.currentPriceInr)}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-zinc-500">
                          {best?.airlineName ?? "—"}{" "}
                          {best?.airlineCode ?? ""}
                        </div>
                      </td>

                      {/* Historical Range */}
                      <td className="py-4 px-5 min-w-[210px]">
                        {hasRange ? (
                          <div>
                            <div className="relative h-1 w-full rounded-full bg-white/[0.1]">
                              <div className="h-full w-full rounded-full bg-gradient-to-r from-emerald-400/60 via-[#00B8EE]/50 to-rose-400/60" />
                              <span
                                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-2.5 w-2.5 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.65)] ring-2 ring-[#0A0E15]"
                                style={{ left: `${markerPct}%` }}
                              />
                            </div>
                            <div className="mt-2 flex items-center justify-between font-mono text-[10px] tabular-nums text-zinc-400">
                              <span>Low {formatCompactInr(low)}</span>
                              <span>High {formatCompactInr(high)}</span>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <span className="inline-flex items-center rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-medium text-zinc-300 tabular-nums">
                              Baseline recorded · {formatCompactInr(low)}
                            </span>
                            <div className="mt-1 text-[10px] text-zinc-500">
                              Waiting for next price change
                            </div>
                          </div>
                        )}
                      </td>

                      {/* Verdict */}
                      <td className="py-4 px-3 whitespace-nowrap">
                        <VerdictPill label={verdict.label} tone={verdict.tone} />
                      </td>

                      {/* Alerts / View */}
                      <td className="py-4 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          {subs > 0 && (
                            <span className="inline-flex items-center gap-1 text-[11px] tabular-nums text-zinc-400">
                              <Bell className="h-3.5 w-3.5 text-[#00B8EE]" />
                              {subs}
                            </span>
                          )}
                          <ArrowRight className="h-4 w-4 text-zinc-600 group-hover:text-[#00B8EE] group-hover:translate-x-0.5 transition-all" />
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
        <div className="md:hidden divide-y divide-white/[0.06]">
          {filteredRoutes.length === 0 ? (
            <p className="py-10 px-5 text-center text-xs text-zinc-400">
              No routes match your search.
            </p>
          ) : (
            filteredRoutes.map((route) => {
              const metrics = metricsByRouteId.get(route.routeId);
              if (!metrics) return null;
              const originCity = getAirportCityName(route.origin);
              const destCity = getAirportCityName(route.destination);
              const countdown = formatDepartureCountdown(route.departDate);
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
                  className="w-full text-left p-4 hover:bg-white/[0.03] transition-colors space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-1.5 font-mono text-sm font-semibold text-white">
                        <span>{route.origin}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-zinc-500" />
                        <span>{route.destination}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-zinc-400">
                        {originCity} to {destCity} · {countdown.label}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-base font-semibold tabular-nums text-white">
                        {formatCompactInr(metrics.currentPriceInr)}
                      </div>
                      <TrendChip pct={metrics.pctVsTypical} />
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-zinc-500">
                      {formatDisplayDate(route.departDate)} ·{" "}
                      {formatStopsLabel(route.stopsBucket)}
                    </span>
                    <div className="flex items-center gap-2">
                      {subs > 0 && (
                        <span className="inline-flex items-center gap-1 text-zinc-400">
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

      {/* Collapsed-by-default Activity Accordion */}
      <ActivityAccordion
        recentPolls={health?.recentPolls ?? []}
        onRefreshHealth={() => void loadHealth()}
        healthLoading={healthLoading}
      />
    </div>
  );
}
