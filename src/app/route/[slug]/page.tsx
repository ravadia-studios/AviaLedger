"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BellOff,
  ExternalLink,
  Info,
} from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";
import {
  KpiCard,
  SignalBadge,
  StopsBadge,
  DeviationPill,
} from "@/components/ui/Badges";
import { PriceStepChart } from "@/components/charts/PriceStepChart";
import { VolatilityHeatmap } from "@/components/charts/VolatilityHeatmap";
import { TargetPriceControl } from "@/components/routes/TargetPriceControl";
import { RouteAlertSubscribeCard } from "@/components/routes/RouteAlertSubscribeCard";
import { computeHeatmapMatrix } from "@/lib/math/mad";
import {
  buildGoogleFlightsUrl,
  formatCompactInr,
  formatDisplayDate,
  formatDuration,
  formatIstDateTime,
  formatIstDateTime12h,
  formatSourceLayerBadge,
  formatStopsCount,
} from "@/lib/format";

export default function RouteTelemetryPage() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params?.slug === "string" ? params.slug : "";

  const {
    getRouteBySlug,
    intervalsByRouteId,
    metricsByRouteId,
    toggleWatching,
    referenceNowIso,
  } = useRoutes();

  const route = getRouteBySlug(slug);
  const intervals = useMemo(
    () => (route ? intervalsByRouteId.get(route.routeId) ?? [] : []),
    [route, intervalsByRouteId]
  );
  const metrics = route ? metricsByRouteId.get(route.routeId) : undefined;

  const heatmapCells = useMemo(() => {
    if (!route) return [];
    return computeHeatmapMatrix(intervals, route.slot5TypicalInr);
  }, [route, intervals]);

  if (!route || !metrics) {
    return (
      <div className="glass-panel rounded-xl p-8 text-center space-y-4">
        <h1 className="text-lg font-semibold text-zinc-100">
          Corridor not found
        </h1>
        <p className="text-xs text-zinc-400">
          The requested route slug <span className="font-mono text-zinc-200">{slug}</span> does not exist in the active Pass 1 session.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-lg border border-white/[0.12] bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Overview
        </Link>
      </div>
    );
  }

  const googleFlightsUrl = buildGoogleFlightsUrl(
    route.origin,
    route.destination,
    route.departDate,
    route.stopsBucket
  );

  const lowest = metrics.lowestWindow;

  const ledgerRows = useMemo(() => {
    const newestFirst = [...intervals].sort(
      (a, b) =>
        new Date(b.validFrom).getTime() - new Date(a.validFrom).getTime()
    );
    return newestFirst.map((iv, idx) => {
      const prev = newestFirst[idx + 1] ?? null;
      const deltaInr = prev ? iv.priceInr - prev.priceInr : null;
      return { iv, deltaInr };
    });
  }, [intervals]);

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-100 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Overview
        </Link>
      </div>

      {/* Header Bar */}
      <header className="glass-panel rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="flex items-center gap-2 font-mono text-2xl font-semibold tracking-tight text-zinc-100">
              <span>{route.origin}</span>
              <ArrowRight className="h-5 w-5 text-[#00B8EE]" />
              <span>{route.destination}</span>
            </h1>
            <StopsBadge stopsBucket={route.stopsBucket} />
            <span className="inline-flex items-center rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[11px] font-medium text-zinc-300">
              {route.cabin === "ECONOMY" ? "Economy" : route.cabin}
            </span>
            <span className="inline-flex items-center rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[11px] text-zinc-400">
              POS: {route.posCountry} · {route.currency}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400">
            <span>
              {route.originCity} to {route.destinationCity}
            </span>
            <span className="font-mono tabular-nums text-zinc-300">
              Depart {formatDisplayDate(route.departDate)}
            </span>
            <span className="font-mono text-[11px] text-zinc-500">
              {metrics.intervalCount} SCD-2 intervals
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => toggleWatching(route.routeId)}
            className={`inline-flex items-center gap-2 h-9 rounded-lg px-3.5 text-xs font-medium transition-colors border ${
              route.isWatching
                ? "border-[#10B981]/40 bg-[#10B981]/12 text-[#34D399] hover:bg-[#10B981]/20"
                : "border-white/[0.12] bg-white/[0.03] text-zinc-300 hover:bg-white/[0.07]"
            }`}
          >
            {route.isWatching ? (
              <>
                <Bell className="h-3.5 w-3.5" />
                Watching
              </>
            ) : (
              <>
                <BellOff className="h-3.5 w-3.5" />
                Watch Route
              </>
            )}
          </button>

          <a
            href={googleFlightsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 h-9 rounded-lg border border-[#00B8EE]/45 bg-[#00B8EE]/12 px-3.5 text-xs font-medium text-[#38BDF8] hover:bg-[#00B8EE]/20 transition-colors"
          >
            Inspect on Google Flights
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </header>

      {/* Email Alert Target Price Control */}
      <TargetPriceControl
        routeId={route.routeId}
        initialTargetPriceInr={route.targetPriceInr}
        currentPriceInr={metrics.currentPriceInr}
      />

      {/* Multi-User Email Alert Subscriptions */}
      <RouteAlertSubscribeCard
        routeId={route.routeId}
        origin={route.origin}
        destination={route.destination}
        initialSubscriberCount={route.alertSubscriberCount ?? 0}
      />

      {/* 4 Glass KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Current Best Fare"
          value={formatCompactInr(metrics.currentPriceInr)}
          subtext={
            <span className="flex flex-wrap items-center gap-2">
              <DeviationPill pct={metrics.pctVsTypical} />
              <span className="rounded border border-[#00B8EE]/30 bg-[#00B8EE]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#38BDF8]">
                {formatSourceLayerBadge(
                  route.latestSourceLayer ??
                    metrics.currentBestInterval?.sourceLayer
                )}
              </span>
              <span className="text-zinc-500">
                {metrics.currentBestInterval?.flightNumbers ?? "—"}
              </span>
              {route.lastCheckedAt && (
                <span className="font-mono text-[10px] text-zinc-500">
                  · {formatIstDateTime12h(route.lastCheckedAt)}
                </span>
              )}
            </span>
          }
          accentColor={metrics.pctVsTypical <= -10 ? "emerald" : "neutral"}
        />
        <KpiCard
          label="60-Day Typical Band"
          value={
            <span className="text-xl">
              {formatCompactInr(route.slot5LowInr)} –{" "}
              {formatCompactInr(route.slot5HighInr)}
            </span>
          }
          subtext={`Slot-5 median typical: ${formatCompactInr(route.slot5TypicalInr)}`}
          accentColor="neutral"
        />
        <KpiCard
          label="Historical Low / High"
          value={
            route.historicalLowInr !== undefined &&
            route.historicalLowInr !== null
              ? formatCompactInr(route.historicalLowInr)
              : lowest
                ? formatCompactInr(lowest.priceInr)
                : "—"
          }
          subtext={
            route.historicalLowInr !== undefined &&
            route.historicalLowInr !== null ? (
              <span className="flex flex-col gap-0.5 font-mono text-[10px] tabular-nums">
                <span>
                  Low: {formatIstDateTime12h(route.historicalLowAt)}
                </span>
                <span>
                  High:{" "}
                  {route.historicalHighInr !== undefined &&
                  route.historicalHighInr !== null
                    ? formatCompactInr(route.historicalHighInr)
                    : "—"}{" "}
                  {route.historicalHighAt
                    ? `(${formatIstDateTime12h(route.historicalHighAt)})`
                    : ""}
                </span>
              </span>
            ) : lowest ? (
              <span className="font-mono text-[11px] tabular-nums">
                {formatIstDateTime(lowest.startedAt)} →{" "}
                {lowest.endedAt ? formatIstDateTime(lowest.endedAt) : "Now"} (
                {formatDuration(lowest.durationOpenMin)})
              </span>
            ) : (
              "No intervals recorded"
            )
          }
          accentColor="emerald"
        />
        <div className="glass-panel rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-2 min-w-0">
          <div className="text-xs font-medium text-zinc-400">
            Active MAD Signal
          </div>
          <div className="py-0.5">
            <SignalBadge type={metrics.activeSignal} />
          </div>
          <div className="font-mono text-[11px] tabular-nums text-zinc-400">
            Trailing 168h M={metrics.latestZScore.toFixed(2)} · med{" "}
            {formatCompactInr(metrics.latestRollingMedianInr)}
          </div>
        </div>
      </section>

      {/* Primary Apache ECharts Intraday Step-Line Chart */}
      <section className="glass-panel rounded-xl p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Intraday Fare Step-Line (SCD Type 2)
            </h2>
            <p className="text-[11px] text-zinc-400">
              Step-end INR progression vs Google Flights slot-5 typical band with rolling MAD anomaly markers.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#00B8EE]" />
              Best Fare
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#10B981]" />
              Drop / Error Fare
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
              21/14/7d Fence
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#EF4444]" />
              Peak Surge
            </span>
          </div>
        </div>

        <PriceStepChart
          route={route}
          intervals={intervals}
          anomalies={metrics.anomalies}
          referenceNowIso={referenceNowIso}
        />
      </section>

      {/* Lower 2-Column Split Grid */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: 24x7 Volatility Heatmap */}
        <div className="xl:col-span-5 glass-panel rounded-xl p-4 sm:p-5 flex flex-col">
          <div className="mb-3">
            <h2 className="text-sm font-semibold text-zinc-100">
              24×7 Volatility Heatmap (IST)
            </h2>
            <p className="text-[11px] text-zinc-400">
              % deviation from rolling median by hour-of-day (00:00–23:00 IST) &amp; day-of-week.
            </p>
          </div>
          <div className="flex-1 flex items-center">
            <VolatilityHeatmap cells={heatmapCells} />
          </div>
        </div>

        {/* Right: Drop & Peak Event Ledger */}
        <div className="xl:col-span-7 glass-panel rounded-xl overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-4 sm:px-5 py-4 border-b border-white/[0.08]">
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                Drop &amp; Peak Event Ledger
              </h2>
              <p className="text-[11px] text-zinc-400">
                Verified MAD triggers &amp; advance-purchase step-ups for {route.origin}-{route.destination}
              </p>
            </div>
            <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] tabular-nums text-zinc-400">
              {metrics.anomalies.length} events
            </span>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse min-w-[660px]">
              <thead>
                <tr className="border-b border-white/[0.07] bg-white/[0.015] text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                  <th className="py-2.5 pl-4 pr-2">Event</th>
                  <th className="py-2.5 px-2">Started (IST)</th>
                  <th className="py-2.5 px-2">Ended (IST)</th>
                  <th className="py-2.5 px-2">Duration Open</th>
                  <th className="py-2.5 px-2">Flight</th>
                  <th className="py-2.5 px-2 text-right">Price ₹</th>
                  <th className="py-2.5 pl-2 pr-4 text-right">vs Typical</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-xs">
                {metrics.anomalies.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-10 px-4 text-center text-zinc-400"
                    >
                      No MAD anomalies detected on this corridor yet.
                    </td>
                  </tr>
                ) : (
                  metrics.anomalies.map((evt) => (
                    <tr
                      key={evt.eventId}
                      className="hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="py-3 pl-4 pr-2 whitespace-nowrap">
                        <SignalBadge type={evt.type} />
                      </td>
                      <td className="py-3 px-2 font-mono text-[11px] tabular-nums text-zinc-300 whitespace-nowrap">
                        {formatIstDateTime(evt.startedAt)}
                      </td>
                      <td className="py-3 px-2 font-mono text-[11px] tabular-nums text-zinc-400 whitespace-nowrap">
                        {evt.endedAt ? formatIstDateTime(evt.endedAt) : "Active"}
                      </td>
                      <td className="py-3 px-2 font-mono text-[11px] tabular-nums text-zinc-300 whitespace-nowrap">
                        {formatDuration(evt.durationOpenMin)}
                      </td>
                      <td className="py-3 px-2 font-mono text-[11px] tabular-nums text-zinc-300 whitespace-nowrap">
                        {evt.flightNumbers}
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-xs font-semibold tabular-nums text-zinc-100 whitespace-nowrap">
                        {formatCompactInr(evt.priceInr)}
                      </td>
                      <td className="py-3 pl-2 pr-4 text-right whitespace-nowrap">
                        <DeviationPill pct={evt.pctVsTypical} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* SCD Type 2 Price Change Ledger */}
      <section className="glass-panel rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-5 py-4 border-b border-white/[0.08]">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Price Change Ledger (SCD Type 2)
            </h2>
            <p className="text-[11px] text-zinc-400">
              Newest-first fare interval transitions with IST validity windows, INR delta, and source layer.
            </p>
          </div>
          <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] tabular-nums text-zinc-400">
            {ledgerRows.length} rows
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-white/[0.07] bg-white/[0.015] text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                <th className="py-2.5 pl-4 pr-2">Valid From (IST)</th>
                <th className="py-2.5 px-2">Valid To (IST)</th>
                <th className="py-2.5 px-2 text-right">Fare ₹</th>
                <th className="py-2.5 px-2 text-right">Delta</th>
                <th className="py-2.5 px-2">Airline / Stops</th>
                <th className="py-2.5 pl-2 pr-4 text-right">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-xs">
              {ledgerRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 px-4 text-center text-zinc-400"
                  >
                    No SCD Type 2 price intervals recorded yet.
                  </td>
                </tr>
              ) : (
                ledgerRows.map(({ iv, deltaInr }) => (
                  <tr
                    key={iv.intervalId}
                    className="hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-2.5 pl-4 pr-2 font-mono text-[11px] tabular-nums text-zinc-200 whitespace-nowrap">
                      {formatIstDateTime12h(iv.validFrom)}
                    </td>
                    <td className="py-2.5 px-2 font-mono text-[11px] tabular-nums whitespace-nowrap">
                      {iv.validTo ? (
                        <span className="text-zinc-400">
                          {formatIstDateTime12h(iv.validTo)}
                        </span>
                      ) : (
                        <span className="rounded border border-[#10B981]/35 bg-[#10B981]/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#34D399]">
                          Active
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-xs font-semibold tabular-nums text-zinc-100 whitespace-nowrap">
                      {formatCompactInr(iv.priceInr)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-[11px] tabular-nums whitespace-nowrap">
                      {deltaInr === null || deltaInr === 0 ? (
                        <span className="text-zinc-500">—</span>
                      ) : deltaInr < 0 ? (
                        <span className="text-[#34D399]">
                          -{formatCompactInr(Math.abs(deltaInr))}
                        </span>
                      ) : (
                        <span className="text-[#F87171]">
                          +{formatCompactInr(deltaInr)}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-zinc-300 whitespace-nowrap">
                      <span className="font-mono text-[11px] font-medium text-zinc-200">
                        {iv.airlineCode}
                      </span>
                      <span className="text-zinc-600 mx-1.5">·</span>
                      <span className="text-[11px] text-zinc-400">
                        {formatStopsCount(iv.stops)}
                      </span>
                    </td>
                    <td className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap">
                      <span className="rounded border border-[#00B8EE]/30 bg-[#00B8EE]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#38BDF8]">
                        {formatSourceLayerBadge(iv.sourceLayer)}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Footer Disclaimer */}
      <footer className="flex items-center justify-center sm:justify-start gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5 text-[11px] text-zinc-400">
        <Info className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
        <span>
          Raw Google Flights INR fare · Excludes Indian OTA convenience fees (₹150–₹499) &amp; paid baggage.
        </span>
      </footer>
    </div>
  );
}
