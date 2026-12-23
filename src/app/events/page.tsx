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
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300 whitespace-nowrap">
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
  const { allAnomalies } = useRoutes();
  const [filter, setFilter] = useState<EventFilter>("DROPS");

  // Deduplicate identical rows sharing (routeId, rounded-minute startedAt, priceInr, type)
  const dedupedAnomalies = useMemo<AnomalyEvent[]>(() => {
    const seen = new Set<string>();
    const out: AnomalyEvent[] = [];
    for (const evt of allAnomalies) {
      const key = `${evt.routeId}:${roundToMinuteKey(evt.startedAt)}:${evt.priceInr}:${evt.type}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(evt);
    }
    return out;
  }, [allAnomalies]);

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
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight text-white">
          Price Drops
        </h1>
        <p className="text-sm text-zinc-400">
          Notable fare drops and price changes spotted across your watched
          routes.
        </p>
      </div>

      {/* Slim 3-Metric Strip */}
      <div className="glass-panel rounded-2xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08]">
        <div className="px-5 py-4 flex items-center justify-between sm:block">
          <div className="text-xs text-zinc-400">Price Drops &amp; Deals</div>
          <div className="sm:mt-1 font-mono text-lg font-semibold tabular-nums text-emerald-400">
            {counts.drops}
          </div>
        </div>
        <div className="px-5 py-4 flex items-center justify-between sm:block">
          <div className="text-xs text-zinc-400">Unusual Deals</div>
          <div className="sm:mt-1 font-mono text-lg font-semibold tabular-nums text-white">
            {counts.bigDeals}
          </div>
        </div>
        <div className="px-5 py-4 flex items-center justify-between sm:block">
          <div className="text-xs text-zinc-400">Price Increases</div>
          <div className="sm:mt-1 font-mono text-lg font-semibold tabular-nums text-rose-400">
            {counts.increases}
          </div>
        </div>
      </div>

      {/* Rounded-full Filter Pills (Defaults to Drops & Deals) */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-full bg-white/[0.04] border border-white/[0.08] p-1">
        {(
          [
            { key: "DROPS", label: `Drops & Deals (${counts.drops})` },
            { key: "INCREASES", label: `Increases (${counts.increases})` },
            { key: "ALL", label: `All Changes (${counts.total})` },
          ] as const
        ).map((opt) => (
          <button
            key={opt.key}
            type="button"
            onClick={() => setFilter(opt.key)}
            className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
              filter === opt.key
                ? "bg-white/[0.11] text-white"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Feed Table */}
      <section className="rounded-2xl bg-[#0A0E15] border border-white/[0.08] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[740px]">
            <thead>
              <tr className="border-b border-white/[0.06] bg-white/[0.015] text-[11px] font-medium text-zinc-500">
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
                    className="py-14 px-5 text-center space-y-2"
                  >
                    <p className="text-zinc-300 font-medium">
                      No drops in this view yet.
                    </p>
                    <p className="text-xs text-zinc-500">
                      Try switching to{" "}
                      <button
                        type="button"
                        onClick={() => setFilter("ALL")}
                        className="text-[#00B8EE] hover:underline"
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
                      className="hover:bg-white/[0.025] transition-colors"
                    >
                      <td className="py-3.5 pl-5 pr-3 whitespace-nowrap">
                        <EventTypeBadge type={evt.type} />
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <Link
                          href={`/route/${evt.routeSlug}`}
                          className="font-mono font-semibold text-white hover:text-[#00CFEB] transition-colors"
                        >
                          {evt.routePair.replace("-", " → ")}
                        </Link>
                      </td>
                      <td className="py-3.5 px-3 font-mono text-[11px] tabular-nums text-zinc-400 whitespace-nowrap">
                        {formatIstDateTime12h(evt.startedAt)}
                      </td>
                      <td className="py-3.5 px-3 text-[11px] tabular-nums text-zinc-400 whitespace-nowrap">
                        {lastedText}
                      </td>
                      <td className="py-3.5 px-3 text-zinc-200 whitespace-nowrap">
                        {evt.airlineName}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono font-semibold tabular-nums text-white whitespace-nowrap">
                        {formatCompactInr(evt.priceInr)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[11px] tabular-nums whitespace-nowrap">
                        <span
                          className={
                            pct <= -5
                              ? "text-emerald-400"
                              : pct >= 5
                                ? "text-rose-400"
                                : "text-zinc-400"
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
                          className="inline-flex items-center gap-0.5 text-xs font-medium text-[#00B8EE] hover:text-[#19C7FA]"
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
