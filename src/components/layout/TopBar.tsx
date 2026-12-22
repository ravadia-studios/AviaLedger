"use client";

import React, { useEffect, useState } from "react";
import { Menu, Search, X } from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";
import { formatIstClock } from "@/lib/format";

export function TopBar({ onOpenMobileMenu }: { onOpenMobileMenu: () => void }) {
  const { searchQuery, setSearchQuery } = useRoutes();
  const [istClock, setIstClock] = useState<string>("--:--:-- IST");

  useEffect(() => {
    const updateClock = () => setIstClock(formatIstClock(new Date()));
    updateClock();
    const timer = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#0B0D12]/80 backdrop-blur-xl px-4 sm:px-6 shadow-[inset_0_-1px_0_rgba(255,255,255,0.03)]">
      <div className="flex items-center gap-3 flex-1 min-w-0 max-w-lg">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden inline-flex items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] p-2 text-zinc-300 hover:bg-white/[0.07]"
          aria-label="Open navigation menu"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="relative flex-1 min-w-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter routes by IATA, city, or carrier (e.g., DEL, 6E)..."
            aria-label="Filter routes"
            className="glass-input h-9 w-full rounded-lg pl-9 pr-8 text-xs font-mono placeholder:font-sans placeholder:text-zinc-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
              aria-label="Clear search filter"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <div
          className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#12141A]/85 px-3 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
          title="Indian Standard Time (Asia/Kolkata)"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
          <span className="font-mono text-[11px] font-medium tabular-nums text-zinc-200">
            {istClock}
          </span>
        </div>
      </div>
    </header>
  );
}
