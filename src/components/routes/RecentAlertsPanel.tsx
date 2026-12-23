"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, ChevronDown, ChevronUp, RefreshCw } from "lucide-react";
import { formatCompactInr, formatIstDateTime12h } from "@/lib/format";

interface AlertLogItem {
  id: string;
  routeId: string | null;
  origin: string | null;
  destination: string | null;
  departDate: string | null;
  slug: string | null;
  triggerType: string;
  priceInr: number | null;
  previousPriceInr: number | null;
  targetPriceInr: number | null;
  channel: string;
  recipientEmail: string | null;
  status: string;
  providerMessageId: string | null;
  errorMsg: string | null;
  sentAt: string;
}

function triggerLabel(triggerType: string): string {
  switch (triggerType) {
    case "target_hit":
      return "Target Hit";
    case "new_all_time_low":
      return "All-Time Low";
    case "price_drop":
      return "Price Drop";
    case "setup_test":
      return "Setup Test";
    default:
      return triggerType;
  }
}

export function RecentAlertsPanel() {
  const [alerts, setAlerts] = useState<AlertLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);

  const loadAlerts = useCallback(async () => {
    setLoading(true);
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
      // Keep last known snapshot on transient error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAlerts();
  }, [loadAlerts]);

  const sentCount = alerts.filter((a) => a.status === "sent").length;

  return (
    <section className="glass-panel rounded-xl overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Bell className="h-3.5 w-3.5 text-[#00B8EE]" />
          <h2 className="text-xs font-semibold text-zinc-100">
            Recent Email Alerts
          </h2>
          <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-zinc-400">
            {sentCount} sent
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadAlerts()}
            disabled={loading}
            aria-label="Refresh alerts"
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
            {expanded ? "Hide" : "View Ledger"}
            {expanded ? (
              <ChevronUp className="h-3 w-3" />
            ) : (
              <ChevronDown className="h-3 w-3" />
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-white/[0.07] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-white/[0.06] bg-white/[0.015] text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                <th className="py-2 pl-4 pr-2">Trigger</th>
                <th className="py-2 px-2">Corridor</th>
                <th className="py-2 px-2 text-right">Fare ₹</th>
                <th className="py-2 px-2">Status</th>
                <th className="py-2 px-2">Recipient</th>
                <th className="py-2 pl-2 pr-4 text-right">Sent (IST)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-[11px]">
              {alerts.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 px-4 text-center text-zinc-500"
                  >
                    No email alerts logged yet.
                  </td>
                </tr>
              ) : (
                alerts.map((alert) => {
                  const isSent = alert.status === "sent";
                  return (
                    <tr
                      key={alert.id}
                      className="hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="py-2.5 pl-4 pr-2 whitespace-nowrap">
                        <span className="rounded border border-[#00B8EE]/30 bg-[#00B8EE]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#38BDF8]">
                          {triggerLabel(alert.triggerType)}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap font-mono text-zinc-200">
                        {alert.origin && alert.destination ? (
                          alert.slug ? (
                            <Link
                              href={`/route/${alert.slug}`}
                              className="hover:text-[#38BDF8] transition-colors"
                            >
                              {alert.origin} → {alert.destination}
                            </Link>
                          ) : (
                            `${alert.origin} → ${alert.destination}`
                          )
                        ) : (
                          <span className="text-zinc-400">System</span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-zinc-200 whitespace-nowrap">
                        {alert.priceInr !== null
                          ? formatCompactInr(alert.priceInr)
                          : "—"}
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase ${
                            isSent
                              ? "border-[#10B981]/35 bg-[#10B981]/10 text-[#34D399]"
                              : "border-[#F59E0B]/35 bg-[#F59E0B]/10 text-[#FBBF24]"
                          }`}
                        >
                          {alert.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 font-mono text-[10px] text-zinc-400 whitespace-nowrap">
                        {alert.recipientEmail ?? "—"}
                      </td>
                      <td className="py-2.5 pl-2 pr-4 text-right font-mono text-[10px] tabular-nums text-zinc-400 whitespace-nowrap">
                        {formatIstDateTime12h(alert.sentAt)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
