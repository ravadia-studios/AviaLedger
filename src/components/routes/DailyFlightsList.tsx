"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight, Bell, Clock, Plane } from "lucide-react";
import { usePersonalization } from "@/components/providers/PersonalizationProvider";
import {
  TIME_SLOTS,
  TIME_WINDOW_META,
  formatDurationMin,
  parseTimeToMinutes,
  type DailyFlightOption,
  type TimeSlot,
  type TimeWindow,
} from "@/lib/flights";
import { formatDisplayDate, formatStopsCount } from "@/lib/format";
import type { PriceInterval } from "@/lib/types";

type SortMode = "cheapest" | "earliest" | "fastest";

interface DailyFlightsListProps {
  origin: string;
  destination: string;
  departDate: string;
  routeCurrency?: string;
  flights: DailyFlightOption[];
  updatedAt?: string | null;
  fallbackIntervals: PriceInterval[];
  onAlertForWindow: (window: TimeSlot) => void;
}

export function DailyFlightsList({
  origin,
  destination,
  departDate,
  routeCurrency = "INR",
  flights,
  updatedAt,
  fallbackIntervals,
  onAlertForWindow,
}: DailyFlightsListProps) {
  const { formatRouteFare, formatDateTime } = usePersonalization();
  const [activeSlot, setActiveSlot] = useState<TimeWindow>("ANY");
  const [nonstopOnly, setNonstopOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortMode>("cheapest");

  const getFlightLocal = (f: DailyFlightOption) => f.priceLocal ?? f.priceInr;
  const getFlightCurrency = (f: DailyFlightOption) => f.currency ?? routeCurrency;

  const formattedDate = formatDisplayDate(departDate);

  // Active tracked fallback rows from price_intervals (used cleanly before next poll populates latest_flights)
  const fallbackOptions = useMemo(() => {
    const active = fallbackIntervals.filter((iv) => iv.validTo === null);
    const source = active.length > 0 ? active : fallbackIntervals.slice(0, 3);
    const sorted = [...source].sort(
      (a, b) => (a.priceLocal ?? a.priceInr) - (b.priceLocal ?? b.priceInr)
    );
    const seen = new Set<string>();
    const unique: PriceInterval[] = [];
    for (const iv of sorted) {
      const p = iv.priceLocal ?? iv.priceInr;
      const k = `${iv.airlineCode}-${iv.flightNumbers}-${iv.stops}-${p}`;
      if (seen.has(k)) continue;
      seen.add(k);
      unique.push(iv);
      if (unique.length >= 3) break;
    }
    return unique;
  }, [fallbackIntervals]);

  // Compute counts & starting fares per time slot (respecting Nonstop toggle)
  const slotStats = useMemo(() => {
    const base = nonstopOnly ? flights.filter((f) => f.stops === 0) : flights;
    const stats: Record<TimeWindow, { count: number; minPrice: number | null }> = {
      ANY: { count: base.length, minPrice: null },
      MORNING: { count: 0, minPrice: null },
      AFTERNOON: { count: 0, minPrice: null },
      EVENING: { count: 0, minPrice: null },
      NIGHT: { count: 0, minPrice: null },
    };

    for (const f of base) {
      const fp = f.priceLocal ?? f.priceInr;
      if (stats.ANY.minPrice === null || fp < stats.ANY.minPrice) {
        stats.ANY.minPrice = fp;
      }
      const bucket = stats[f.timeSlot];
      bucket.count += 1;
      if (bucket.minPrice === null || fp < bucket.minPrice) {
        bucket.minPrice = fp;
      }
    }
    return stats;
  }, [flights, nonstopOnly]);

  const filteredFlights = useMemo(() => {
    let list = flights;
    if (nonstopOnly) list = list.filter((f) => f.stops === 0);
    if (activeSlot !== "ANY") list = list.filter((f) => f.timeSlot === activeSlot);
    const copy = [...list];
    if (sortBy === "earliest") {
      copy.sort(
        (a, b) =>
          parseTimeToMinutes(a.departureTime) -
            parseTimeToMinutes(b.departureTime) ||
          (a.priceLocal ?? a.priceInr) - (b.priceLocal ?? b.priceInr)
      );
    } else if (sortBy === "fastest") {
      copy.sort(
        (a, b) =>
          (a.durationMin || 9999) - (b.durationMin || 9999) ||
          (a.priceLocal ?? a.priceInr) - (b.priceLocal ?? b.priceInr)
      );
    } else {
      copy.sort(
        (a, b) =>
          (a.priceLocal ?? a.priceInr) - (b.priceLocal ?? b.priceInr) ||
          a.stops - b.stops ||
          a.durationMin - b.durationMin
      );
    }
    return copy;
  }, [flights, nonstopOnly, activeSlot, sortBy]);

  const overallLowestPrice = useMemo(() => {
    if (filteredFlights.length === 0) return null;
    return Math.min(...filteredFlights.map((f) => f.priceLocal ?? f.priceInr));
  }, [filteredFlights]);

  return (
    <section className="glass-panel rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-4 border-b border-[#E8D6B3]/[0.09]">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-editorial text-xl font-semibold text-[#F6F1E9]">
              Flights on {formattedDate}
            </h2>
            {flights.length > 0 && (
              <span className="rounded-full border border-[#E6C999]/25 bg-[#E6C999]/10 px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-[#E6C999]">
                {flights.length} {flights.length === 1 ? "flight" : "flights"} found
              </span>
            )}
          </div>
          <p className="text-xs text-[#A89C8E]">
            {origin} → {destination} · Local airport times
            {updatedAt ? ` · Updated ${formatDateTime(updatedAt)}` : ""}
          </p>
        </div>
      </div>

      {/* Pre-poll Graceful Fallback */}
      {flights.length === 0 ? (
        <div className="p-5 space-y-4">
          <div className="rounded-xl border border-[#E6C999]/18 bg-[#19130E]/70 px-4 py-3 text-xs text-[#A89C8E] flex items-start gap-2.5">
            <Clock className="h-4 w-4 text-[#E6C999] shrink-0 mt-0.5" />
            <span>
              Full daily flight schedules and departure times will appear after
              the next automatic fare check. Below are the lowest tracked
              options right now.
            </span>
          </div>

          {fallbackOptions.length > 0 && (
            <div className="divide-y divide-[#E8D6B3]/[0.07] rounded-xl border border-[#E8D6B3]/[0.09] bg-[#120D0A]/60 overflow-hidden">
              {fallbackOptions.map((iv, idx) => (
                <div
                  key={iv.intervalId}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E6C999]/15 bg-[#1B1510] text-[#E6C999] shrink-0">
                      <Plane className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#F6F1E9]">
                          {iv.airlineName}
                        </span>
                        {iv.flightNumbers &&
                          !iv.flightNumbers.endsWith("-FLT") && (
                            <span className="text-[11px] text-[#A89C8E]">
                              {iv.flightNumbers}
                            </span>
                          )}
                        {idx === 0 && (
                          <span className="rounded-full bg-[#34D399]/12 border border-[#34D399]/25 px-2 py-0.5 text-[10px] font-medium text-[#34D399]">
                            Lowest fare
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#74685C] mt-0.5">
                        {formatStopsCount(iv.stops)}
                        {iv.durationMin > 0
                          ? ` · ${formatDurationMin(iv.durationMin)}`
                          : ""}
                      </div>
                    </div>
                  </div>
                  <div className="text-sm font-semibold tabular-nums text-[#F6F1E9] shrink-0">
                    {formatRouteFare(iv.priceLocal ?? iv.priceInr, iv.currency ?? routeCurrency)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="p-5 space-y-4">
          {/* Time-of-day filter pills (scroll-safe on mobile, zero overflow) */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
            {(["ANY", ...TIME_SLOTS] as TimeWindow[]).map((win) => {
              const meta = TIME_WINDOW_META[win];
              const stat = slotStats[win];
              const active = activeSlot === win;
              const label =
                win === "ANY" ? "All" : `${meta.label} (${meta.shortRange})`;
              return (
                <button
                  key={win}
                  type="button"
                  onClick={() => setActiveSlot(win)}
                  className={`shrink-0 rounded-xl border px-3 py-2 text-left transition-colors whitespace-nowrap ${
                    active
                      ? "border-[#E6C999]/60 bg-[#E6C999] text-[#0D0A08]"
                      : "border-[#E8D6B3]/[0.12] bg-[#19130E] text-[#F6F1E9] hover:border-[#E6C999]/35"
                  }`}
                >
                  <div className="text-[11px] font-semibold leading-tight">
                    {label}
                  </div>
                  <div
                    className={`mt-0.5 text-[10px] tabular-nums ${
                      active ? "text-[#0D0A08]/80" : "text-[#A89C8E]"
                    }`}
                  >
                    {stat.count}
                    {stat.minPrice !== null
                      ? ` · From ${formatRouteFare(stat.minPrice, routeCurrency)}`
                      : " · None"}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Controls row: Nonstop toggle + Sort selector */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => setNonstopOnly((prev) => !prev)}
              aria-pressed={nonstopOnly}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-medium transition-colors ${
                nonstopOnly
                  ? "border-[#34D399]/40 bg-[#34D399]/12 text-[#34D399]"
                  : "border-[#E8D6B3]/[0.12] bg-[#19130E] text-[#A89C8E] hover:text-[#F6F1E9]"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  nonstopOnly ? "bg-[#34D399]" : "bg-[#74685C]"
                }`}
              />
              Nonstop only
            </button>

            <div className="inline-flex items-center gap-1 rounded-full border border-[#E8D6B3]/[0.12] bg-[#120D0A] p-0.5">
              {(
                [
                  { id: "cheapest", label: "Cheapest" },
                  { id: "earliest", label: "Earliest" },
                  { id: "fastest", label: "Fastest" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSortBy(opt.id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                    sortBy === opt.id
                      ? "bg-[#2B221A] text-[#E6C999] border border-[#E6C999]/25"
                      : "text-[#A89C8E] border border-transparent hover:text-[#F6F1E9]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Flight Cards */}
          {filteredFlights.length === 0 ? (
            <div className="rounded-xl border border-[#E8D6B3]/[0.09] bg-[#120D0A]/60 py-8 px-4 text-center text-xs text-[#A89C8E]">
              No flights match this time slot or filter right now. Try selecting
              All times or turning off Nonstop only.
            </div>
          ) : (
            <div className="divide-y divide-[#E8D6B3]/[0.07] rounded-xl border border-[#E8D6B3]/[0.09] bg-[#120D0A]/55 overflow-hidden">
              {filteredFlights.map((flight) => {
                const flightPrice = getFlightLocal(flight);
                const flightCurr = getFlightCurrency(flight);
                const isLowest =
                  overallLowestPrice !== null &&
                  flightPrice === overallLowestPrice;
                const delta =
                  overallLowestPrice !== null
                    ? flightPrice - overallLowestPrice
                    : 0;
                return (
                  <div
                    key={flight.flightKey}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 hover:bg-[#1B1510]/90 transition-colors"
                  >
                    {/* Airline + Time + Stops */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-5 min-w-0 flex-1">
                      <div className="min-w-[140px]">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="font-semibold text-[#F6F1E9]">
                            {flight.airlineName}
                          </span>
                          {flight.flightNumbers &&
                            !flight.flightNumbers.endsWith("-FLT") && (
                              <span className="text-[11px] text-[#74685C]">
                                {flight.flightNumbers}
                              </span>
                            )}
                        </div>
                        {isLowest && (
                          <span className="mt-1 inline-flex rounded-full bg-[#34D399]/12 border border-[#34D399]/25 px-2 py-0.5 text-[10px] font-medium text-[#34D399]">
                            Lowest fare
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs min-w-0">
                        <div className="inline-flex items-center gap-1.5 font-semibold tabular-nums text-[#F6F1E9]">
                          <span>{flight.departureTime || "TBA"}</span>
                          <ArrowRight className="h-3 w-3 text-[#E6C999]" />
                          <span>
                            {flight.arrivalTime || "TBA"}
                            {flight.arrivalDayOffset > 0 && (
                              <sup className="ml-0.5 text-[10px] font-medium text-[#E6C999]">
                                +{flight.arrivalDayOffset}d
                              </sup>
                            )}
                          </span>
                        </div>
                        <span className="text-[11px] text-[#A89C8E] tabular-nums">
                          {formatDurationMin(flight.durationMin)}
                        </span>
                        <span className="text-[11px] text-[#A89C8E]">
                          {flight.stops === 0
                            ? "Nonstop"
                            : flight.layoverSummary
                              ? `${formatStopsCount(flight.stops)} · ${flight.layoverSummary}`
                              : formatStopsCount(flight.stops)}
                        </span>
                      </div>
                    </div>

                    {/* Price + Alert for this time */}
                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="sm:text-right">
                        <div
                          className={`text-sm font-semibold tabular-nums ${
                            isLowest ? "text-[#34D399]" : "text-[#F6F1E9]"
                          }`}
                        >
                          {formatRouteFare(flightPrice, flightCurr)}
                        </div>
                        <div className="text-[10px] tabular-nums text-[#74685C]">
                          {delta > 0
                            ? `+${formatRouteFare(delta, flightCurr)} vs lowest`
                            : "Lowest"}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onAlertForWindow(flight.timeSlot)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#E6C999]/25 bg-[#1B1510] hover:border-[#E6C999]/55 hover:bg-[#261E18] px-3 text-[11px] font-medium text-[#E6C999] transition-colors whitespace-nowrap"
                      >
                        <Bell className="h-3 w-3" />
                        <span>Alert for this time</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
