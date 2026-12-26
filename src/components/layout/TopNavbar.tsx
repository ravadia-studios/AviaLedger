"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Globe, Plus, RotateCcw, Search } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { ScrollProgressBar } from "@/components/ui/MotionPrimitives";
import { useRoutes } from "@/components/providers/RoutesProvider";
import { usePersonalization } from "@/components/providers/PersonalizationProvider";
import { REGION_PRESETS } from "@/lib/geo";

const NAV_ITEMS = [
  { href: "/", label: "Routes", match: (p: string) => p === "/" || p.startsWith("/route/") },
  { href: "/events", label: "Drops", match: (p: string) => p.startsWith("/events") },
  { href: "/#flight-lookup", label: "Lookup", match: () => false },
  { href: "/status", label: "Status", match: (p: string) => p.startsWith("/status") },
] as const;

export function TopNavbar({ onOpenPalette }: { onOpenPalette: () => void }) {
  const pathname = usePathname();
  const { openAddModal, dataSource } = useRoutes();
  const {
    country,
    currency,
    timezoneShort,
    detectedCountryName,
    fxSource,
    isConvertedCurrency,
    isManualRegion,
    setRegionPreference,
    resetRegionToAuto,
  } = usePersonalization();

  const [regionOpen, setRegionOpen] = useState(false);
  const popoverWrapperRef = useRef<HTMLDivElement | null>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement | null>(null);
  const mobilePopoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!regionOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        popoverWrapperRef.current?.contains(target) ||
        mobileTriggerRef.current?.contains(target) ||
        mobilePopoverRef.current?.contains(target)
      ) {
        return;
      }
      setRegionOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setRegionOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [regionOpen]);

  const liveDotClass =
    dataSource === "live" ? "bg-[#34D399]" : "bg-[#E6C999]/75";

  const handleLogoClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    if (window.location.pathname === "/" && !window.location.search) {
      window.location.reload();
    } else {
      window.location.assign("/");
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-[#0D0A08]/88 backdrop-blur-md border-b border-[#E8D6B3]/[0.09]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        <div className="flex h-16 items-center justify-between gap-3">
          {/* Left: Split-Wing Ledger "A" Brand Lockup (full refresh to homepage) */}
          <a
            href="/"
            aria-label="AviaLedger home, refresh page"
            onClick={handleLogoClick}
            className="flex items-center gap-2.5 shrink-0 group"
          >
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
          </a>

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

          {/* Right: Region Pill + Cmd+K Pill + Champagne CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <div ref={popoverWrapperRef} className="relative hidden sm:block">
              <button
                type="button"
                data-tour="region-switcher"
                aria-haspopup="dialog"
                aria-expanded={regionOpen}
                onClick={() => setRegionOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#17120E] border border-[#E8D6B3]/[0.12] hover:border-[#E8D6B3]/30 px-3 py-1.5 text-[11px] font-medium text-[#E6C999] hover:text-[#F6F1E9] transition-colors whitespace-nowrap"
              >
                <span className={`h-1.5 w-1.5 rounded-full ${liveDotClass}`} />
                <span className="tabular-nums">
                  {country} · {currency} · {timezoneShort}
                </span>
                <ChevronDown
                  className={`h-3 w-3 text-[#A89C8E] transition-transform ${
                    regionOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {regionOpen && (
                <div
                  role="dialog"
                  aria-label="Region and currency preferences"
                  className="hidden sm:block absolute right-0 top-full mt-2 w-[300px] rounded-2xl border border-[#E8D6B3]/20 bg-[#15100C] p-3.5 shadow-[0_24px_64px_rgba(0,0,0,0.85)] z-50"
                >
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E8D6B3]/[0.09]">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#F6F1E9]">
                        <Globe className="h-3.5 w-3.5 text-[#E6C999]" />
                        <span>Region &amp; Currency</span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-[#A89C8E] truncate">
                        Auto-detected: {detectedCountryName}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        resetRegionToAuto();
                        setRegionOpen(false);
                      }}
                      disabled={!isManualRegion}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-medium transition-colors shrink-0 ${
                        isManualRegion
                          ? "border-[#E6C999]/30 bg-[#221B15] text-[#E6C999] hover:border-[#E6C999]/50"
                          : "border-[#E8D6B3]/[0.08] bg-[#19130E] text-[#74685C] cursor-default"
                      }`}
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                      Auto
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-1.5">
                    {REGION_PRESETS.map((preset) => {
                      const active = currency === preset.currency;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setRegionPreference(preset);
                            setRegionOpen(false);
                          }}
                          className={`rounded-xl border px-2.5 py-2 text-left transition-colors ${
                            active
                              ? "border-[#E6C999]/45 bg-[#2B221A] text-[#F6F1E9]"
                              : "border-[#E8D6B3]/[0.09] bg-[#110D0A] text-[#A89C8E] hover:border-[#E8D6B3]/25 hover:text-[#F6F1E9]"
                          }`}
                        >
                          <div className="text-[11px] font-semibold leading-tight">
                            {preset.shortLabel}
                          </div>
                          <div
                            className={`mt-0.5 text-[10px] tabular-nums ${
                              active ? "text-[#E6C999]" : "text-[#74685C]"
                            }`}
                          >
                            {preset.symbol} {preset.currency} · {preset.timezoneLabel}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {isConvertedCurrency && (
                    <p className="mt-2.5 pt-2.5 border-t border-[#E8D6B3]/[0.08] text-[10px] leading-snug text-[#74685C]">
                      Fares checked in INR · converted at{" "}
                      {fxSource === "live" ? "live" : "fallback"} indicative
                      rates.
                    </p>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onOpenPalette}
              title="Quick search (Ctrl+K / ⌘K)"
              className="hidden lg:inline-flex items-center gap-2 rounded-full bg-[#17120E] border border-[#E8D6B3]/[0.12] hover:border-[#E8D6B3]/28 px-3.5 py-1.5 text-[11px] font-medium text-[#A89C8E] hover:text-[#F6F1E9] transition-colors whitespace-nowrap"
            >
              <Search className="h-3.5 w-3.5 text-[#E6C999]" />
              <span>Search</span>
              <span className="rounded bg-[#221B15] px-1.5 py-0.5 text-[10px] text-[#74685C]">
                ⌘K
              </span>
            </button>

            <button
              type="button"
              data-tour="track-flight"
              onClick={() => openAddModal()}
              className="btn-champagne inline-flex items-center gap-1.5 rounded-full px-3.5 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold shrink-0"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>Track Flight</span>
            </button>
          </div>
        </div>

        {/* Mobile Pill Nav + Compact Region/Search Controls */}
        <nav
          aria-label="Mobile navigation"
          className="flex md:hidden items-center justify-between gap-1.5 pb-3"
        >
          <div className="inline-flex items-center gap-0.5 rounded-full bg-[#19130E]/90 border border-[#E8D6B3]/[0.10] p-1 min-w-0">
            {NAV_ITEMS.map(({ href, label, match }) => {
              const active = match(pathname);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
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

          <div className="flex items-center gap-1 shrink-0">
            <button
              ref={mobileTriggerRef}
              type="button"
              data-tour="region-switcher"
              aria-haspopup="dialog"
              aria-expanded={regionOpen}
              onClick={() => setRegionOpen((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-full bg-[#17120E] border border-[#E8D6B3]/[0.14] px-2 py-1 text-[10px] font-medium text-[#E6C999] whitespace-nowrap"
            >
              <span className={`h-1.5 w-1.5 rounded-full ${liveDotClass}`} />
              <span className="tabular-nums">{currency}</span>
              <ChevronDown className="h-2.5 w-2.5 text-[#A89C8E]" />
            </button>
            <button
              type="button"
              onClick={onOpenPalette}
              aria-label="Quick search"
              className="inline-flex items-center justify-center rounded-full bg-[#17120E] border border-[#E8D6B3]/[0.12] h-7 w-7 text-[#E6C999] shrink-0"
            >
              <Search className="h-3 w-3" />
            </button>
          </div>
        </nav>

        {/* Mobile-safe Region Popover anchored cleanly inside viewport */}
        {regionOpen && (
          <div
            ref={mobilePopoverRef}
            role="dialog"
            aria-label="Region and currency preferences"
            className="sm:hidden fixed left-4 right-4 top-[116px] z-50 rounded-2xl border border-[#E8D6B3]/22 bg-[#15100C] p-3.5 shadow-[0_24px_64px_rgba(0,0,0,0.9)]"
          >
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E8D6B3]/[0.09]">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F6F1E9]">
                  <Globe className="h-3.5 w-3.5 text-[#E6C999]" />
                  <span>Region &amp; Currency</span>
                </div>
                <div className="mt-0.5 text-[10px] text-[#A89C8E] truncate">
                  Auto-detected: {detectedCountryName} · {timezoneShort}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  resetRegionToAuto();
                  setRegionOpen(false);
                }}
                disabled={!isManualRegion}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-medium shrink-0 ${
                  isManualRegion
                    ? "border-[#E6C999]/30 bg-[#221B15] text-[#E6C999]"
                    : "border-[#E8D6B3]/[0.08] bg-[#19130E] text-[#74685C]"
                }`}
              >
                <RotateCcw className="h-2.5 w-2.5" />
                Auto
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              {REGION_PRESETS.map((preset) => {
                const active = currency === preset.currency;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setRegionPreference(preset);
                      setRegionOpen(false);
                    }}
                    className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                      active
                        ? "border-[#E6C999]/45 bg-[#2B221A] text-[#F6F1E9]"
                        : "border-[#E8D6B3]/[0.09] bg-[#110D0A] text-[#A89C8E]"
                    }`}
                  >
                    <div className="text-xs font-semibold leading-tight">
                      {preset.shortLabel}
                    </div>
                    <div
                      className={`mt-0.5 text-[10px] tabular-nums ${
                        active ? "text-[#E6C999]" : "text-[#74685C]"
                      }`}
                    >
                      {preset.symbol} {preset.currency} · {preset.timezoneLabel}
                    </div>
                  </button>
                );
              })}
            </div>

            {isConvertedCurrency && (
              <p className="mt-2.5 pt-2.5 border-t border-[#E8D6B3]/[0.08] text-[10px] leading-snug text-[#74685C]">
                Fares checked in INR · converted at{" "}
                {fxSource === "live" ? "live" : "fallback"} indicative rates.
              </p>
            )}
          </div>
        )}
      </div>
      {/* Pinned cleanly to the bottom edge of the full sticky header on desktop & mobile */}
      <ScrollProgressBar />
    </header>
  );
}
