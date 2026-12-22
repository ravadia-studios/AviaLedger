"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  LayoutGrid,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Radar,
  X,
} from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: LayoutGrid },
  { href: "/events", label: "Anomaly Feed", icon: Radar },
  { href: "/status", label: "Poller Health", icon: Activity },
] as const;

function AviaLogoMark() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      className="shrink-0"
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="20"
        height="20"
        rx="5"
        fill="#0D1117"
        stroke="rgba(255,255,255,0.16)"
        strokeWidth="1"
      />
      <path
        d="M5.5 15.5H9V11.5H13.5V8H18.5"
        stroke="#00B8EE"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="18.5" cy="8" r="1.5" fill="#10B981" />
    </svg>
  );
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();
  const { openAddModal, allAnomalies, dataSource } = useRoutes();

  const recentDropsCount = allAnomalies.filter(
    (a) => a.type === "ERROR_FARE" || a.type === "GENUINE_DROP"
  ).length;

  const isNavActive = (href: string) => {
    if (href === "/") return pathname === "/" || pathname.startsWith("/route/");
    return pathname.startsWith(href);
  };

  const sidebarContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col justify-between bg-[#0E1016]/85 backdrop-blur-xl border-r border-white/[0.08] shadow-[inset_-1px_0_0_rgba(255,255,255,0.03)]">
      <div>
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between px-4 border-b border-white/[0.07]">
          <Link
            href="/"
            onClick={isMobile ? onCloseMobile : undefined}
            className="flex items-center gap-2.5 min-w-0"
          >
            <AviaLogoMark />
            {(!collapsed || isMobile) && (
              <div className="min-w-0">
                <div className="text-sm font-semibold tracking-tight text-zinc-100 leading-none">
                  AviaLedger
                </div>
                <div className="mt-1 text-[10px] font-medium tracking-[0.14em] text-zinc-500 uppercase leading-none">
                  Ravadia Studios
                </div>
              </div>
            )}
          </Link>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100 transition-colors"
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="hidden lg:inline-flex rounded-lg p-1.5 text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200 transition-colors"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        {/* Primary Action Button */}
        <div className="p-3">
          <button
            type="button"
            onClick={() => {
              if (isMobile) onCloseMobile();
              openAddModal();
            }}
            className={`w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#00B8EE]/45 bg-[#00B8EE]/12 hover:bg-[#00B8EE]/20 text-[#38BDF8] font-medium text-xs transition-colors shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] ${
              collapsed && !isMobile ? "h-9 px-0" : "h-9 px-3"
            }`}
            title="Track Route"
          >
            <Plus className="h-4 w-4 shrink-0" />
            {(!collapsed || isMobile) && <span>Track Route</span>}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="px-2.5 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = isNavActive(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={isMobile ? onCloseMobile : undefined}
                title={collapsed && !isMobile ? label : undefined}
                className={`relative flex items-center gap-3 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? "bg-white/[0.06] text-zinc-100 border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
                    : "text-zinc-400 border border-transparent hover:bg-white/[0.03] hover:text-zinc-200"
                } ${collapsed && !isMobile ? "justify-center" : ""}`}
              >
                {active && (
                  <span
                    className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-[#00B8EE]"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-[#00B8EE]" : "text-zinc-400"
                  }`}
                />
                {(!collapsed || isMobile) && (
                  <span className="flex-1 truncate">{label}</span>
                )}
                {(!collapsed || isMobile) && href === "/events" && recentDropsCount > 0 && (
                  <span className="rounded bg-[#10B981]/15 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[#10B981] border border-[#10B981]/25">
                    {recentDropsCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Footer Info */}
      <div className="p-3 border-t border-white/[0.07]">
        {!collapsed || isMobile ? (
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>Market POS</span>
              <span className="font-mono text-zinc-200">IN · INR</span>
            </div>
            <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-500">
              <span>Database</span>
              {dataSource === "neon" ? (
                <span className="inline-flex items-center gap-1 rounded bg-[#10B981]/12 border border-[#10B981]/30 px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#34D399]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                  LIVE DB
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded bg-white/[0.04] border border-white/[0.09] px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-400">
                  MOCK
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="text-center font-mono text-[10px] text-zinc-500">
            INR
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Rail */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ease-out sticky top-0 h-screen z-30 ${
          collapsed ? "w-[72px]" : "w-[232px]"
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative h-full w-[248px] max-w-[85vw]">
            {sidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
