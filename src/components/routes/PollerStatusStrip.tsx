"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  ChevronDown,
  ChevronUp,
  RefreshCw,
} from "lucide-react";
import {
  formatCompactInr,
  formatIstDateTime12h,
  formatSourceLayerBadge,
} from "@/lib/format";

interface HealthRecentPoll {
  route: string;
  departDate: string;
  status: string;
  latencyMs: number;
  polledAt: string;
}

interface HealthActiveFare {
  route: string;
  departDate: string;
  priceInr: number;
  airlineCode: string;
  stops: number;
  sourceLayer: string;
  validFrom: string;
}

interface HealthDetailResponse {
  ok: boolean;
  database?: string;
  counts?: {
    trackedRoutes: number;
    priceIntervals: number;
    pollRuns: number;
  };
  recentPolls?: HealthRecentPoll[];
  activeFares?: HealthActiveFare[];
}

export function PollerStatusStrip() {
  const [data, setData] = useState<HealthDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);

  const loadHealth = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/health?detail=1", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as HealthDetailResponse;
      if (json.ok) {
        setData(json);
      }
    } catch {
      // Keep last known snapshot on transient error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  const recentPolls = data?.recentPolls ?? [];
  const activeFares = data?.activeFares ?? [];
  const latestThree = recentPolls.slice(0, 3);
  const okInLatestThree = latestThree.filter(
    (p) => p.status.toLowerCase() === "ok"
  ).length;
  const isHealthy = latestThree.length > 0 && okInLatestThree === latestThree.length;
  const mostRecentPollAt = recentPolls[0]?.polledAt ?? null;

  return (
    <section className="glass-panel rounded-xl overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
              !data
                ? "border-white/[0.1] bg-white/[0.04] text-zinc-400"
                : isHealthy
                  ? "border-[#10B981]/35 bg-[#10B981]/12 text-[#34D399]"
                  : "border-[#F59E0B]/35 bg-[#F59E0B]/12 text-[#FBBF24]"
            }`}
          >
            <Activity className="h-3 w-3" />
            {!data
              ? "Poller Status…"
              : isHealthy
                ? `Poller Healthy · ${okInLatestThree}/${latestThree.length} OK`
                : `Degraded · ${okInLatestThree}/${latestThree.length || 3} OK`}
          </span>

          {data?.counts && (
            <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums text-zinc-400">
              <span>{data.counts.priceIntervals} intervals</span>
              <span className="text-zinc-600">·</span>
              <span>{data.counts.pollRuns} poll runs</span>
            </div>
          )}

          {mostRecentPollAt && (
            <span className="text-[11px] text-zinc-400">
              Last poll:{" "}
              <span className="font-mono tabular-nums text-zinc-200">
                {formatIstDateTime12h(mostRecentPollAt)}
              </span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadHealth()}
            disabled={loading}
            aria-label="Refresh poller status"
            className="inline-flex items-center gap-1 h-7 rounded-md border border-white/[0.1] bg-white/[0.03] px-2.5 text-[11px] text-zinc-300 hover:bg-white/[0.07] disabled:opacity-60 transition-colors"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 h-7 rounded-md border border-white/[0.1] bg-white/[0.03] px-2.5 text-[11px] text-zinc-300 hover:bg-white/[0.07] transition-colors"
          >
            Recent Polls
            {expanded ? (
              <ChevronUp className="h-3 w-3" />
            ) : (
              <ChevronDown className="h-3 w-3" />
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-white/[0.07] bg-white/[0.015] px-3.5 py-3 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {recentPolls.length === 0 ? (
              <p className="text-xs text-zinc-500">No recent poll runs found.</p>
            ) : (
              recentPolls.map((poll, idx) => {
                const ok = poll.status.toLowerCase() === "ok";
                return (
                  <div
                    key={`${poll.route}-${poll.polledAt}-${idx}`}
                    className="rounded-lg border border-white/[0.07] bg-[#0B0D12]/80 px-3 py-2 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-zinc-200">
                          {poll.route}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.2 font-mono text-[10px] uppercase ${
                            ok
                              ? "border-[#10B981]/35 bg-[#10B981]/10 text-[#34D399]"
                              : "border-[#F59E0B]/35 bg-[#F59E0B]/10 text-[#FBBF24]"
                          }`}
                        >
                          {poll.status}
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-zinc-500 tabular-nums">
                        {formatIstDateTime12h(poll.polledAt)}
                      </div>
                    </div>
                    <span className="font-mono text-[11px] tabular-nums text-zinc-300 shrink-0">
                      {(poll.latencyMs / 1000).toFixed(1)}s
                    </span>
                  </div>
                );
              })
            )}
          </div>

          {activeFares.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/[0.06]">
              <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                Active Sources:
              </span>
              {activeFares.map((fare) => (
                <span
                  key={`${fare.route}-${fare.departDate}`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] text-zinc-300"
                >
                  <span>{fare.route}</span>
                  <span className="text-zinc-500">·</span>
                  <span className="text-zinc-100">
                    {formatCompactInr(fare.priceInr)}
                  </span>
                  <span className="rounded bg-[#00B8EE]/12 px-1 text-[#38BDF8]">
                    {formatSourceLayerBadge(fare.sourceLayer)}
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
