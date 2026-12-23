"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, RefreshCw } from "lucide-react";
import { formatCompactInr, formatIstDateTime12h } from "@/lib/format";

interface AlertLogItem {
  id: string;
  origin: string | null;
  destination: string | null;
  slug: string | null;
  triggerType: string;
  priceInr: number | null;
  recipientEmail: string | null;
  status: string;
  sentAt: string;
}

interface HealthRecentPoll {
  route: string;
  departDate: string;
  status: string;
  latencyMs: number;
  polledAt: string;
}

interface ActivityAccordionProps {
  recentPolls: HealthRecentPoll[];
  onRefreshHealth: () => void;
  healthLoading: boolean;
}

function triggerLabel(triggerType: string): string {
  switch (triggerType) {
    case "target_hit":
      return "Target reached";
    case "new_all_time_low":
      return "All-time low";
    case "price_drop":
      return "Price drop";
    case "setup_test":
      return "Setup check";
    default:
      return "Alert";
  }
}

export function ActivityAccordion({
  recentPolls,
  onRefreshHealth,
  healthLoading,
}: ActivityAccordionProps) {
  const [expanded, setExpanded] = useState(false);
  const [alerts, setAlerts] = useState<AlertLogItem[]>([]);
  const [alertsLoading, setAlertsLoading] = useState(false);

  const loadAlerts = useCallback(async () => {
    setAlertsLoading(true);
    try {
      const res = await fetch("/api/alerts", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as {
        ok?: boolean;
        alerts?: AlertLogItem[];
      };
      if (json.ok && Array.isArray(json.alerts)) {
        setAlerts(json.alerts);
      }
    } catch {
      // ignore transient error
    } finally {
      setAlertsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (expanded) {
      void loadAlerts();
    }
  }, [expanded, loadAlerts]);

  return (
    <section className="glass-panel rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 text-left hover:bg-white/[0.02] transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-medium text-[#F5F7FA]">
            Activity &amp; System Status
          </span>
          <span className="text-[11px] text-[#8A94A6]">
            Recent fare checks and sent email alerts
          </span>
        </div>
        {expanded ? (
          <ChevronUp className="h-4 w-4 text-[#8A94A6]" />
        ) : (
          <ChevronDown className="h-4 w-4 text-[#8A94A6]" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-white/[0.07] p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Recent Checks */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#F5F7FA]">
                Recent Fare Checks
              </h3>
              <button
                type="button"
                onClick={onRefreshHealth}
                disabled={healthLoading}
                className="inline-flex items-center gap-1 text-[11px] text-[#8A94A6] hover:text-[#F5F7FA] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3 w-3 ${healthLoading ? "animate-spin" : ""}`}
                />
                Refresh
              </button>
            </div>
            <div className="divide-y divide-white/[0.06] rounded-lg border border-white/[0.07] bg-[#0A0D14]">
              {recentPolls.length === 0 ? (
                <p className="px-3 py-4 text-xs text-[#8A94A6]">
                  No recent checks available.
                </p>
              ) : (
                recentPolls.slice(0, 6).map((poll, idx) => {
                  const ok = poll.status.toLowerCase() === "ok";
                  return (
                    <div
                      key={`${poll.route}-${poll.polledAt}-${idx}`}
                      className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                            ok ? "bg-[#10B981]" : "bg-amber-400"
                          }`}
                        />
                        <span className="font-mono font-medium text-[#F5F7FA]">
                          {poll.route.replace("->", " → ")}
                        </span>
                        <span className="text-[11px] text-[#8A94A6]">
                          {ok ? "Checked" : "Retrying"}
                        </span>
                      </div>
                      <span className="text-[11px] tabular-nums text-[#8A94A6] shrink-0">
                        {formatIstDateTime12h(poll.polledAt)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Recent Alerts */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#F5F7FA]">
                Recent Email Alerts
              </h3>
              <button
                type="button"
                onClick={() => void loadAlerts()}
                disabled={alertsLoading}
                className="inline-flex items-center gap-1 text-[11px] text-[#8A94A6] hover:text-[#F5F7FA] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3 w-3 ${alertsLoading ? "animate-spin" : ""}`}
                />
                Refresh
              </button>
            </div>
            <div className="divide-y divide-white/[0.06] rounded-lg border border-white/[0.07] bg-[#0A0D14]">
              {alerts.length === 0 ? (
                <p className="px-3 py-4 text-xs text-[#8A94A6]">
                  No email alerts sent yet.
                </p>
              ) : (
                alerts.slice(0, 6).map((alert) => {
                  const isSent = alert.status === "sent";
                  return (
                    <div
                      key={alert.id}
                      className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-medium shrink-0 ${
                            isSent
                              ? "bg-emerald-500/12 text-emerald-300"
                              : "bg-white/[0.06] text-[#8A94A6]"
                          }`}
                        >
                          {triggerLabel(alert.triggerType)}
                        </span>
                        <span className="truncate text-[#F5F7FA]">
                          {alert.origin && alert.destination ? (
                            alert.slug ? (
                              <Link
                                href={`/route/${alert.slug}`}
                                className="font-mono hover:text-[#00CFEB]"
                              >
                                {alert.origin} → {alert.destination}
                              </Link>
                            ) : (
                              <span className="font-mono">
                                {alert.origin} → {alert.destination}
                              </span>
                            )
                          ) : (
                            <span className="text-[#8A94A6]">
                              Email notifications ready
                            </span>
                          )}
                        </span>
                        {alert.priceInr !== null && (
                          <span className="font-mono tabular-nums text-[#8A94A6]">
                            {formatCompactInr(alert.priceInr)}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] tabular-nums text-[#8A94A6] shrink-0">
                        {formatIstDateTime12h(alert.sentAt)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
