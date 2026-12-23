"use client";

import React from "react";
import { Menu, Search, X } from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";

export function TopBar({ onOpenMobileMenu }: { onOpenMobileMenu: () => void }) {
  const { searchQuery, setSearchQuery } = useRoutes();

  return (
    <header className="sticky top-0 z-30 shrink-0 flex h-16 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#0A0D14]/95 backdrop-blur-md px-4 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3 flex-1 min-w-0 max-w-md">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden inline-flex items-center justify-center rounded-lg border border-white/[0.1] bg-[#0D1118] p-2 text-[#F5F7FA] hover:border-white/[0.2]"
          aria-label="Open navigation menu"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="relative flex-1 min-w-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#8A94A6]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search routes or cities, e.g. DEL, Mumbai, Dubai..."
            aria-label="Search routes or cities"
            className="glass-input h-9 w-full rounded-lg pl-9 pr-8 text-xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8A94A6] hover:text-[#F5F7FA]"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="hidden sm:flex items-center gap-2 text-[11px] font-medium text-[#8A94A6] shrink-0">
        <span>Prices in INR · Times in IST</span>
      </div>
    </header>
  );
}
