"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Filter } from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";
import { DeviationPill, KpiCard, SignalBadge } from "@/components/ui/Badges";
import {
  formatCompactInr,
  formatDuration,
  formatIstDateTime,
} from "@/lib/format";
import type { AnomalyType } from "@/lib/types";

type EventFilter = "ALL" | Exclude<AnomalyType, "NORMAL">;

const FILTER_OPTIONS: Array<{ value: EventFilter; label: string }> = [
  { value: "ALL", label: "All Events" },
  { value: "ERROR_FARE", label: "Error Fares" },
  { value: "GENUINE_DROP", label: "Verified Drops" },
  { value: "PEAK_SURGE", label: "Peak Surges" },
  { value: "ADVANCE_ESCALATION", label: "Fence Step-Ups" },
];

export default function EventsPage() {
  const { allAnomalies, searchQuery } = useRoutes();
  const [activeFilter, setActiveFilter] = useState<EventFilter>("ALL");

  const counts = useMemo(() => {
    return {
      total: allAnomalies.length,
      errorFares: allAnomalies.filter((a) => a.type === "ERROR_FARE").length,
      drops: allAnomalies.filter((a) => a.type === "GENUINE_DROP").length,
      surges: allAnomalies.filter((a) => a.type === "PEAK_SURGE").length,
    };
  }, [allAnomalies]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allAnomalies.filter((evt) => {
      if (activeFilter !== "ALL" && evt.type !== activeFilter) return false;
      if (q) {
        const hay = [
          evt.routePair,
          evt.airlineName,
          evt.airlineCode,
          evt.flightNumbers,
          evt.type,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allAnomalies, activeFilter, searchQuery]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
          Anomaly Feed
        </h1>
        <p className="mt-1 text-xs text-zinc-400">
          Cross-route chronological feed of rolling 168h MAD triggers, error fares, surges, and advance-purchase fence jumps.
        </p>
      </div>

      {/* Summary KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Total Anomalies"
          value={counts.total}
          subtext="Across all tracked corridors"
          accentColor="neutral"
        />
        <KpiCard
          label="Error Fares"
          value={counts.errorFares}
          subtext="M ≤ -5.0 & ≥ 35% below med"
          accentColor="emerald"
        />
        <KpiCard
          label="Verified Drops"
          value={counts.drops}
          subtext="M ≤ -3.5 & ≥ 15% below med"
          accentColor="emerald"
        />
        <KpiCard
          label="Peak Surges"
          value={counts.surges}
          subtext="M ≥ +4.0 & ≥ 40% above med"
          accentColor="red"
        />
      </section>

      {/* Filter Pills */}
      <section className="glass-panel rounded-xl p-3 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 px-2 text-[11px] font-medium text-zinc-500">
          <Filter className="h-3.5 w-3.5" />
          Filter
        </span>
        {FILTER_OPTIONS.map((opt) => {
          const active = activeFilter === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setActiveFilter(opt.value)}
              className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors border ${
                active
                  ? "border-[#00B8EE]/45 bg-[#00B8EE]/12 text-[#38BDF8]"
                  : "border-white/[0.08] bg-white/[0.02] text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05]"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </section>

      {/* Chronological Feed Table */}
      <section className="glass-panel rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[860px]">
            <thead>
              <tr className="border-b border-white/[0.07] bg-white/[0.015] text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                <th className="py-3 pl-5 pr-3">Signal</th>
                <th className="py-3 px-3">Corridor</th>
                <th className="py-3 px-3">Started (IST)</th>
                <th className="py-3 px-3">Duration Open</th>
                <th className="py-3 px-3">Carrier / Flight</th>
                <th className="py-3 px-3 text-right">Fare (INR)</th>
                <th className="py-3 px-3 text-right">MAD Score</th>
                <th className="py-3 px-3 text-right">vs Typical</th>
                <th className="py-3 pl-2 pr-5 text-right">Chart</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-12 px-5 text-center text-zinc-400"
                  >
                    No anomaly events match your filter selection.
                  </td>
                </tr>
              ) : (
                filtered.map((evt) => (
                  <tr
                    key={evt.eventId}
                    className="hover:bg-white/[0.025] transition-colors"
                  >
                    <td className="py-3.5 pl-5 pr-3 whitespace-nowrap">
                      <SignalBadge type={evt.type} />
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <Link
                        href={`/route/${evt.routeSlug}`}
                        className="font-mono text-xs font-semibold text-zinc-100 hover:text-[#00B8EE] transition-colors"
                      >
                        {evt.routePair}
                      </Link>
                      <div className="font-mono text-[10px] text-zinc-500 tabular-nums">
                        D-{evt.daysToDepart}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 font-mono text-[11px] tabular-nums text-zinc-300 whitespace-nowrap">
                      {formatIstDateTime(evt.startedAt)}
                    </td>
                    <td className="py-3.5 px-3 font-mono text-[11px] tabular-nums text-zinc-400 whitespace-nowrap">
                      {formatDuration(evt.durationOpenMin)}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span className="text-zinc-200">{evt.airlineName}</span>{" "}
                      <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                        {evt.flightNumbers}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-xs font-semibold tabular-nums text-zinc-100 whitespace-nowrap">
                      {formatCompactInr(evt.priceInr)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-[11px] tabular-nums text-zinc-300 whitespace-nowrap">
                      {evt.modifiedZScore.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <DeviationPill pct={evt.pctVsTypical} />
                    </td>
                    <td className="py-3.5 pl-2 pr-5 text-right whitespace-nowrap">
                      <Link
                        href={`/route/${evt.routeSlug}`}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#00B8EE] hover:text-[#38BDF8]"
                      >
                        View
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
