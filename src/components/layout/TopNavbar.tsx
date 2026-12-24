"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { ScrollProgressBar } from "@/components/ui/MotionPrimitives";
import { useRoutes } from "@/components/providers/RoutesProvider";

const NAV_ITEMS = [
  { href: "/", label: "Routes", match: (p: string) => p === "/" || p.startsWith("/route/") },
  { href: "/events", label: "Drops", match: (p: string) => p.startsWith("/events") },
  { href: "/#flight-lookup", label: "Lookup", match: () => false },
  { href: "/status", label: "Status", match: (p: string) => p.startsWith("/status") },
] as const;

export function TopNavbar({ onOpenPalette }: { onOpenPalette: () => void }) {
  const pathname = usePathname();
  const { openAddModal } = useRoutes();

  return (
    <header className="sticky top-0 z-40 w-full bg-[#0D0A08]/88 backdrop-blur-md border-b border-[#E8D6B3]/[0.09]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Left: Split-Wing Ledger "A" Brand Lockup */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#16110D] border border-[#E8D6B3]/15">
              <BrandLogo size={24} />
            </span>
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
      {/* Pinned cleanly to the bottom edge of the full sticky header on desktop & mobile */}
      <ScrollProgressBar />
    </header>
  );
}
