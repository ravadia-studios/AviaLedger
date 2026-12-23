"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  PanelLeftClose,
  PanelLeftOpen,
  Plane,
  Plus,
  TrendingDown,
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
  { href: "/", label: "Routes", icon: Plane },
  { href: "/events", label: "Price Drops", icon: TrendingDown },
  { href: "/status", label: "System Status", icon: Activity },
] as const;

function AviaLogoMark() {
  return (
    <svg
      width="26"
      height="26"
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
        rx="6"
        fill="#0D1118"
        stroke="rgba(255,255,255,0.14)"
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
  const { openAddModal, dataSource } = useRoutes();

  const isNavActive = (href: string) => {
    if (href === "/") return pathname === "/" || pathname.startsWith("/route/");
    return pathname.startsWith(href);
  };

  const sidebarContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col justify-between bg-[#0A0D14] border-r border-white/[0.08]">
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
                <div className="text-sm font-semibold tracking-tight text-[#F5F7FA] leading-none">
                  AviaLedger
                </div>
                <div className="mt-1 text-[10px] text-[#8A94A6] leading-none">
                  by Ravadia Studios
                </div>
              </div>
            )}
          </Link>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded-lg p-1.5 text-[#8A94A6] hover:bg-white/[0.06] hover:text-[#F5F7FA] transition-colors"
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="hidden lg:inline-flex rounded-lg p-1.5 text-[#8A94A6] hover:bg-white/[0.06] hover:text-[#F5F7FA] transition-colors"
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
        <div className="p-3.5">
          <button
            type="button"
            onClick={() => {
              if (isMobile) onCloseMobile();
              openAddModal();
            }}
            className={`w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#00B8EE] hover:bg-[#00CFEB] text-[#05070A] font-semibold text-xs transition-colors ${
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
                className={`relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                  active
                    ? "bg-white/[0.06] text-[#F5F7FA] border border-white/[0.08]"
                    : "text-[#8A94A6] border border-transparent hover:bg-white/[0.03] hover:text-[#F5F7FA]"
                } ${collapsed && !isMobile ? "justify-center px-0" : ""}`}
              >
                {active && (
                  <span
                    className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-[#00B8EE]"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-[#00B8EE]" : "text-[#8A94A6]"
                  }`}
                />
                {(!collapsed || isMobile) && (
                  <span className="flex-1 truncate">{label}</span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Minimal One-Line Footer */}
      <div className="px-4 py-3.5 border-t border-white/[0.07]">
        {!collapsed || isMobile ? (
          <div className="flex items-center gap-2 text-[11px] text-[#8A94A6]">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                dataSource === "neon" ? "bg-[#10B981]" : "bg-[#8A94A6]"
              }`}
            />
            <span>{dataSource === "neon" ? "Live · INR" : "Preview · INR"}</span>
          </div>
        ) : (
          <div className="flex justify-center" title="Live · INR">
            <span
              className={`h-2 w-2 rounded-full ${
                dataSource === "neon" ? "bg-[#10B981]" : "bg-[#8A94A6]"
              }`}
            />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ease-out sticky top-0 h-screen z-40 ${
          collapsed ? "w-[72px]" : "w-[228px]"
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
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
