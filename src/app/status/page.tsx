"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, RefreshCw } from "lucide-react";
import { usePersonalization } from "@/components/providers/PersonalizationProvider";
import { AnimatedCounter, RevealOnScroll } from "@/components/ui/MotionPrimitives";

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
  const { formatDateTime } = usePersonalization();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const abortRef = React.useRef<AbortController | null>(null);

  const loadHealth = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    try {
      const res = await fetch("/api/health?detail=1", {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) return;
      const json = (await res.json()) as HealthResponse;
      if (!controller.signal.aborted && json.ok) setHealth(json);
    } catch {
      // keep last snapshot or ignore abort
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadHealth();
    return () => {
      abortRef.current?.abort();
    };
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
          <h1 className="font-editorial text-4xl font-semibold text-[#F6F1E9]">
            System Status
          </h1>
          <p className="text-sm text-[#A89C8E]">
            Live overview of automatic fare checks and email alert delivery.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadHealth()}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start sm:self-auto h-9 rounded-full border border-[#E8D6B3]/[0.14] bg-[#221B15] hover:border-[#E8D6B3]/30 px-4 text-xs font-medium text-[#F6F1E9] disabled:opacity-60 transition-colors"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Status Banner */}
      <div className="glass-panel rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="flex items-center gap-3.5">
          <div
            className={`relative flex h-10 w-10 items-center justify-center rounded-full shrink-0 ${
              isHealthy
                ? "bg-[#34D399]/12 text-[#34D399]"
                : "bg-[#E6C999]/12 text-[#E6C999]"
            }`}
          >
            {isHealthy && (
              <span className="anim-radar-ping absolute inset-0 rounded-full border border-[#34D399]/40" />
            )}
            <CheckCircle2 className="relative h-5 w-5" />
          </div>
          <div>
            <div className="text-base font-semibold text-[#F6F1E9]">
              {isHealthy
                ? "All systems operational"
                : "Fare checking in progress"}
            </div>
            <div className="text-xs text-[#A89C8E]">
              {recentPolls[0]?.polledAt
                ? `Last check completed ${formatDateTime(recentPolls[0].polledAt)}`
                : "Waiting for latest check"}
            </div>
          </div>
        </div>

        <span
          className={`self-start sm:self-auto rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap ${
            health?.brevoVerificationReady
              ? "border-[#34D399]/25 bg-[#34D399]/12 text-[#34D399]"
              : "border-[#E8D6B3]/[0.12] bg-[#221B15] text-[#A89C8E]"
          }`}
        >
          {health?.brevoVerificationReady
            ? "Email alerts active"
            : "Email alerts standby"}
        </span>
      </div>

      {/* Bulletproof 2x2 / 1x4 Hairline Metric Grid (zero broken borders on mobile) */}
      <div className="rounded-2xl border border-[#E8D6B3]/[0.11] overflow-hidden grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E8D6B3]/[0.09]">
        <div className="bg-[#15100C] p-5 space-y-1">
          <div className="text-xs text-[#A89C8E]">Tracked Routes</div>
          <div className="text-2xl font-semibold text-[#F6F1E9]">
            {health?.counts?.trackedRoutes !== undefined ? (
              <AnimatedCounter value={health.counts.trackedRoutes} />
            ) : (
              "—"
            )}
          </div>
        </div>
        <div className="bg-[#15100C] p-5 space-y-1">
          <div className="text-xs text-[#A89C8E]">Price Snapshots</div>
          <div className="text-2xl font-semibold text-[#F6F1E9]">
            {health?.counts?.priceIntervals !== undefined ? (
              <AnimatedCounter value={health.counts.priceIntervals} />
            ) : (
              "—"
            )}
          </div>
        </div>
        <div className="bg-[#15100C] p-5 space-y-1">
          <div className="text-xs text-[#A89C8E]">Active Subscribers</div>
          <div className="text-2xl font-semibold text-[#E6C999]">
            {health?.counts?.activeSubscriptions !== undefined ? (
              <AnimatedCounter value={health.counts.activeSubscriptions} />
            ) : (
              "—"
            )}
          </div>
        </div>
        <div className="bg-[#15100C] p-5 space-y-1">
          <div className="text-xs text-[#A89C8E]">Alerts Sent</div>
          <div className="text-2xl font-semibold text-[#34D399]">
            {health?.counts?.alertsSent !== undefined ? (
              <AnimatedCounter value={health.counts.alertsSent} />
            ) : (
              "—"
            )}
          </div>
        </div>
      </div>

      {/* Recent Checks */}
      <RevealOnScroll>
        <section className="glass-panel rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E8D6B3]/[0.09]">
          <h2 className="font-editorial text-xl font-semibold text-[#F6F1E9]">
            Recent Fare Checks
          </h2>
        </div>
        <div className="divide-y divide-[#E8D6B3]/[0.07]">
          {recentPolls.length === 0 ? (
            <p className="py-10 px-5 text-center text-xs text-[#A89C8E]">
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
                        ok ? "bg-[#34D399]" : "bg-[#E6C999]"
                      }`}
                    />
                    <span className="font-semibold text-[#F6F1E9]">
                      {poll.route.replace("->", " → ")}
                    </span>
                    <span className="text-[#A89C8E]">
                      {ok ? "Updated successfully" : "Retrying automatically"}
                    </span>
                  </div>
                  <span className="text-[11px] tabular-nums text-[#74685C]">
                    {formatDateTime(poll.polledAt)}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </section>
      </RevealOnScroll>
    </div>
  );
}
