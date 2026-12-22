"use client";

import React, { useMemo, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";
import { KpiCard, StatusBadge } from "@/components/ui/Badges";
import { formatIstDateTime } from "@/lib/format";
import type { PollStatus } from "@/lib/types";

const STATUS_KEYS: PollStatus[] = [
  "OK",
  "EMPTY_PARSE",
  "GRPC_13",
  "HTTP_429",
  "TIMEOUT",
];

export default function PollerStatusPage() {
  const { pollRuns, searchQuery } = useRoutes();
  const [statusFilter, setStatusFilter] = useState<"ALL" | PollStatus>("ALL");

  const stats = useMemo(() => {
    const counts: Record<PollStatus, number> = {
      OK: 0,
      EMPTY_PARSE: 0,
      GRPC_13: 0,
      HTTP_429: 0,
      TIMEOUT: 0,
    };
    let okLatencySum = 0;

    for (const run of pollRuns) {
      counts[run.status] += 1;
      if (run.status === "OK") {
        okLatencySum += run.latencyMs;
      }
    }

    const total = pollRuns.length;
    const successRate = total > 0 ? (counts.OK / total) * 100 : 100;
    const avgOkLatency = counts.OK > 0 ? Math.round(okLatencySum / counts.OK) : 0;

    return { counts, total, successRate, avgOkLatency };
  }, [pollRuns]);

  const filteredRuns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return pollRuns.filter((run) => {
      if (statusFilter !== "ALL" && run.status !== statusFilter) return false;
      if (q) {
        const hay = [
          run.routePair,
          run.workerRegion,
          run.status,
          run.errorSummary ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [pollRuns, statusFilter, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
            Poller Health
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            Retrieval telemetry strictly isolated from SCD Type 2{" "}
            <span className="font-mono text-zinc-300">price_intervals</span>. Failed polls never inject synthetic price points.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-1.5 text-[11px] font-medium text-[#34D399] self-start sm:self-auto">
          <ShieldCheck className="h-3.5 w-3.5" />
          Zero-pollution isolation active
        </div>
      </div>

      {/* Top KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Success Rate"
          value={`${stats.successRate.toFixed(1)}%`}
          subtext={`${stats.counts.OK} of ${stats.total} polls returned OK`}
          accentColor="emerald"
        />
        <KpiCard
          label="Mean OK Latency"
          value={`${stats.avgOkLatency} ms`}
          subtext="Across bom1, sin1, iad1, fra1"
          accentColor="cyan"
        />
        <KpiCard
          label="Rate Limited (429)"
          value={stats.counts.HTTP_429}
          subtext="Exponential backoff queued"
          accentColor={stats.counts.HTTP_429 > 0 ? "amber" : "neutral"}
        />
        <KpiCard
          label="Transport Failures"
          value={stats.counts.GRPC_13 + stats.counts.TIMEOUT}
          subtext={`GRPC_13 (${stats.counts.GRPC_13}) · TIMEOUT (${stats.counts.TIMEOUT})`}
          accentColor={
            stats.counts.GRPC_13 + stats.counts.TIMEOUT > 0 ? "red" : "neutral"
          }
        />
      </section>

      {/* Status Breakdown Bar */}
      <section className="glass-panel rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Status Breakdown
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setStatusFilter("ALL")}
              className={`h-7 rounded-md px-2.5 font-mono text-[11px] border transition-colors ${
                statusFilter === "ALL"
                  ? "border-[#00B8EE]/45 bg-[#00B8EE]/12 text-[#38BDF8]"
                  : "border-white/[0.08] bg-white/[0.02] text-zinc-400 hover:text-zinc-200"
              }`}
            >
              ALL ({stats.total})
            </button>
            {STATUS_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`h-7 rounded-md px-2.5 font-mono text-[11px] border transition-colors ${
                  statusFilter === key
                    ? "border-[#00B8EE]/45 bg-[#00B8EE]/12 text-[#38BDF8]"
                    : "border-white/[0.08] bg-white/[0.02] text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {key} ({stats.counts[key]})
              </button>
            ))}
          </div>
        </div>

        {/* Stacked Health Bar */}
        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/[0.05]">
          {stats.total > 0 && (
            <>
              <div
                style={{ width: `${(stats.counts.OK / stats.total) * 100}%` }}
                className="bg-[#10B981]"
                title={`OK: ${stats.counts.OK}`}
              />
              <div
                style={{
                  width: `${(stats.counts.EMPTY_PARSE / stats.total) * 100}%`,
                }}
                className="bg-zinc-400"
                title={`EMPTY_PARSE: ${stats.counts.EMPTY_PARSE}`}
              />
              <div
                style={{
                  width: `${(stats.counts.HTTP_429 / stats.total) * 100}%`,
                }}
                className="bg-[#F59E0B]"
                title={`HTTP_429: ${stats.counts.HTTP_429}`}
              />
              <div
                style={{
                  width: `${(stats.counts.GRPC_13 / stats.total) * 100}%`,
                }}
                className="bg-[#EF4444]"
                title={`GRPC_13: ${stats.counts.GRPC_13}`}
              />
              <div
                style={{
                  width: `${(stats.counts.TIMEOUT / stats.total) * 100}%`,
                }}
                className="bg-[#B91C1C]"
                title={`TIMEOUT: ${stats.counts.TIMEOUT}`}
              />
            </>
          )}
        </div>
      </section>

      {/* Telemetry Log Table */}
      <section className="glass-panel rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-white/[0.07] bg-white/[0.015] text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                <th className="py-3 pl-5 pr-3">Status</th>
                <th className="py-3 px-3">Run ID</th>
                <th className="py-3 px-3">Corridor</th>
                <th className="py-3 px-3">Executed (IST)</th>
                <th className="py-3 px-3">Region</th>
                <th className="py-3 px-3 text-right">Latency</th>
                <th className="py-3 px-3 text-right">SCD-2 Writes</th>
                <th className="py-3 pl-3 pr-5">Diagnostics</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-xs">
              {filteredRuns.map((run) => (
                <tr
                  key={run.pollRunId}
                  className="hover:bg-white/[0.02] transition-colors"
                >
                  <td className="py-3 pl-5 pr-3 whitespace-nowrap">
                    <StatusBadge status={run.status} />
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px] tabular-nums text-zinc-400 whitespace-nowrap">
                    {run.pollRunId}
                  </td>
                  <td className="py-3 px-3 font-mono text-xs font-medium text-zinc-200 whitespace-nowrap">
                    {run.routePair}
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px] tabular-nums text-zinc-300 whitespace-nowrap">
                    {formatIstDateTime(run.executedAt)}
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px] text-zinc-400 whitespace-nowrap">
                    {run.workerRegion}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-[11px] tabular-nums text-zinc-200 whitespace-nowrap">
                    {run.latencyMs.toLocaleString("en-IN")} ms
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-[11px] tabular-nums text-zinc-300 whitespace-nowrap">
                    {run.intervalsChanged}
                  </td>
                  <td className="py-3 pl-3 pr-5 text-[11px] text-zinc-400">
                    {run.errorSummary ?? "Clean parse · HTTP 200"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
