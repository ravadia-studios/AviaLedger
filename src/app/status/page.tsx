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
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F5F7FA]">
            System Status
          </h1>
          <p className="mt-1 text-sm text-[#8A94A6]">
            Live overview of automatic fare checks and email alert delivery.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadHealth()}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start sm:self-auto h-9 rounded-lg border border-white/[0.1] bg-[#0D1118] px-3.5 text-xs font-medium text-[#F5F7FA] hover:border-white/[0.18] disabled:opacity-60 transition-colors"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Status Banner */}
      <div className="glass-panel rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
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
            <div className="text-base font-semibold text-[#F5F7FA]">
              {isHealthy
                ? "All systems operational"
                : "Fare checking in progress"}
            </div>
            <div className="text-xs text-[#8A94A6]">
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
              : "border-white/[0.1] bg-white/[0.04] text-[#8A94A6]"
          }`}
        >
          {health?.brevoVerificationReady
            ? "Email alerts active"
            : "Email alerts standby"}
        </span>
      </div>

      {/* KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#8A94A6]">Tracked Routes</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-[#F5F7FA]">
            {health?.counts?.trackedRoutes ?? "—"}
          </div>
        </div>
        <div className="glass-panel rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#8A94A6]">
            Price Snapshots
          </div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-[#F5F7FA]">
            {health?.counts?.priceIntervals ?? "—"}
          </div>
        </div>
        <div className="glass-panel rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#8A94A6]">
            Active Subscribers
          </div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-[#F5F7FA]">
            {health?.counts?.activeSubscriptions ?? "—"}
          </div>
        </div>
        <div className="glass-panel rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#8A94A6]">Alerts Sent</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-emerald-400">
            {health?.counts?.alertsSent ?? "—"}
          </div>
        </div>
      </section>

      {/* Recent Checks */}
      <section className="glass-panel rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08]">
          <h2 className="text-sm font-semibold text-[#F5F7FA]">
            Recent Fare Checks
          </h2>
        </div>
        <div className="divide-y divide-white/[0.06]">
          {recentPolls.length === 0 ? (
            <p className="py-10 px-5 text-center text-xs text-[#8A94A6]">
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
                    <span className="font-mono font-semibold text-[#F5F7FA]">
                      {poll.route.replace("->", " → ")}
                    </span>
                    <span className="text-[#8A94A6]">
                      {ok ? "Updated successfully" : "Retrying automatically"}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-[#8A94A6]">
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
