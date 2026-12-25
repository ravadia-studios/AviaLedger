"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Clock,
  RefreshCw,
} from "lucide-react";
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
  database?: string;
  brevoVerificationReady?: boolean;
  counts?: {
    priceIntervals: number;
    pollRuns: number;
  };
  recentPolls?: HealthRecentPoll[];
}

function formatTravelDate(dateIso: string): string {
  const parts = dateIso.split("-");
  if (parts.length !== 3) return dateIso;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return dateIso;
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function buildRouteHref(route: string, departDate: string): string {
  const [rawOrigin = "", rawDest = ""] = route.split("->");
  const origin = rawOrigin.trim().toLowerCase();
  const dest = rawDest.trim().toLowerCase();
  const datePart = departDate.trim().slice(0, 10);
  if (!origin || !dest || !datePart) return "/";
  return `/route/${origin}-${dest}-${datePart}`;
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
      if (!controller.signal.aborted) setHealth(json);
    } catch {
      // Keep previous snapshot or ignore aborted requests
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
  const totalRecent = recentPolls.length;
  const okRecent = recentPolls.filter(
    (p) => p.status.toLowerCase() === "ok"
  ).length;
  const reliabilityPct =
    totalRecent > 0 ? Math.round((okRecent / totalRecent) * 100) : null;

  const isWebsiteOk = health ? Boolean(health.ok && health.database) : true;
  const isChecksOk = totalRecent === 0 ? true : okRecent === totalRecent;
  const isAlertsReady = health?.brevoVerificationReady ?? true;
  const isAllOperational = isWebsiteOk && isChecksOk;

  const coreServices: Array<{
    name: string;
    description: string;
    status: string;
    tone: "emerald" | "amber";
  }> = [
    {
      name: "Website & Price Charts",
      description: "Live route pages and price history charts",
      status: isWebsiteOk ? "Operational" : "Degraded",
      tone: isWebsiteOk ? "emerald" : "amber",
    },
    {
      name: "Automatic Fare Checks",
      description: "Scheduled fare checks across tracked routes",
      status: isChecksOk ? "Operational" : "Degraded",
      tone: isChecksOk ? "emerald" : "amber",
    },
    {
      name: "Email Price Alerts",
      description: "Price drop and target fare notifications",
      status: health
        ? isAlertsReady
          ? "Operational"
          : "Paused"
        : "Operational",
      tone: health ? (isAlertsReady ? "emerald" : "amber") : "emerald",
    },
    {
      name: "Flight Lookup & Currency Rates",
      description: "Flight number search and regional currency conversion",
      status: "Operational",
      tone: "emerald",
    },
  ];

  return (
    <div className="space-y-7">
      {/* 1. Header & Overall Status Banner */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="font-editorial text-4xl font-semibold text-[#F6F1E9]">
            System Status
          </h1>
          <p className="text-sm text-[#A89C8E]">
            Live status of automatic fare checks and email alerts.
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

      <div className="glass-panel rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="flex items-center gap-3.5">
          <div
            className={`relative flex h-10 w-10 items-center justify-center rounded-full shrink-0 ${
              isAllOperational
                ? "bg-[#34D399]/12 text-[#34D399]"
                : "bg-[#E6C999]/12 text-[#E6C999]"
            }`}
          >
            {isAllOperational ? (
              <>
                <span className="anim-radar-ping absolute inset-0 rounded-full border border-[#34D399]/40" />
                <CheckCircle2 className="relative h-5 w-5" />
              </>
            ) : (
              <AlertCircle className="relative h-5 w-5" />
            )}
          </div>
          <div>
            <div className="text-base font-semibold text-[#F6F1E9]">
              {isAllOperational
                ? "All systems operational"
                : "Partial service disruption"}
            </div>
            <div className="text-xs text-[#A89C8E]">
              {recentPolls[0]?.polledAt
                ? `Last check completed ${formatDateTime(recentPolls[0].polledAt)}`
                : "Checking latest update time"}
            </div>
          </div>
        </div>

        <span
          className={`self-start sm:self-auto inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap ${
            isAllOperational
              ? "border-[#34D399]/25 bg-[#34D399]/12 text-[#34D399]"
              : "border-[#E6C999]/30 bg-[#E6C999]/12 text-[#E6C999]"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isAllOperational ? "bg-[#34D399]" : "bg-[#E6C999]"
            }`}
          />
          {isAllOperational ? "Live · Operational" : "Attention"}
        </span>
      </div>

      {/* 2. Core Services List */}
      <section className="glass-panel rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E8D6B3]/[0.09]">
          <h2 className="font-editorial text-xl font-semibold text-[#F6F1E9]">
            Core Services
          </h2>
        </div>
        <div className="divide-y divide-[#E8D6B3]/[0.07]">
          {coreServices.map((svc) => (
            <div
              key={svc.name}
              className="flex items-center justify-between gap-4 px-5 py-4"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="text-sm font-semibold text-[#F6F1E9]">
                  {svc.name}
                </div>
                <div className="text-xs text-[#A89C8E]">{svc.description}</div>
              </div>
              <span
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                  svc.tone === "emerald"
                    ? "border-[#34D399]/25 bg-[#34D399]/10 text-[#34D399]"
                    : "border-[#E6C999]/30 bg-[#E6C999]/10 text-[#E6C999]"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    svc.tone === "emerald" ? "bg-[#34D399]" : "bg-[#E6C999]"
                  }`}
                />
                {svc.status}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Operational Summary Strip (3 cards) */}
      <div className="rounded-2xl border border-[#E8D6B3]/[0.11] overflow-hidden grid grid-cols-1 sm:grid-cols-3 gap-px bg-[#E8D6B3]/[0.09]">
        <div className="bg-[#15100C] p-5 space-y-1">
          <div className="text-xs text-[#A89C8E]">Check Reliability</div>
          <div className="text-2xl font-semibold text-[#34D399] tabular-nums">
            {reliabilityPct !== null ? `${reliabilityPct}%` : "Loading"}
          </div>
          <div className="text-[11px] text-[#74685C]">
            Based on recent fare checks
          </div>
        </div>
        <div className="bg-[#15100C] p-5 space-y-1">
          <div className="text-xs text-[#A89C8E]">Price Snapshots Logged</div>
          <div className="text-2xl font-semibold text-[#F6F1E9] tabular-nums">
            {health?.counts?.priceIntervals !== undefined ? (
              <AnimatedCounter value={health.counts.priceIntervals} />
            ) : (
              "Loading"
            )}
          </div>
          <div className="text-[11px] text-[#74685C]">
            Saved historical fare entries
          </div>
        </div>
        <div className="bg-[#15100C] p-5 space-y-1">
          <div className="text-xs text-[#A89C8E]">Check Schedule</div>
          <div className="text-2xl font-semibold text-[#E6C999]">Automatic</div>
          <div className="text-[11px] text-[#74685C] inline-flex items-center gap-1">
            <Clock className="h-3 w-3" />
            <span>Rolling daily checks</span>
          </div>
        </div>
      </div>

      {/* 4. Recent Fare Checks (with travel dates & clickable route links) */}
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
                const href = buildRouteHref(poll.route, poll.departDate);
                return (
                  <Link
                    key={`${poll.route}-${poll.departDate}-${poll.polledAt}-${idx}`}
                    href={href}
                    className="group flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs hover:bg-[#1E1712] transition-colors"
                  >
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          ok ? "bg-[#34D399]" : "bg-[#E6C999]"
                        }`}
                      />
                      <span className="font-semibold text-[#F6F1E9] group-hover:text-[#E6C999] transition-colors">
                        {poll.route.replace("->", " → ")} ·{" "}
                        {formatTravelDate(poll.departDate)}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          ok
                            ? "bg-[#34D399]/10 text-[#34D399]"
                            : "bg-[#E6C999]/12 text-[#E6C999]"
                        }`}
                      >
                        {ok ? "Updated" : "Delayed"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] tabular-nums text-[#74685C]">
                        {formatDateTime(poll.polledAt)}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-[#74685C] group-hover:text-[#E6C999] group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </section>
      </RevealOnScroll>
    </div>
  );
}
