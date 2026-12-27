"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Copy,
  ExternalLink,
} from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";
import { usePersonalization } from "@/components/providers/PersonalizationProvider";
import { RouteAlertSubscribeCard } from "@/components/routes/RouteAlertSubscribeCard";
import { DailyFlightsList } from "@/components/routes/DailyFlightsList";
import type { TimeSlot, TimeWindow } from "@/lib/flights";

const PriceStepChart = dynamic(
  () =>
    import("@/components/charts/PriceStepChart").then((m) => m.PriceStepChart),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[360px] rounded-xl border border-[#E8D6B3]/[0.08] bg-[#120D0A]/70 flex items-center justify-center text-xs text-[#74685C]">
        Loading price history chart…
      </div>
    ),
  }
);
import {
  AnimatedCurrency,
  RevealOnScroll,
} from "@/components/ui/MotionPrimitives";
import { getAirportCityName } from "@/lib/airports";
import {
  formatNativePrice,
  getCountryDisplayName,
} from "@/lib/regions";
import {
  buildGoogleFlightsUrl,
  computePriceVerdict,
  formatDisplayDate,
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
    loadRouteDetail,
    loadedDetailSlugs,
    hasFullIntervals,
    isHydrating,
    referenceNowIso,
  } = useRoutes();
  const {
    country,
    currency,
    timezoneShort,
    formatRouteFare,
    formatDateTime,
    isWatched,
    toggleWatch,
    getPersonalTarget,
  } = usePersonalization();

  useEffect(() => {
    if (slug) {
      void loadRouteDetail(slug, false, country);
    }
  }, [slug, country, loadRouteDetail]);

  const [showAllRows, setShowAllRows] = useState(false);
  const [copied, setCopied] = useState(false);
  const [alertWindowReq, setAlertWindowReq] = useState<{
    window: TimeWindow;
    seq: number;
  } | null>(null);

  const handleAlertForWindow = (slot: TimeSlot) => {
    setAlertWindowReq((prev) => ({
      window: slot,
      seq: (prev?.seq ?? 0) + 1,
    }));
    const card = document.getElementById("price-alert-card");
    if (card) {
      card.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    window.setTimeout(() => {
      document.getElementById("sub-email")?.focus({ preventScroll: true });
    }, 350);
  };

  const handleCopyLink = () => {
    try {
      void navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const route = getRouteBySlug(slug);
  const isDetailReady =
    hasFullIntervals || loadedDetailSlugs.has(slug.trim().toLowerCase());
  const intervals = useMemo(
    () => (route ? intervalsByRouteId.get(route.routeId) ?? [] : []),
    [route, intervalsByRouteId]
  );
  const metrics = route ? metricsByRouteId.get(route.routeId) : undefined;

  const historyRows = useMemo<DeduplicatedHistoryRow[]>(() => {
    const groups = new Map<string, PriceInterval[]>();
    for (const iv of intervals) {
      const key = roundToMinuteKey(iv.validFrom);
      const list = groups.get(key);
      if (list) list.push(iv);
      else groups.set(key, [iv]);
    }

    const picked: Array<{
      iv: PriceInterval;
      flightCount: number;
      hasActive: boolean;
    }> = [];
    for (const list of groups.values()) {
      let cheapest = list[0];
      let hasActive = false;
      for (const item of list) {
        if (item.validTo === null) hasActive = true;
        const itemP = item.priceLocal ?? item.priceInr;
        const chP = cheapest.priceLocal ?? cheapest.priceInr;
        if (
          itemP < chP ||
          (itemP === chP &&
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
      const curP = entry.iv.priceLocal ?? entry.iv.priceInr;
      const prevP = prev ? (prev.iv.priceLocal ?? prev.iv.priceInr) : null;
      const deltaInr = prevP !== null ? curP - prevP : null;
      return {
        iv: entry.iv,
        flightCount: entry.flightCount,
        isCurrent: idx === currentIdx,
        deltaInr,
      };
    });
  }, [intervals]);

  if (!route || !metrics) {
    if (isHydrating) {
      return (
        <div className="space-y-6">
          <div className="glass-panel rounded-3xl p-6 sm:p-7 space-y-3">
            <div className="shimmer-bar h-4 w-24 rounded-full" />
            <div className="shimmer-bar h-10 w-56 rounded-xl" />
            <div className="shimmer-bar h-4 w-72 rounded-lg" />
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((k) => (
              <div key={k} className="glass-panel rounded-2xl p-5 space-y-2">
                <div className="shimmer-bar h-3 w-20 rounded" />
                <div className="shimmer-bar h-7 w-28 rounded-lg" />
              </div>
            ))}
          </div>
        </div>
      );
    }
    return (
      <div className="glass-panel rounded-2xl p-10 text-center space-y-4">
        <h1 className="font-editorial text-2xl font-semibold text-[#F6F1E9]">
          Route not found
        </h1>
        <p className="text-xs text-[#A89C8E]">
          We couldn&apos;t find a tracked route matching{" "}
          <span className="text-[#E6C999]">{slug}</span>.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full border border-[#E8D6B3]/18 bg-[#221B15] px-4 py-2 text-xs font-medium text-[#F6F1E9] hover:border-[#E8D6B3]/35 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Routes
        </Link>
      </div>
    );
  }

  const best = metrics.currentBestInterval;
  const originCity = getAirportCityName(route.origin);
  const destCity = getAirportCityName(route.destination);
  const routeCurrency = String(route.currency || "INR").trim().toUpperCase() || "INR";
  const routeCountryName = getCountryDisplayName(route.posCountry || "IN");
  const isCrossRegionConverted = routeCurrency !== currency;
  const currentLocal =
    route.currentPriceLocal ??
    best?.priceLocal ??
    metrics.currentPriceInr;
  const typicalLowLocal = route.slot5LowLocal ?? route.slot5LowInr;
  const typicalHighLocal = route.slot5HighLocal ?? route.slot5HighInr;
  const typicalMidLocal = route.slot5TypicalLocal ?? route.slot5TypicalInr;

  const googleFlightsUrl = buildGoogleFlightsUrl(
    route.origin,
    route.destination,
    route.departDate,
    route.stopsBucket,
    routeCurrency,
    route.posCountry || "IN"
  );

  const verdict = computePriceVerdict(
    currentLocal,
    typicalLowLocal,
    typicalHighLocal
  );

  const lowPrice =
    route.historicalLowLocal ??
    route.historicalLowInr ??
    metrics.lowestWindow?.priceInr ??
    null;
  const lowAt = route.historicalLowAt ?? metrics.lowestWindow?.startedAt ?? null;
  const highPrice = route.historicalHighLocal ?? route.historicalHighInr ?? null;

  const cabinLabel =
    route.cabin === "PREMIUM_ECONOMY"
      ? "Premium Economy"
      : route.cabin === "BUSINESS"
        ? "Business"
        : "Economy";

  const visibleRows = showAllRows ? historyRows : historyRows.slice(0, 10);
  const watching = isWatched(route.slug);
  const personalTarget = getPersonalTarget(route.slug);

  const verdictColorClass =
    verdict.tone === "emerald"
      ? "text-[#34D399]"
      : verdict.tone === "rose"
        ? "text-[#F07167]"
        : "text-[#E6C999]";

  return (
    <div className="space-y-7">
      {/* Crisp Editorial Header with Subtle Wing Horizon Backdrop */}
      <header className="relative rounded-3xl overflow-hidden border border-[#E8D6B3]/[0.10] p-6 sm:p-7 space-y-3">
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
          className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(13,10,8,0.92) 0%, rgba(13,10,8,0.68) 60%, rgba(13,10,8,0.85) 100%)",
          }}
        />
        <div className="relative z-10 space-y-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-[#A89C8E] hover:text-[#F6F1E9] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Routes
          </Link>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="font-editorial flex items-center gap-2.5 text-4xl font-semibold tracking-tight text-[#F6F1E9]">
                  <span>{route.origin}</span>
                  <ArrowRight className="h-5 w-5 text-[#E6C999]" />
                  <span>{route.destination}</span>
                </h1>
                <span className="rounded-full border border-[#E8D6B3]/[0.16] bg-[#221B15]/90 px-3 py-0.5 text-[11px] font-medium text-[#E6C999]">
                  {formatStopsLabel(route.stopsBucket)} · {cabinLabel}
                </span>
              </div>
              <p className="text-sm text-[#A89C8E]">
                {originCity} to {destCity} · Departs{" "}
                {formatDisplayDate(route.departDate)}
                {personalTarget !== null && (
                  <span className="ml-2 inline-flex items-center rounded-full border border-[#E6C999]/30 bg-[#E6C999]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#E6C999] tabular-nums">
                    Your target: {formatRouteFare(personalTarget, routeCurrency)}
                  </span>
                )}
              </p>
              {isCrossRegionConverted && (
                <p className="inline-flex items-center rounded-full border border-[#E8D6B3]/[0.14] bg-[#19130E]/85 px-2.5 py-0.5 text-[11px] font-medium text-[#E6C999]">
                  Tracked in {routeCountryName} ({routeCurrency}) · Converted to {currency}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto shrink-0">
              <button
                type="button"
                onClick={() => toggleWatch(route.slug)}
                aria-pressed={watching}
                className={`inline-flex items-center gap-1.5 h-10 rounded-full border px-4 text-xs font-medium transition-colors ${
                  watching
                    ? "border-[#E6C999]/45 bg-[#2B221A] text-[#E6C999]"
                    : "border-[#E8D6B3]/18 bg-[#19130E]/90 hover:border-[#E8D6B3]/35 text-[#F6F1E9]"
                }`}
              >
                <Bookmark
                  className={`h-3.5 w-3.5 ${
                    watching ? "fill-[#E6C999] text-[#E6C999]" : "text-[#A89C8E]"
                  }`}
                />
                <span>{watching ? "Watching" : "Watch Route"}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 h-10 rounded-full border border-[#E8D6B3]/18 bg-[#19130E]/90 hover:border-[#E8D6B3]/35 px-4 text-xs font-medium text-[#F6F1E9] transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#E6C999]" />
                    <span className="text-[#E6C999]">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-[#A89C8E]" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>

              <a
                href={googleFlightsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-champagne inline-flex items-center justify-center gap-2 h-10 rounded-full px-5 text-xs font-semibold shrink-0"
              >
                Book on Google Flights
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      </header>

      {/* Bulletproof 2x2 / 1x4 Hairline Stat Strip */}
      <section className="anim-rise anim-delay-1 rounded-2xl border border-[#E8D6B3]/[0.11] overflow-hidden grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E8D6B3]/[0.09]">
        <div className="bg-[#15100C] p-4 sm:p-5 space-y-1.5">
          <div className="text-xs text-[#A89C8E]">Current Fare</div>
          <div className="text-xl sm:text-2xl font-semibold text-[#F6F1E9] tabular-nums">
            <AnimatedCurrency value={currentLocal} sourceCurrency={routeCurrency} />
          </div>
          <div className="text-[11px] text-[#74685C] leading-snug">
            <div>
              {best?.airlineName ?? "—"}
              {best?.flightNumbers ? ` ${best.flightNumbers}` : ""}
            </div>
            {route.lastCheckedAt && (
              <div className="tabular-nums whitespace-nowrap">
                {formatDateTime(route.lastCheckedAt)}
              </div>
            )}
          </div>
        </div>

        <div className="bg-[#15100C] p-4 sm:p-5 space-y-1.5">
          <div className="text-xs text-[#A89C8E]">Typical Range</div>
          <div className="text-lg sm:text-xl font-semibold tabular-nums text-[#F6F1E9] leading-snug">
            {formatRouteFare(typicalLowLocal, routeCurrency)} –{" "}
            {formatRouteFare(typicalHighLocal, routeCurrency)}
          </div>
          <div className="text-[11px] text-[#74685C]">
            Average {formatRouteFare(typicalMidLocal, routeCurrency)}
          </div>
        </div>

        <div className="bg-[#15100C] p-4 sm:p-5 space-y-1.5">
          <div className="text-xs text-[#A89C8E]">All-Time Low</div>
          <div className="text-xl sm:text-2xl font-semibold text-[#34D399] tabular-nums">
            {lowPrice !== null ? (
              <AnimatedCurrency value={lowPrice} sourceCurrency={routeCurrency} />
            ) : (
              "—"
            )}
          </div>
          <div className="text-[11px] text-[#74685C] tabular-nums leading-snug">
            {lowAt ? formatDateTime(lowAt).split(",")[0] : "—"}
            {highPrice !== null
              ? ` · High ${formatRouteFare(highPrice, routeCurrency)}`
              : ""}
          </div>
        </div>

        <div className="bg-[#15100C] p-4 sm:p-5 space-y-1.5">
          <div className="text-xs text-[#A89C8E]">Price Verdict</div>
          <div
            className={`font-editorial text-xl sm:text-2xl font-semibold ${verdictColorClass}`}
          >
            {verdict.label}
          </div>
          <div className="text-[11px] text-[#74685C] leading-snug">
            {verdict.advice}
          </div>
        </div>
      </section>

      {/* 2-Column Main Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 glass-panel rounded-2xl p-5 flex flex-col">
          <div className="mb-3">
            <h2 className="font-editorial text-xl font-semibold text-[#F6F1E9]">
              Price History
            </h2>
            <p className="text-xs text-[#A89C8E]">
              Tracked fare changes over time in {currency}
              {isCrossRegionConverted && (
                <span className="ml-1.5 text-[#74685C]">
                  · Tracked in {routeCountryName} ({routeCurrency}), converted from{" "}
                  {formatNativePrice(currentLocal, routeCurrency)}
                </span>
              )}
            </p>
          </div>
          <div className="flex-1">
            {!isDetailReady && intervals.length === 0 ? (
              <div className="w-full h-[320px] sm:h-[360px] rounded-xl border border-[#E8D6B3]/[0.08] bg-[#120D0A]/70 flex items-center justify-center text-xs text-[#A89C8E]">
                Loading full price history...
              </div>
            ) : (
              <PriceStepChart
                route={route}
                intervals={intervals}
                anomalies={metrics.anomalies}
                referenceNowIso={referenceNowIso}
              />
            )}
          </div>
        </div>

        <div className="lg:col-span-4">
          <RouteAlertSubscribeCard
            routeId={route.routeId}
            routeSlug={route.slug}
            origin={route.origin}
            destination={route.destination}
            routeCurrency={routeCurrency}
            selectedTimeWindow={alertWindowReq}
          />
        </div>
      </section>

      {/* Full Daily Flights Schedule & Time-Slot Filters */}
      <RevealOnScroll>
        {!isDetailReady && (route.latestFlights?.length ?? 0) === 0 ? (
          <section className="glass-panel rounded-2xl p-5 space-y-3">
            <div className="shimmer-bar h-5 w-48 rounded-lg" />
            <div className="shimmer-bar h-14 w-full rounded-xl" />
            <div className="shimmer-bar h-14 w-full rounded-xl" />
          </section>
        ) : (
          <DailyFlightsList
            origin={route.origin}
            destination={route.destination}
            departDate={route.departDate}
            routeCurrency={routeCurrency}
            flights={route.latestFlights ?? []}
            updatedAt={route.latestFlightsUpdatedAt}
            fallbackIntervals={intervals}
            onAlertForWindow={handleAlertForWindow}
          />
        )}
      </RevealOnScroll>

      {/* Deduplicated Price History Log */}
      <RevealOnScroll>
        <section className="glass-panel rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E8D6B3]/[0.09]">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[#F6F1E9]">
              Price History Log
            </h2>
            <p className="text-xs text-[#A89C8E]">
              Cheapest fare snapshot recorded at each check for {route.origin} →{" "}
              {route.destination}
            </p>
          </div>
          <span className="text-xs tabular-nums text-[#74685C]">
            {historyRows.length}{" "}
            {historyRows.length === 1 ? "snapshot" : "snapshots"}
          </span>
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-[#E8D6B3]/[0.08] bg-[#19130E]/60 text-[11px] font-medium text-[#A89C8E]">
                <th className="py-3 pl-5 pr-3">
                  Date &amp; Time ({timezoneShort})
                </th>
                <th className="py-3 px-3 text-right">Fare</th>
                <th className="py-3 px-3 text-right">Change</th>
                <th className="py-3 px-3">Airline</th>
                <th className="py-3 pl-3 pr-5 text-right">Stops</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8D6B3]/[0.07] text-xs">
              {visibleRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-10 px-5 text-center text-[#A89C8E]"
                  >
                    No fare changes recorded yet.
                  </td>
                </tr>
              ) : (
                visibleRows.map(({ iv, flightCount, isCurrent, deltaInr }) => (
                  <tr
                    key={iv.intervalId}
                    className="hover:bg-[#1E1712] transition-colors"
                  >
                    <td className="py-3.5 pl-5 pr-3 text-[11px] tabular-nums text-[#F6F1E9] whitespace-nowrap">
                      {formatDateTime(iv.validFrom)}
                      {isCurrent && (
                        <span className="ml-2 rounded-full bg-[#34D399]/12 border border-[#34D399]/25 px-2 py-0.5 text-[10px] font-medium text-[#34D399]">
                          Current
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right font-semibold tabular-nums text-[#F6F1E9] whitespace-nowrap">
                      {formatRouteFare(iv.priceLocal ?? iv.priceInr, iv.currency ?? routeCurrency)}
                    </td>
                    <td className="py-3.5 px-3 text-right text-[11px] tabular-nums whitespace-nowrap">
                      {deltaInr === null || deltaInr === 0 ? (
                        <span className="text-[#74685C]">—</span>
                      ) : deltaInr < 0 ? (
                        <span className="text-[#34D399]">
                          -{formatRouteFare(Math.abs(deltaInr), iv.currency ?? routeCurrency)}
                        </span>
                      ) : (
                        <span className="text-[#F07167]">
                          +{formatRouteFare(deltaInr, iv.currency ?? routeCurrency)}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-[#F6F1E9] whitespace-nowrap">
                      <span>{iv.airlineName}</span>
                      {iv.flightNumbers && !iv.flightNumbers.endsWith("-FLT") && (
                        <span className="ml-1.5 text-[11px] text-[#74685C]">
                          {iv.flightNumbers}
                        </span>
                      )}
                      {flightCount > 1 && (
                        <span className="ml-2 rounded-full bg-[#221B15] border border-[#E8D6B3]/[0.10] px-1.5 py-0.5 text-[10px] text-[#A89C8E]">
                          +{flightCount - 1} more
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 pl-3 pr-5 text-right text-[#A89C8E] whitespace-nowrap">
                      {formatStopsCount(iv.stops)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile History Cards */}
        <div className="md:hidden divide-y divide-[#E8D6B3]/[0.07]">
          {visibleRows.length === 0 ? (
            <p className="py-10 px-5 text-center text-xs text-[#A89C8E]">
              No fare changes recorded yet.
            </p>
          ) : (
            visibleRows.map(({ iv, flightCount, isCurrent, deltaInr }) => (
              <div key={iv.intervalId} className="p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[11px] tabular-nums text-[#F6F1E9] whitespace-nowrap">
                      {formatDateTime(iv.validFrom).replace(
                        ` ${timezoneShort}`,
                        ""
                      )}
                    </span>
                    {isCurrent && (
                      <span className="rounded-full bg-[#34D399]/12 border border-[#34D399]/25 px-2 py-0.5 text-[10px] font-medium text-[#34D399]">
                        Current
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {deltaInr !== null && deltaInr !== 0 && (
                      <span
                        className={`text-[10px] font-medium tabular-nums ${
                          deltaInr < 0 ? "text-[#34D399]" : "text-[#F07167]"
                        }`}
                      >
                        {deltaInr < 0 ? "-" : "+"}
                        {formatRouteFare(Math.abs(deltaInr), iv.currency ?? routeCurrency)}
                      </span>
                    )}
                    <span className="text-sm font-semibold tabular-nums text-[#F6F1E9]">
                      {formatRouteFare(iv.priceLocal ?? iv.priceInr, iv.currency ?? routeCurrency)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#A89C8E]">
                  <span className="truncate">
                    {iv.airlineName}
                    {iv.flightNumbers && !iv.flightNumbers.endsWith("-FLT")
                      ? ` ${iv.flightNumbers}`
                      : ""}
                    {flightCount > 1 ? ` · +${flightCount - 1} more` : ""}
                  </span>
                  <span className="shrink-0">{formatStopsCount(iv.stops)}</span>
                </div>
              </div>
            ))
          )}
        </div>

        {historyRows.length > 10 && (
          <div className="border-t border-[#E8D6B3]/[0.08] px-5 py-3 text-center">
            <button
              type="button"
              onClick={() => setShowAllRows((prev) => !prev)}
              className="text-xs font-medium text-[#E6C999] hover:text-[#F3E1BF] transition-colors"
            >
              {showAllRows
                ? "Show fewer snapshots"
                : `Show more (${historyRows.length - 10} older)`}
            </button>
          </div>
        )}
      </section>
      </RevealOnScroll>
    </div>
  );
}
