"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";

const NAV_ITEMS = [
  { href: "/", label: "Routes", match: (p: string) => p === "/" || p.startsWith("/route/") },
  { href: "/events", label: "Drops", match: (p: string) => p.startsWith("/events") },
  { href: "/#flight-lookup", label: "Lookup", match: () => false },
  { href: "/status", label: "Status", match: (p: string) => p.startsWith("/status") },
] as const;

export function AviaLogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className="shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="crestGold" x1="4" y1="6" x2="28" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F3E1BF" />
          <stop offset="100%" stopColor="#D4AE6A" />
        </linearGradient>
      </defs>
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="9"
        fill="#19130E"
        stroke="rgba(232,214,179,0.22)"
        strokeWidth="1"
      />
      <path
        d="M6 19.5C10.5 18.8 14.5 16.5 19.5 11.5L26 9.5C23.5 13 20.2 16.2 16.4 18.4L21.5 19.8L19.6 21.6L13.5 20C10.9 21.1 8.4 21.6 6 21.8V19.5Z"
        fill="url(#crestGold)"
      />
      <path
        d="M8 14.2C11.4 13.7 14.4 12.6 17.5 10.6"
        stroke="#E6C999"
        strokeOpacity="0.6"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function TopNavbar({ onOpenPalette }: { onOpenPalette: () => void }) {
  const pathname = usePathname();
  const { openAddModal } = useRoutes();

  return (
    <header className="sticky top-0 z-40 w-full bg-[#0D0A08]/88 backdrop-blur-md border-b border-[#E8D6B3]/[0.09]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Left: Brand Crest */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <AviaLogoMark />
            <div className="leading-none">
              <div className="text-[15px] font-semibold tracking-tight text-[#F6F1E9] group-hover:text-[#E6C999] transition-colors">
                AviaLedger
              </div>
              <div className="mt-0.5 text-[10px] tracking-[0.06em] text-[#74685C]">
                by Ravadia Studios
              </div>
            </div>
          </Link>

          {/* Center: Smoked-Bronze Pill Nav */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1 rounded-full bg-[#19130E]/90 border border-[#E8D6B3]/[0.10] p-1"
          >
            {NAV_ITEMS.map(({ href, label, match }) => {
              const active = match(pathname);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? "bg-[#2B221A] text-[#F6F1E9] border border-[#E8D6B3]/[0.14]"
                      : "text-[#A89C8E] border border-transparent hover:text-[#F6F1E9]"
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          {/* Right: Cmd+K Pill + Champagne CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenPalette}
              title="Quick search (Ctrl+K / ⌘K)"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#17120E] border border-[#E8D6B3]/[0.12] hover:border-[#E8D6B3]/28 px-3 py-1.5 text-[11px] font-medium text-[#A89C8E] hover:text-[#F6F1E9] transition-colors"
            >
              <Search className="h-3 w-3 text-[#E6C999]" />
              <span>⌘K</span>
            </button>

            <button
              type="button"
              onClick={() => openAddModal()}
              className="btn-champagne inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs sm:text-sm font-semibold shrink-0"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>Track Flight</span>
            </button>
          </div>
        </div>

        {/* Mobile Pill Nav */}
        <nav
          aria-label="Mobile navigation"
          className="flex md:hidden items-center justify-between gap-2 pb-3 overflow-x-auto"
        >
          <div className="inline-flex items-center gap-1 rounded-full bg-[#19130E]/90 border border-[#E8D6B3]/[0.10] p-1">
            {NAV_ITEMS.map(({ href, label, match }) => {
              const active = match(pathname);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`rounded-full px-3.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? "bg-[#2B221A] text-[#F6F1E9] border border-[#E8D6B3]/[0.14]"
                      : "text-[#A89C8E] border border-transparent hover:text-[#F6F1E9]"
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </div>
          <button
            type="button"
            onClick={onOpenPalette}
            aria-label="Quick search"
            className="inline-flex items-center gap-1 rounded-full bg-[#17120E] border border-[#E8D6B3]/[0.12] px-2.5 py-1 text-[11px] text-[#E6C999] shrink-0"
          >
            <Search className="h-3 w-3" />
          </button>
        </nav>
      </div>
    </header>
  );
}
