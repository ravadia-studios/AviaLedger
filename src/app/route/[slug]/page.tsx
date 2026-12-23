"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowRight, ExternalLink } from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";
import { PriceStepChart } from "@/components/charts/PriceStepChart";
import { RouteAlertSubscribeCard } from "@/components/routes/RouteAlertSubscribeCard";
import { getAirportCityName } from "@/lib/airports";
import {
  buildGoogleFlightsUrl,
  computePriceVerdict,
  formatCompactInr,
  formatDisplayDate,
  formatIstDateTime12h,
  formatStopsCount,
  formatStopsLabel,
} from "@/lib/format";
import type { PriceInterval } from "@/lib/types";

interface DeduplicatedHistoryRow {
  iv: PriceInterval;
  flightCount: number;
  isCurrent: boolean;
  deltaInr: number | null;
}

function roundToMinuteKey(iso: string): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return iso;
  return String(Math.floor(ts / 60000));
}

export default function RouteDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params?.slug === "string" ? params.slug : "";

  const {
    getRouteBySlug,
    intervalsByRouteId,
    metricsByRouteId,
    referenceNowIso,
  } = useRoutes();

  const [showAllRows, setShowAllRows] = useState(false);

  const route = getRouteBySlug(slug);
  const intervals = useMemo(
    () => (route ? intervalsByRouteId.get(route.routeId) ?? [] : []),
    [route, intervalsByRouteId]
  );
  const metrics = route ? metricsByRouteId.get(route.routeId) : undefined;

  // Group intervals by rounded minute, pick cheapest per group, mark ONLY ONE Current row
  const historyRows = useMemo<DeduplicatedHistoryRow[]>(() => {
    const groups = new Map<string, PriceInterval[]>();
    for (const iv of intervals) {
      const key = roundToMinuteKey(iv.validFrom);
      const list = groups.get(key);
      if (list) list.push(iv);
      else groups.set(key, [iv]);
    }

    const picked: Array<{ iv: PriceInterval; flightCount: number; hasActive: boolean }> = [];
    for (const list of groups.values()) {
      let cheapest = list[0];
      let hasActive = false;
      for (const item of list) {
        if (item.validTo === null) hasActive = true;
        if (
          item.priceInr < cheapest.priceInr ||
          (item.priceInr === cheapest.priceInr &&
            new Date(item.validFrom).getTime() >
              new Date(cheapest.validFrom).getTime())
        ) {
          cheapest = item;
        }
      }
      picked.push({ iv: cheapest, flightCount: list.length, hasActive });
    }

    picked.sort(
      (a, b) =>
        new Date(b.iv.validFrom).getTime() -
        new Date(a.iv.validFrom).getTime()
    );

    const activeIdx = picked.findIndex((p) => p.hasActive);
    const currentIdx = activeIdx >= 0 ? activeIdx : 0;

    return picked.map((entry, idx) => {
      const prev = picked[idx + 1] ?? null;
      const deltaInr = prev ? entry.iv.priceInr - prev.iv.priceInr : null;
      return {
        iv: entry.iv,
        flightCount: entry.flightCount,
        isCurrent: idx === currentIdx,
        deltaInr,
      };
    });
  }, [intervals]);

  if (!route || !metrics) {
    return (
      <div className="glass-panel rounded-2xl p-10 text-center space-y-4">
        <h1 className="text-lg font-semibold text-white">Route not found</h1>
        <p className="text-xs text-zinc-400">
          We couldn&apos;t find a tracked route matching{" "}
          <span className="font-mono text-white">{slug}</span>.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-white/[0.05] px-4 py-2 text-xs font-medium text-white hover:bg-white/[0.1] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Routes
        </Link>
      </div>
    );
  }

  const originCity = getAirportCityName(route.origin);
  const destCity = getAirportCityName(route.destination);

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

  const cabinLabel =
    route.cabin === "PREMIUM_ECONOMY"
      ? "Premium Economy"
      : route.cabin === "BUSINESS"
        ? "Business"
        : "Economy";

  const visibleRows = showAllRows ? historyRows : historyRows.slice(0, 10);

  const verdictColorClass =
    verdict.tone === "emerald"
      ? "text-emerald-400"
      : verdict.tone === "rose"
        ? "text-rose-400"
        : "text-white";

  return (
    <div className="space-y-7">
      {/* Crisp Top Header */}
      <header className="space-y-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Routes
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="flex items-center gap-2 font-mono text-3xl font-semibold tracking-tight text-white">
                <span>{route.origin}</span>
                <ArrowRight className="h-5 w-5 text-[#00B8EE]" />
                <span>{route.destination}</span>
              </h1>
              <span className="rounded-full border border-white/[0.1] bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-zinc-300">
                {formatStopsLabel(route.stopsBucket)} · {cabinLabel}
              </span>
            </div>
            <p className="text-sm text-zinc-400">
              {originCity} to {destCity} · Departs{" "}
              {formatDisplayDate(route.departDate)}
            </p>
          </div>

          <a
            href={googleFlightsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 self-start sm:self-auto h-10 rounded-full bg-[#00B8EE] hover:bg-[#19C7FA] px-5 text-xs font-semibold text-[#041016] shadow-[0_0_24px_rgba(0,184,238,0.22)] transition-colors shrink-0"
          >
            Book on Google Flights
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </header>

      {/* Clean 4-Column Stat Strip */}
      <section className="glass-panel rounded-2xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08]">
        <div className="p-5 space-y-1.5">
          <div className="text-xs text-zinc-400">Current Fare</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-white">
            {formatCompactInr(metrics.currentPriceInr)}
          </div>
          <div className="text-[11px] text-zinc-500">
            {best?.airlineName ?? "—"}
            {best?.flightNumbers ? ` ${best.flightNumbers}` : ""}
            {route.lastCheckedAt
              ? ` · Updated ${formatIstDateTime12h(route.lastCheckedAt)}`
              : ""}
          </div>
        </div>

        <div className="p-5 space-y-1.5">
          <div className="text-xs text-zinc-400">Typical Range</div>
          <div className="font-mono text-xl font-semibold tabular-nums text-white">
            {formatCompactInr(route.slot5LowInr)} –{" "}
            {formatCompactInr(route.slot5HighInr)}
          </div>
          <div className="text-[11px] text-zinc-500">
            Average {formatCompactInr(route.slot5TypicalInr)}
          </div>
        </div>

        <div className="p-5 space-y-1.5">
          <div className="text-xs text-zinc-400">All-Time Low</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-emerald-400">
            {lowPrice !== null ? formatCompactInr(lowPrice) : "—"}
          </div>
          <div className="text-[11px] text-zinc-500 tabular-nums">
            {lowAt ? formatIstDateTime12h(lowAt).split(",")[0] : "—"}
            {highPrice !== null
              ? ` · High ${formatCompactInr(highPrice)}`
              : ""}
          </div>
        </div>

        <div className="p-5 space-y-1.5">
          <div className="text-xs text-zinc-400">Price Verdict</div>
          <div
            className={`text-2xl font-semibold tracking-tight ${verdictColorClass}`}
          >
            {verdict.label}
          </div>
          <div className="text-[11px] text-zinc-500 leading-snug">
            {verdict.advice}
          </div>
        </div>
      </section>

      {/* 2-Column Main Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 rounded-2xl bg-[#0A0E15] border border-white/[0.08] p-5 flex flex-col">
          <div className="mb-3">
            <h2 className="text-sm font-semibold text-white">Price History</h2>
            <p className="text-xs text-zinc-400">
              Tracked fare changes over time in INR
            </p>
          </div>
          <div className="flex-1">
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

      {/* Deduplicated Price History Log */}
      <section className="rounded-2xl bg-[#0A0E15] border border-white/[0.08] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.07]">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Price History Log
            </h2>
            <p className="text-xs text-zinc-400">
              Cheapest fare snapshot recorded at each check for {route.origin} →{" "}
              {route.destination}
            </p>
          </div>
          <span className="text-xs tabular-nums text-zinc-500">
            {historyRows.length}{" "}
            {historyRows.length === 1 ? "snapshot" : "snapshots"}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-white/[0.06] bg-white/[0.015] text-[11px] font-medium text-zinc-500">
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
                    className="py-10 px-5 text-center text-zinc-400"
                  >
                    No fare changes recorded yet.
                  </td>
                </tr>
              ) : (
                visibleRows.map(({ iv, flightCount, isCurrent, deltaInr }) => (
                  <tr
                    key={iv.intervalId}
                    className="hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3.5 pl-5 pr-3 font-mono text-[11px] tabular-nums text-zinc-200 whitespace-nowrap">
                      {formatIstDateTime12h(iv.validFrom)}
                      {isCurrent && (
                        <span className="ml-2 rounded-full bg-emerald-500/12 border border-emerald-500/25 px-2 py-0.5 text-[10px] font-sans font-medium text-emerald-300">
                          Current
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono font-semibold tabular-nums text-white whitespace-nowrap">
                      {formatCompactInr(iv.priceInr)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-[11px] tabular-nums whitespace-nowrap">
                      {deltaInr === null || deltaInr === 0 ? (
                        <span className="text-zinc-500">—</span>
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
                    <td className="py-3.5 px-3 text-zinc-200 whitespace-nowrap">
                      <span>{iv.airlineName}</span>
                      {iv.flightNumbers && !iv.flightNumbers.endsWith("-FLT") && (
                        <span className="ml-1.5 font-mono text-[11px] text-zinc-500">
                          {iv.flightNumbers}
                        </span>
                      )}
                      {flightCount > 1 && (
                        <span className="ml-2 rounded-full bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-zinc-400">
                          +{flightCount - 1} more
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 pl-3 pr-5 text-right text-zinc-400 whitespace-nowrap">
                      {formatStopsCount(iv.stops)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {historyRows.length > 10 && (
          <div className="border-t border-white/[0.07] px-5 py-3 text-center">
            <button
              type="button"
              onClick={() => setShowAllRows((prev) => !prev)}
              className="text-xs font-medium text-[#00B8EE] hover:text-[#19C7FA] transition-colors"
            >
              {showAllRows
                ? "Show fewer snapshots"
                : `Show more (${historyRows.length - 10} older)`}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
