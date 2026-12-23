"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, ChevronRight } from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";
import {
  formatCompactInr,
  formatDuration,
  formatIstDateTime12h,
} from "@/lib/format";
import type { AnomalyType } from "@/lib/types";

type EventFilter = "ALL" | "DROPS" | "INCREASES";

function EventTypeBadge({ type }: { type: Exclude<AnomalyType, "NORMAL"> }) {
  const isDrop = type === "ERROR_FARE" || type === "GENUINE_DROP";
  if (type === "ERROR_FARE") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300 whitespace-nowrap">
        <ArrowDownRight className="h-3 w-3" />
        Unusual Deal
      </span>
    );
  }
  if (isDrop) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300 whitespace-nowrap">
        <ArrowDownRight className="h-3 w-3" />
        Price Drop
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/25 bg-rose-500/10 px-2.5 py-0.5 text-[11px] font-medium text-rose-300 whitespace-nowrap">
      <ArrowUpRight className="h-3 w-3" />
      Price Increase
    </span>
  );
}

export default function PriceDropsPage() {
  const { allAnomalies, searchQuery } = useRoutes();
  const [filter, setFilter] = useState<EventFilter>("ALL");

  const counts = useMemo(() => {
    const drops = allAnomalies.filter(
      (a) => a.type === "ERROR_FARE" || a.type === "GENUINE_DROP"
    ).length;
    const bigDeals = allAnomalies.filter((a) => a.type === "ERROR_FARE").length;
    const increases = allAnomalies.filter(
      (a) => a.type === "PEAK_SURGE" || a.type === "ADVANCE_ESCALATION"
    ).length;
    return { total: allAnomalies.length, drops, bigDeals, increases };
  }, [allAnomalies]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allAnomalies.filter((evt) => {
      const isDrop = evt.type === "ERROR_FARE" || evt.type === "GENUINE_DROP";
      if (filter === "DROPS" && !isDrop) return false;
      if (filter === "INCREASES" && isDrop) return false;
      if (q) {
        const hay = [
          evt.routePair,
          evt.airlineName,
          evt.airlineCode,
          evt.flightNumbers,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allAnomalies, filter, searchQuery]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#F5F7FA]">
          Price Drops
        </h1>
        <p className="mt-1 text-sm text-[#8A94A6]">
          Notable fare drops and price increases spotted across all tracked routes.
        </p>
      </div>

      {/* Summary KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#8A94A6]">Total Changes</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-[#F5F7FA]">
            {counts.total}
          </div>
          <div className="text-xs text-[#8A94A6]">Across all routes</div>
        </div>
        <div className="glass-panel rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#8A94A6]">Unusual Deals</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-emerald-400">
            {counts.bigDeals}
          </div>
          <div className="text-xs text-[#8A94A6]">Deeply discounted fares</div>
        </div>
        <div className="glass-panel rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#8A94A6]">Price Drops</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-emerald-400">
            {counts.drops}
          </div>
          <div className="text-xs text-[#8A94A6]">Notable downward moves</div>
        </div>
        <div className="glass-panel rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#8A94A6]">Price Increases</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-rose-400">
            {counts.increases}
          </div>
          <div className="text-xs text-[#8A94A6]">Sharp upward jumps</div>
        </div>
      </section>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: "ALL", label: "All Changes" },
            { key: "DROPS", label: "Drops & Deals" },
            { key: "INCREASES", label: "Increases" },
          ] as const
        ).map((opt) => (
          <button
            key={opt.key}
            type="button"
            onClick={() => setFilter(opt.key)}
            className={`h-8 rounded-lg px-3.5 text-xs font-medium border transition-colors ${
              filter === opt.key
                ? "border-[#00B8EE]/45 bg-[#00B8EE]/12 text-[#00CFEB]"
                : "border-white/[0.08] bg-[#0D1118] text-[#8A94A6] hover:text-[#F5F7FA]"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Feed Table */}
      <section className="glass-panel rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-white/[0.07] bg-white/[0.015] text-[11px] font-medium text-[#8A94A6]">
                <th className="py-3 pl-5 pr-3">Change</th>
                <th className="py-3 px-3">Route</th>
                <th className="py-3 px-3">Spotted (IST)</th>
                <th className="py-3 px-3">Lasted</th>
                <th className="py-3 px-3">Airline</th>
                <th className="py-3 px-3 text-right">Fare</th>
                <th className="py-3 px-3 text-right">vs Average</th>
                <th className="py-3 pl-3 pr-5 text-right" aria-label="View" />
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-12 px-5 text-center text-[#8A94A6]"
                  >
                    No fare changes match this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((evt) => {
                  const pct = evt.pctVsTypical;
                  return (
                    <tr
                      key={evt.eventId}
                      className="hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="py-3.5 pl-5 pr-3 whitespace-nowrap">
                        <EventTypeBadge type={evt.type} />
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <Link
                          href={`/route/${evt.routeSlug}`}
                          className="font-mono font-semibold text-[#F5F7FA] hover:text-[#00CFEB] transition-colors"
                        >
                          {evt.routePair.replace("-", " → ")}
                        </Link>
                      </td>
                      <td className="py-3.5 px-3 font-mono text-[11px] tabular-nums text-[#8A94A6] whitespace-nowrap">
                        {formatIstDateTime12h(evt.startedAt)}
                      </td>
                      <td className="py-3.5 px-3 font-mono text-[11px] tabular-nums text-[#8A94A6] whitespace-nowrap">
                        {formatDuration(evt.durationOpenMin)}
                      </td>
                      <td className="py-3.5 px-3 text-[#F5F7FA] whitespace-nowrap">
                        {evt.airlineName}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono font-semibold tabular-nums text-[#F5F7FA] whitespace-nowrap">
                        {formatCompactInr(evt.priceInr)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[11px] tabular-nums whitespace-nowrap">
                        <span
                          className={
                            pct <= -5
                              ? "text-emerald-400"
                              : pct >= 5
                                ? "text-rose-400"
                                : "text-[#8A94A6]"
                          }
                        >
                          {pct > 0 ? `+${pct.toFixed(0)}%` : `${pct.toFixed(0)}%`}
                        </span>
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                        <Link
                          href={`/route/${evt.routeSlug}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#00B8EE] hover:text-[#00CFEB]"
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
      </section>
    </div>
  );
}
