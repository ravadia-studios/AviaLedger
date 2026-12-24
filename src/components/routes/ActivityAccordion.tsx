"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, RefreshCw } from "lucide-react";
import { usePersonalization } from "@/components/providers/PersonalizationProvider";

interface AlertLogItem {
  id: string;
  origin: string | null;
  destination: string | null;
  slug: string | null;
  triggerType: string;
  priceInr: number | null;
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
  const { formatFare, formatDateTime } = usePersonalization();
  const [expanded, setExpanded] = useState(false);
  const [alerts, setAlerts] = useState<AlertLogItem[]>([]);
  const [alertsLoading, setAlertsLoading] = useState(false);

  const abortRef = React.useRef<AbortController | null>(null);

  const loadAlerts = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setAlertsLoading(true);
    try {
      const res = await fetch("/api/alerts", {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        ok?: boolean;
        alerts?: AlertLogItem[];
      };
      if (!controller.signal.aborted && json.ok && Array.isArray(json.alerts)) {
        setAlerts(json.alerts);
      }
    } catch {
      // ignore transient error or abort
    } finally {
      if (abortRef.current === controller) {
        setAlertsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (expanded) {
      void loadAlerts();
    }
    return () => {
      abortRef.current?.abort();
    };
  }, [expanded, loadAlerts]);

  return (
    <section className="glass-panel rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[#1B1510] transition-colors"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-semibold text-[#F6F1E9]">
            Activity &amp; System Status
          </span>
          <span className="text-[11px] text-[#A89C8E]">
            Recent fare checks and sent email alerts
          </span>
        </div>
        {expanded ? (
          <ChevronUp className="h-4 w-4 text-[#A89C8E]" />
        ) : (
          <ChevronDown className="h-4 w-4 text-[#A89C8E]" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-[#E8D6B3]/[0.09] p-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Recent Checks */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#E6C999]">
                Recent Fare Checks
              </h3>
              <button
                type="button"
                onClick={onRefreshHealth}
                disabled={healthLoading}
                className="inline-flex items-center gap-1 text-[11px] text-[#A89C8E] hover:text-[#F6F1E9] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3 w-3 ${healthLoading ? "animate-spin" : ""}`}
                />
                Refresh
              </button>
            </div>
            <div className="divide-y divide-[#E8D6B3]/[0.08] rounded-xl border border-[#E8D6B3]/[0.09] bg-[#110D0A]">
              {recentPolls.length === 0 ? (
                <p className="px-3.5 py-4 text-xs text-[#A89C8E]">
                  No recent checks available.
                </p>
              ) : (
                recentPolls.slice(0, 6).map((poll, idx) => {
                  const ok = poll.status.toLowerCase() === "ok";
                  return (
                    <div
                      key={`${poll.route}-${poll.polledAt}-${idx}`}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                            ok ? "bg-[#34D399]" : "bg-[#E6C999]"
                          }`}
                        />
                        <span className="font-semibold text-[#F6F1E9] tabular-nums">
                          {poll.route.replace("->", " → ")}
                        </span>
                        <span className="text-[11px] text-[#A89C8E]">
                          {ok ? "Checked" : "Retrying"}
                        </span>
                      </div>
                      <span className="text-[11px] tabular-nums text-[#74685C] shrink-0">
                        {formatDateTime(poll.polledAt)}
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
              <h3 className="text-xs font-semibold text-[#E6C999]">
                Recent Email Alerts
              </h3>
              <button
                type="button"
                onClick={() => void loadAlerts()}
                disabled={alertsLoading}
                className="inline-flex items-center gap-1 text-[11px] text-[#A89C8E] hover:text-[#F6F1E9] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3 w-3 ${alertsLoading ? "animate-spin" : ""}`}
                />
                Refresh
              </button>
            </div>
            <div className="divide-y divide-[#E8D6B3]/[0.08] rounded-xl border border-[#E8D6B3]/[0.09] bg-[#110D0A]">
              {alerts.length === 0 ? (
                <p className="px-3.5 py-4 text-xs text-[#A89C8E]">
                  No email alerts sent yet.
                </p>
              ) : (
                alerts.slice(0, 6).map((alert) => {
                  const isSent = alert.status === "sent";
                  return (
                    <div
                      key={alert.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium shrink-0 ${
                            isSent
                              ? "bg-[#34D399]/12 text-[#34D399]"
                              : "bg-[#221B15] text-[#A89C8E]"
                          }`}
                        >
                          {triggerLabel(alert.triggerType)}
                        </span>
                        <span className="truncate text-[#F6F1E9]">
                          {alert.origin && alert.destination ? (
                            alert.slug ? (
                              <Link
                                href={`/route/${alert.slug}`}
                                className="font-semibold hover:text-[#E6C999]"
                              >
                                {alert.origin} → {alert.destination}
                              </Link>
                            ) : (
                              <span className="font-semibold">
                                {alert.origin} → {alert.destination}
                              </span>
                            )
                          ) : (
                            <span className="text-[#A89C8E]">
                              Email notifications ready
                            </span>
                          )}
                        </span>
                        {alert.priceInr !== null && (
                          <span className="tabular-nums text-[#A89C8E]">
                            {formatFare(alert.priceInr)}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] tabular-nums text-[#74685C] shrink-0">
                        {formatDateTime(alert.sentAt)}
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
