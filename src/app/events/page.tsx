"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  Bookmark,
  ChevronRight,
} from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";
import { usePersonalization } from "@/components/providers/PersonalizationProvider";
import { formatDuration } from "@/lib/format";
import { RevealOnScroll } from "@/components/ui/MotionPrimitives";
import type { AnomalyEvent, AnomalyType } from "@/lib/types";

type EventFilter = "DROPS" | "INCREASES" | "ALL";

function roundToMinuteKey(iso: string): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return iso;
  return String(Math.floor(ts / 60000));
}

function EventTypeBadge({ type }: { type: Exclude<AnomalyType, "NORMAL"> }) {
  const isDrop = type === "ERROR_FARE" || type === "GENUINE_DROP";
  if (type === "ERROR_FARE") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#E6C999]/35 bg-[#E6C999]/12 px-2.5 py-0.5 text-[11px] font-medium text-[#E6C999] whitespace-nowrap">
        <ArrowDownRight className="h-3 w-3" />
        Unusual Deal
      </span>
    );
  }
  if (isDrop) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#34D399]/25 bg-[#34D399]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#34D399] whitespace-nowrap">
        <ArrowDownRight className="h-3 w-3" />
        Price Drop
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#F07167]/25 bg-[#F07167]/12 px-2.5 py-0.5 text-[11px] font-medium text-[#F07167] whitespace-nowrap">
      <ArrowUpRight className="h-3 w-3" />
      Price Increase
    </span>
  );
}

export default function PriceDropsPage() {
  const { allAnomalies, routes, loadFullData, isLoadingFull } = useRoutes();
  const {
    hasPersonalWatchlist,
    isWatched,
    formatRouteFare,
    formatDateTime,
    timezoneShort,
  } = usePersonalization();
  const routeCurrencyById = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of routes) {
      map.set(r.routeId, String(r.currency || "INR").trim().toUpperCase());
    }
    return map;
  }, [routes]);
  const [filter, setFilter] = useState<EventFilter>("DROPS");
  const [watchlistOnly, setWatchlistOnly] = useState(false);

  useEffect(() => {
    void loadFullData();
  }, [loadFullData]);

  useEffect(() => {
    if (!hasPersonalWatchlist && watchlistOnly) {
      setWatchlistOnly(false);
    }
  }, [hasPersonalWatchlist, watchlistOnly]);

  const dedupedAnomalies = useMemo<AnomalyEvent[]>(() => {
    const seen = new Set<string>();
    const out: AnomalyEvent[] = [];
    for (const evt of allAnomalies) {
      if (watchlistOnly && !isWatched(evt.routeSlug)) continue;
      const key = `${evt.routeId}:${roundToMinuteKey(evt.startedAt)}:${evt.priceInr}:${evt.type}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(evt);
    }
    return out;
  }, [allAnomalies, watchlistOnly, isWatched]);

  const counts = useMemo(() => {
    const drops = dedupedAnomalies.filter(
      (a) => a.type === "ERROR_FARE" || a.type === "GENUINE_DROP"
    ).length;
    const bigDeals = dedupedAnomalies.filter(
      (a) => a.type === "ERROR_FARE"
    ).length;
    const increases = dedupedAnomalies.filter(
      (a) => a.type === "PEAK_SURGE" || a.type === "ADVANCE_ESCALATION"
    ).length;
    return { total: dedupedAnomalies.length, drops, bigDeals, increases };
  }, [dedupedAnomalies]);

  const filtered = useMemo(() => {
    return dedupedAnomalies.filter((evt) => {
      const isDrop = evt.type === "ERROR_FARE" || evt.type === "GENUINE_DROP";
      if (filter === "DROPS") return isDrop;
      if (filter === "INCREASES") return !isDrop;
      return true;
    });
  }, [dedupedAnomalies, filter]);

  return (
    <div className="space-y-7">
      <header className="relative rounded-3xl overflow-hidden border border-[#E8D6B3]/[0.10] p-6 sm:p-7 space-y-2">
        <img
          src="/images/night-city-lights.jpg"
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          fetchPriority="low"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
          className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-30"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(13,10,8,0.92) 0%, rgba(13,10,8,0.68) 65%, rgba(13,10,8,0.88) 100%)",
          }}
        />
        <div className="relative z-10 space-y-2">
          <h1 className="font-editorial text-4xl font-semibold text-[#F6F1E9]">
            Price Drops
          </h1>
          <p className="text-sm text-[#A89C8E]">
            Notable fare drops and price changes spotted across your watched
            routes.
          </p>
        </div>
      </header>

      {/* Slim 3-Metric Strip */}
      <div className="glass-panel rounded-2xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E8D6B3]/[0.09]">
        <div className="px-5 py-4 flex items-center justify-between sm:block">
          <div className="text-xs text-[#A89C8E]">Price Drops &amp; Deals</div>
          <div className="sm:mt-1 text-lg font-semibold tabular-nums text-[#34D399]">
            {counts.drops}
          </div>
        </div>
        <div className="px-5 py-4 flex items-center justify-between sm:block">
          <div className="text-xs text-[#A89C8E]">Unusual Deals</div>
          <div className="sm:mt-1 text-lg font-semibold tabular-nums text-[#E6C999]">
            {counts.bigDeals}
          </div>
        </div>
        <div className="px-5 py-4 flex items-center justify-between sm:block">
          <div className="text-xs text-[#A89C8E]">Price Increases</div>
          <div className="sm:mt-1 text-lg font-semibold tabular-nums text-[#F07167]">
            {counts.increases}
          </div>
        </div>
      </div>

      {/* Smoked-Bronze Filter Pills + Personal Watchlist Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 rounded-xl sm:rounded-full bg-[#19130E] border border-[#E8D6B3]/[0.10] p-1 w-full sm:w-auto">
          {(
            [
              { key: "DROPS", short: `Drops (${counts.drops})`, full: `Drops & Deals (${counts.drops})` },
              { key: "INCREASES", short: `Rises (${counts.increases})`, full: `Increases (${counts.increases})` },
              { key: "ALL", short: `All (${counts.total})`, full: `All Changes (${counts.total})` },
            ] as const
          ).map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setFilter(opt.key)}
              className={`rounded-lg sm:rounded-full px-2 sm:px-4 py-1.5 text-[11px] sm:text-xs font-medium whitespace-nowrap text-center transition-colors ${
                filter === opt.key
                  ? "bg-[#2B221A] text-[#F6F1E9] border border-[#E8D6B3]/[0.14]"
                  : "text-[#A89C8E] border border-transparent hover:text-[#F6F1E9]"
              }`}
            >
              <span className="sm:hidden">{opt.short}</span>
              <span className="hidden sm:inline">{opt.full}</span>
            </button>
          ))}
        </div>

        {hasPersonalWatchlist && (
          <button
            type="button"
            onClick={() => setWatchlistOnly((prev) => !prev)}
            aria-pressed={watchlistOnly}
            className={`self-start sm:self-auto inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              watchlistOnly
                ? "border-[#E6C999]/45 bg-[#2B221A] text-[#E6C999]"
                : "border-[#E8D6B3]/[0.12] bg-[#19130E] text-[#A89C8E] hover:text-[#F6F1E9]"
            }`}
          >
            <Bookmark
              className={`h-3.5 w-3.5 ${
                watchlistOnly ? "fill-[#E6C999] text-[#E6C999]" : ""
              }`}
            />
            <span>My Watchlist</span>
          </button>
        )}
      </div>

      {/* Feed Table (Desktop) + Crisp Summary Cards (Mobile) */}
      <RevealOnScroll>
        <section className="glass-panel rounded-2xl overflow-hidden">
          {isLoadingFull && filtered.length === 0 ? (
            <div className="p-5 space-y-3">
              {[0, 1, 2, 3].map((k) => (
                <div
                  key={k}
                  className="shimmer-bar h-12 w-full rounded-xl"
                />
              ))}
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[740px]">
                  <thead>
                    <tr className="border-b border-[#E8D6B3]/[0.08] bg-[#19130E]/60 text-[11px] font-medium text-[#A89C8E]">
                      <th className="py-3 pl-5 pr-3">Change</th>
                      <th className="py-3 px-3">Route</th>
                      <th className="py-3 px-3">Spotted ({timezoneShort})</th>
                      <th className="py-3 px-3">Lasted</th>
                      <th className="py-3 px-3">Airline</th>
                      <th className="py-3 px-3 text-right">Fare</th>
                      <th className="py-3 px-3 text-right">vs Average</th>
                      <th className="py-3 pl-3 pr-5 text-right" aria-label="View" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8D6B3]/[0.07] text-xs">
                    {filtered.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="py-14 px-5 text-center space-y-2"
                        >
                          <p className="text-[#F6F1E9] font-medium">
                            No drops in this view yet.
                          </p>
                          <p className="text-xs text-[#74685C]">
                            Try switching to{" "}
                            <button
                              type="button"
                              onClick={() => setFilter("ALL")}
                              className="text-[#E6C999] hover:underline"
                            >
                              All Changes
                            </button>{" "}
                            to inspect every fare movement.
                          </p>
                        </td>
                      </tr>
                    ) : (
                      filtered.map((evt) => {
                        const pct = evt.pctVsTypical;
                        const lastedText =
                          evt.endedAt === null
                            ? "Active"
                            : evt.durationOpenMin < 5
                              ? "Snapshot"
                              : formatDuration(evt.durationOpenMin);

                        return (
                          <tr
                            key={evt.eventId}
                            className="hover:bg-[#1E1712] transition-colors"
                          >
                            <td className="py-3.5 pl-5 pr-3 whitespace-nowrap">
                              <EventTypeBadge type={evt.type} />
                            </td>
                            <td className="py-3.5 px-3 whitespace-nowrap">
                              <Link
                                href={`/route/${evt.routeSlug}`}
                                className="font-semibold text-[#F6F1E9] hover:text-[#E6C999] transition-colors"
                              >
                                {evt.routePair.replace("-", " → ")}
                              </Link>
                            </td>
                            <td className="py-3.5 px-3 text-[11px] tabular-nums text-[#A89C8E] whitespace-nowrap">
                              {formatDateTime(evt.startedAt)}
                            </td>
                            <td className="py-3.5 px-3 text-[11px] tabular-nums text-[#A89C8E] whitespace-nowrap">
                              {lastedText}
                            </td>
                            <td className="py-3.5 px-3 text-[#F6F1E9] whitespace-nowrap">
                              {evt.airlineName}
                            </td>
                            <td className="py-3.5 px-3 text-right font-semibold tabular-nums text-[#F6F1E9] whitespace-nowrap">
                              {formatRouteFare(evt.priceInr, routeCurrencyById.get(evt.routeId) ?? "INR")}
                            </td>
                            <td className="py-3.5 px-3 text-right text-[11px] tabular-nums whitespace-nowrap">
                              <span
                                className={
                                  pct <= -5
                                    ? "text-[#34D399]"
                                    : pct >= 5
                                      ? "text-[#F07167]"
                                      : "text-[#A89C8E]"
                                }
                              >
                                {pct > 0
                                  ? `+${pct.toFixed(0)}%`
                                  : `${pct.toFixed(0)}%`}
                              </span>
                            </td>
                            <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                              <Link
                                href={`/route/${evt.routeSlug}`}
                                className="inline-flex items-center gap-0.5 text-xs font-medium text-[#E6C999] hover:text-[#F3E1BF]"
                              >
                                View
                                <ChevronRight className="h-3.5 w-3.5" />
                              </Link>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden divide-y divide-[#E8D6B3]/[0.07]">
                {filtered.length === 0 ? (
                  <div className="py-12 px-5 text-center space-y-2">
                    <p className="text-xs text-[#F6F1E9] font-medium">
                      No drops in this view yet.
                    </p>
                    <button
                      type="button"
                      onClick={() => setFilter("ALL")}
                      className="text-xs text-[#E6C999] hover:underline"
                    >
                      Show All Changes
                    </button>
                  </div>
                ) : (
                  filtered.map((evt) => {
                    const pct = evt.pctVsTypical;
                    return (
                      <Link
                        key={evt.eventId}
                        href={`/route/${evt.routeSlug}`}
                        className="block p-4 hover:bg-[#1E1712] transition-colors space-y-2"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            <EventTypeBadge type={evt.type} />
                            <div className="text-sm font-semibold text-[#F6F1E9]">
                              {evt.routePair.replace("-", " → ")}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-base font-semibold tabular-nums text-[#F6F1E9]">
                              {formatRouteFare(evt.priceInr, routeCurrencyById.get(evt.routeId) ?? "INR")}
                            </div>
                            <div
                              className={`text-[11px] font-medium tabular-nums ${
                                pct <= -5
                                  ? "text-[#34D399]"
                                  : pct >= 5
                                    ? "text-[#F07167]"
                                    : "text-[#A89C8E]"
                              }`}
                            >
                              {pct > 0
                                ? `+${pct.toFixed(0)}%`
                                : `${pct.toFixed(0)}%`}{" "}
                              vs avg
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-[#A89C8E]">
                          <span>
                            {evt.airlineName} ·{" "}
                            {formatDateTime(evt.startedAt).replace(
                              ` ${timezoneShort}`,
                              ""
                            )}
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-[#E6C999] font-medium">
                            View
                            <ChevronRight className="h-3.5 w-3.5" />
                          </span>
                        </div>
                      </Link>
                    );
                  })
                )}
              </div>
            </>
          )}
        </section>
      </RevealOnScroll>
    </div>
  );
}
