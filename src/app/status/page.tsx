"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, RefreshCw } from "lucide-react";
import { formatIstDateTime12h } from "@/lib/format";

interface HealthRecentPoll {
  route: string;
  departDate: string;
  status: string;
  latencyMs: number;
  polledAt: string;
}

interface HealthResponse {
  ok: boolean;
  brevoVerificationReady?: boolean;
  counts?: {
    trackedRoutes: number;
    priceIntervals: number;
    pollRuns: number;
    alertsSent?: number;
    activeSubscriptions?: number;
  };
  recentPolls?: HealthRecentPoll[];
}

export default function SystemStatusPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadHealth = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/health?detail=1", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as HealthResponse;
      if (json.ok) setHealth(json);
    } catch {
      // keep last snapshot
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  const recentPolls = health?.recentPolls ?? [];
  const latestThree = recentPolls.slice(0, 3);
  const okCount = latestThree.filter(
    (p) => p.status.toLowerCase() === "ok"
  ).length;
  const isHealthy =
    latestThree.length === 0 ? true : okCount === latestThree.length;

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight text-white">
            System Status
          </h1>
          <p className="text-sm text-zinc-400">
            Live overview of automatic fare checks and email alert delivery.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadHealth()}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start sm:self-auto h-9 rounded-full border border-white/[0.12] bg-white/[0.05] hover:bg-white/[0.1] px-4 text-xs font-medium text-white disabled:opacity-60 transition-colors"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Status Banner */}
      <div className="glass-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-full ${
              isHealthy
                ? "bg-emerald-500/12 text-emerald-400"
                : "bg-amber-500/12 text-amber-300"
            }`}
          >
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-base font-semibold text-white">
              {isHealthy
                ? "All systems operational"
                : "Fare checking in progress"}
            </div>
            <div className="text-xs text-zinc-400">
              {recentPolls[0]?.polledAt
                ? `Last check completed ${formatIstDateTime12h(recentPolls[0].polledAt)}`
                : "Waiting for latest check"}
            </div>
          </div>
        </div>

        <span
          className={`rounded-full border px-3 py-1 text-xs font-medium ${
            health?.brevoVerificationReady
              ? "border-emerald-500/30 bg-emerald-500/12 text-emerald-300"
              : "border-white/[0.1] bg-white/[0.04] text-zinc-400"
          }`}
        >
          {health?.brevoVerificationReady
            ? "Email alerts active"
            : "Email alerts standby"}
        </span>
      </div>

      {/* Slim 4-Metric Strip */}
      <div className="glass-panel rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 divide-x divide-white/[0.08]">
        <div className="p-5 space-y-1">
          <div className="text-xs text-zinc-400">Tracked Routes</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-white">
            {health?.counts?.trackedRoutes ?? "—"}
          </div>
        </div>
        <div className="p-5 space-y-1">
          <div className="text-xs text-zinc-400">Price Snapshots</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-white">
            {health?.counts?.priceIntervals ?? "—"}
          </div>
        </div>
        <div className="p-5 space-y-1">
          <div className="text-xs text-zinc-400">Active Subscribers</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-white">
            {health?.counts?.activeSubscriptions ?? "—"}
          </div>
        </div>
        <div className="p-5 space-y-1">
          <div className="text-xs text-zinc-400">Alerts Sent</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-emerald-400">
            {health?.counts?.alertsSent ?? "—"}
          </div>
        </div>
      </div>

      {/* Recent Checks */}
      <section className="rounded-2xl bg-[#0A0E15] border border-white/[0.08] overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.07]">
          <h2 className="text-sm font-semibold text-white">
            Recent Fare Checks
          </h2>
        </div>
        <div className="divide-y divide-white/[0.06]">
          {recentPolls.length === 0 ? (
            <p className="py-10 px-5 text-center text-xs text-zinc-400">
              No recent checks recorded yet.
            </p>
          ) : (
            recentPolls.map((poll, idx) => {
              const ok = poll.status.toLowerCase() === "ok";
              return (
                <div
                  key={`${poll.route}-${poll.polledAt}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        ok ? "bg-[#10B981]" : "bg-amber-400"
                      }`}
                    />
                    <span className="font-mono font-semibold text-white">
                      {poll.route.replace("->", " → ")}
                    </span>
                    <span className="text-zinc-400">
                      {ok ? "Updated successfully" : "Retrying automatically"}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-zinc-500">
                    {formatIstDateTime12h(poll.polledAt)}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
