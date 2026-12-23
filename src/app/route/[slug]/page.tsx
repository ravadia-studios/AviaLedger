"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowRight, ExternalLink } from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";
import { PriceStepChart } from "@/components/charts/PriceStepChart";
import { RouteAlertSubscribeCard } from "@/components/routes/RouteAlertSubscribeCard";
import {
  buildGoogleFlightsUrl,
  computePriceVerdict,
  formatCompactInr,
  formatDisplayDate,
  formatIstDateTime12h,
  formatStopsCount,
  formatStopsLabel,
} from "@/lib/format";

export default function RouteDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params?.slug === "string" ? params.slug : "";

  const { getRouteBySlug, intervalsByRouteId, metricsByRouteId, referenceNowIso } =
    useRoutes();

  const [showAllRows, setShowAllRows] = useState(false);

  const route = getRouteBySlug(slug);
  const intervals = useMemo(
    () => (route ? intervalsByRouteId.get(route.routeId) ?? [] : []),
    [route, intervalsByRouteId]
  );
  const metrics = route ? metricsByRouteId.get(route.routeId) : undefined;

  const historyRows = useMemo(() => {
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

  if (!route || !metrics) {
    return (
      <div className="glass-panel rounded-xl p-10 text-center space-y-4">
        <h1 className="text-lg font-semibold text-[#F5F7FA]">
          Route not found
        </h1>
        <p className="text-xs text-[#8A94A6]">
          We couldn&apos;t find a tracked route matching{" "}
          <span className="font-mono text-[#F5F7FA]">{slug}</span>.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-lg border border-white/[0.12] bg-white/[0.04] px-4 py-2 text-xs font-medium text-[#F5F7FA] hover:bg-white/[0.08] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Routes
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

  const best = metrics.currentBestInterval;
  const verdict = computePriceVerdict(
    metrics.currentPriceInr,
    route.slot5LowInr,
    route.slot5HighInr
  );

  const lowPrice =
    route.historicalLowInr ?? metrics.lowestWindow?.priceInr ?? null;
  const lowAt = route.historicalLowAt ?? metrics.lowestWindow?.startedAt ?? null;
  const highPrice = route.historicalHighInr ?? null;
  const highAt = route.historicalHighAt ?? null;

  const cabinLabel =
    route.cabin === "PREMIUM_ECONOMY"
      ? "Premium Economy"
      : route.cabin === "BUSINESS"
        ? "Business"
        : "Economy";

  const visibleRows = showAllRows ? historyRows : historyRows.slice(0, 12);

  const verdictColorClass =
    verdict.tone === "emerald"
      ? "text-emerald-400"
      : verdict.tone === "rose"
        ? "text-rose-400"
        : "text-[#F5F7FA]";

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-[#8A94A6] hover:text-[#F5F7FA] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Routes
        </Link>
      </div>

      {/* Clean Unclipped Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="flex items-center gap-2 font-mono text-2xl sm:text-3xl font-semibold tracking-tight text-[#F5F7FA]">
              <span>{route.origin}</span>
              <ArrowRight className="h-5 w-5 text-[#00B8EE]" />
              <span>{route.destination}</span>
            </h1>
            <span className="rounded-full border border-white/[0.1] bg-[#0D1118] px-2.5 py-0.5 text-[11px] font-medium text-[#8A94A6]">
              {formatStopsLabel(route.stopsBucket)} · {cabinLabel}
            </span>
          </div>
          <p className="text-sm text-[#8A94A6]">
            {route.originCity} to {route.destinationCity} · Departs{" "}
            {formatDisplayDate(route.departDate)}
          </p>
        </div>

        <a
          href={googleFlightsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 self-start sm:self-auto h-10 rounded-lg bg-[#00B8EE] hover:bg-[#00CFEB] px-4 text-xs font-semibold text-[#05070A] transition-colors shrink-0"
        >
          Book on Google Flights
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </header>

      {/* 4 Plain-English KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Current Fare */}
        <div className="glass-panel rounded-xl p-5 space-y-2">
          <div className="text-xs font-medium text-[#8A94A6]">Current Fare</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-[#F5F7FA]">
            {formatCompactInr(metrics.currentPriceInr)}
          </div>
          <div className="text-xs text-[#8A94A6] space-y-0.5">
            <div>
              {best?.airlineName ?? "—"}
              {best?.flightNumbers ? ` · ${best.flightNumbers}` : ""}
            </div>
            {route.lastCheckedAt && (
              <div className="text-[11px]">
                Updated {formatIstDateTime12h(route.lastCheckedAt)}
              </div>
            )}
          </div>
        </div>

        {/* Card 2: Typical Price */}
        <div className="glass-panel rounded-xl p-5 space-y-2">
          <div className="text-xs font-medium text-[#8A94A6]">
            Typical Price
          </div>
          <div className="font-mono text-xl font-semibold tabular-nums text-[#F5F7FA]">
            {formatCompactInr(route.slot5LowInr)} –{" "}
            {formatCompactInr(route.slot5HighInr)}
          </div>
          <div className="text-xs text-[#8A94A6]">
            Average {formatCompactInr(route.slot5TypicalInr)}
          </div>
        </div>

        {/* Card 3: All-Time Low */}
        <div className="glass-panel rounded-xl p-5 space-y-2">
          <div className="text-xs font-medium text-[#8A94A6]">All-Time Low</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-emerald-400">
            {lowPrice !== null ? formatCompactInr(lowPrice) : "—"}
          </div>
          <div className="text-[11px] text-[#8A94A6] space-y-0.5 tabular-nums">
            <div>{lowAt ? formatIstDateTime12h(lowAt) : "Recorded fare"}</div>
            {highPrice !== null && (
              <div>
                High {formatCompactInr(highPrice)}
                {highAt ? ` (${formatIstDateTime12h(highAt).split(",")[0]})` : ""}
              </div>
            )}
          </div>
        </div>

        {/* Card 4: Price Verdict */}
        <div className="glass-panel rounded-xl p-5 space-y-2">
          <div className="text-xs font-medium text-[#8A94A6]">
            Price Verdict
          </div>
          <div className={`text-2xl font-semibold tracking-tight ${verdictColorClass}`}>
            {verdict.label}
          </div>
          <div className="text-xs text-[#8A94A6] leading-snug">
            {verdict.advice}
          </div>
        </div>
      </section>

      {/* 2-Column Main Workspace (8 cols chart + 4 cols alert card) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 glass-panel rounded-xl p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-[#F5F7FA]">
                Price History
              </h2>
              <p className="text-xs text-[#8A94A6]">
                Tracked fare changes over time in INR
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#8A94A6]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#00B8EE]" />
                Fare
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-white/[0.16]" />
                Typical Range
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#10B981]" />
                Price Drop
              </span>
            </div>
          </div>

          <div className="flex-1 min-h-[340px]">
            <PriceStepChart
              route={route}
              intervals={intervals}
              anomalies={metrics.anomalies}
              referenceNowIso={referenceNowIso}
            />
          </div>
        </div>

        <div className="lg:col-span-4">
          <RouteAlertSubscribeCard
            routeId={route.routeId}
            origin={route.origin}
            destination={route.destination}
            initialSubscriberCount={route.alertSubscriberCount ?? 0}
          />
        </div>
      </section>

      {/* Clean Full-Width Price History Log */}
      <section className="glass-panel rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div>
            <h2 className="text-sm font-semibold text-[#F5F7FA]">
              Price History Log
            </h2>
            <p className="text-xs text-[#8A94A6]">
              Most recent fare changes recorded for {route.origin} →{" "}
              {route.destination}
            </p>
          </div>
          <span className="text-xs tabular-nums text-[#8A94A6]">
            {historyRows.length}{" "}
            {historyRows.length === 1 ? "entry" : "entries"}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-white/[0.07] bg-white/[0.015] text-[11px] font-medium text-[#8A94A6]">
                <th className="py-3 pl-5 pr-3">Date &amp; Time (IST)</th>
                <th className="py-3 px-3 text-right">Fare</th>
                <th className="py-3 px-3 text-right">Change</th>
                <th className="py-3 px-3">Airline</th>
                <th className="py-3 pl-3 pr-5 text-right">Stops</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs">
              {visibleRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-10 px-5 text-center text-[#8A94A6]"
                  >
                    No fare changes recorded yet.
                  </td>
                </tr>
              ) : (
                visibleRows.map(({ iv, deltaInr }) => (
                  <tr
                    key={iv.intervalId}
                    className="hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3 pl-5 pr-3 font-mono text-[11px] tabular-nums text-[#F5F7FA] whitespace-nowrap">
                      {formatIstDateTime12h(iv.validFrom)}
                      {iv.validTo === null && (
                        <span className="ml-2 rounded-full bg-emerald-500/12 border border-emerald-500/25 px-1.5 py-0.5 text-[10px] font-sans font-medium text-emerald-300">
                          Current
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-[#F5F7FA] whitespace-nowrap">
                      {formatCompactInr(iv.priceInr)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[11px] tabular-nums whitespace-nowrap">
                      {deltaInr === null || deltaInr === 0 ? (
                        <span className="text-[#8A94A6]">—</span>
                      ) : deltaInr < 0 ? (
                        <span className="text-emerald-400">
                          -{formatCompactInr(Math.abs(deltaInr))}
                        </span>
                      ) : (
                        <span className="text-rose-400">
                          +{formatCompactInr(deltaInr)}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-[#F5F7FA] whitespace-nowrap">
                      <span>{iv.airlineName}</span>
                      {iv.flightNumbers && (
                        <span className="ml-1.5 font-mono text-[11px] text-[#8A94A6]">
                          {iv.flightNumbers}
                        </span>
                      )}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right text-[#8A94A6] whitespace-nowrap">
                      {formatStopsCount(iv.stops)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {historyRows.length > 12 && (
          <div className="border-t border-white/[0.07] px-5 py-3 text-center">
            <button
              type="button"
              onClick={() => setShowAllRows((prev) => !prev)}
              className="text-xs font-medium text-[#00B8EE] hover:text-[#00CFEB] transition-colors"
            >
              {showAllRows
                ? "Show fewer entries"
                : `Show more (${historyRows.length - 12} older)`}
            </button>
          </div>
        )}
      </section>

      <footer className="text-[11px] text-[#8A94A6]">
        Fares shown in INR as listed on Google Flights. Taxes included; optional baggage and payment fees may vary.
      </footer>
    </div>
  );
}
