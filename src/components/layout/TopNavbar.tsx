"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";

const NAV_ITEMS = [
  { href: "/", label: "Routes" },
  { href: "/events", label: "Price Drops" },
  { href: "/status", label: "Status" },
] as const;

export function AviaLogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      className="shrink-0"
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="26"
        height="26"
        rx="8"
        fill="#0D131D"
        stroke="rgba(255,255,255,0.16)"
        strokeWidth="1"
      />
      <path
        d="M6.5 18.5H10.5V13.5H15.5V9.5H21.5"
        stroke="#00B8EE"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="21.5" cy="9.5" r="2" fill="#34D399" />
    </svg>
  );
}

export function TopNavbar() {
  const pathname = usePathname();
  const { openAddModal } = useRoutes();

  const isNavActive = (href: string) => {
    if (href === "/") return pathname === "/" || pathname.startsWith("/route/");
    return pathname.startsWith(href);
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/[0.06] bg-[#05070B]/80 backdrop-blur-xl">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Left: Brand */}
          <Link
            href="/"
            className="flex items-center gap-2.5 shrink-0 group"
          >
            <AviaLogoMark />
            <span className="text-[15px] font-semibold tracking-tight text-white group-hover:text-[#00CFEB] transition-colors">
              AviaLedger
            </span>
          </Link>

          {/* Center: Pill Navigation (Desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden sm:flex items-center gap-1 rounded-full bg-white/[0.04] border border-white/[0.08] p-1"
          >
            {NAV_ITEMS.map(({ href, label }) => {
              const active = isNavActive(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? "bg-white/[0.11] text-white"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          {/* Right: Single Primary CTA */}
          <button
            type="button"
            onClick={() => openAddModal()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#00B8EE] hover:bg-[#19C7FA] text-[#041016] font-semibold px-4 py-1.5 text-sm shadow-[0_0_24px_rgba(0,184,238,0.22)] transition-colors shrink-0"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>Track Route</span>
          </button>
        </div>

        {/* Mobile Pill Nav */}
        <nav
          aria-label="Mobile navigation"
          className="flex sm:hidden items-center gap-1 pb-3 overflow-x-auto"
        >
          <div className="inline-flex items-center gap-1 rounded-full bg-white/[0.04] border border-white/[0.08] p-1">
            {NAV_ITEMS.map(({ href, label }) => {
              const active = isNavActive(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`rounded-full px-3.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? "bg-white/[0.11] text-white"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </header>
  );
}
