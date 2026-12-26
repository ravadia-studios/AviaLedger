"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { RoutesProvider, useRoutes } from "@/components/providers/RoutesProvider";
import {
  PersonalizationProvider,
  usePersonalization,
} from "@/components/providers/PersonalizationProvider";
import { TopNavbar } from "@/components/layout/TopNavbar";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { LiveFareTicker } from "@/components/layout/LiveFareTicker";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { CheckoutPriceNotice } from "@/components/onboarding/CheckoutPriceNotice";
import { AddRouteModal } from "@/components/routes/AddRouteModal";
import { CONTACT_EMAIL } from "@/lib/site";

function AppFooter() {
  const pathname = usePathname();
  const router = useRouter();
  const { dataSource, isHydrating } = useRoutes();
  const { currency, timezoneShort, isConvertedCurrency } = usePersonalization();

  const handleOpenGuide = () => {
    if (pathname === "/") {
      window.dispatchEvent(new CustomEvent("avialedger:open-guide"));
    } else {
      router.push("/?guide=1");
    }
  };

  return (
    <footer className="border-t border-[#E8D6B3]/[0.09] bg-[#0B0806]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#16110D] border border-[#E8D6B3]/15">
                <BrandLogo size={20} />
              </span>
              <span className="text-sm font-semibold text-[#F6F1E9]">
                AviaLedger{" "}
                <span className="font-normal text-[#74685C]">
                  by Ravadia Studios
                </span>
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#A89C8E] max-w-xs">
              First-class automated fare monitoring &amp; instant price-drop
              alerts.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E8D6B3]/[0.10] bg-[#17120E] px-2.5 py-1 text-[11px] text-[#A89C8E]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isHydrating
                    ? "bg-[#E6C999]/70"
                    : dataSource === "live"
                      ? "bg-[#34D399]"
                      : "bg-[#74685C]"
                }`}
              />
              <span>
                {isHydrating
                  ? `Syncing · ${currency} / ${timezoneShort}`
                  : dataSource === "live"
                    ? `Live · ${currency} / ${timezoneShort}`
                    : `Offline · ${currency} / ${timezoneShort}`}
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-[#E6C999]">Product</div>
            <ul className="space-y-2 text-xs text-[#A89C8E]">
              <li>
                <Link href="/" className="hover:text-[#F6F1E9] transition-colors">
                  Routes
                </Link>
              </li>
              <li>
                <Link
                  href="/events"
                  className="hover:text-[#F6F1E9] transition-colors"
                >
                  Price Drops
                </Link>
              </li>
              <li>
                <Link
                  href="/#flight-lookup"
                  className="hover:text-[#F6F1E9] transition-colors"
                >
                  Flight Lookup
                </Link>
              </li>
              <li>
                <Link
                  href="/status"
                  className="hover:text-[#F6F1E9] transition-colors"
                >
                  System Status
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={handleOpenGuide}
                  className="hover:text-[#F6F1E9] transition-colors"
                >
                  Quick Guide
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-[#E6C999]">Data &amp; Legal</div>
            <ul className="space-y-2 text-xs text-[#A89C8E]">
              <li>
                {isConvertedCurrency
                  ? `Checked in INR · Shown in ${currency}`
                  : "Fares in INR"}
                {" · "}Times in {timezoneShort}
              </li>
              <li>
                <Link
                  href="/privacy"
                  className="hover:text-[#F6F1E9] transition-colors"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/terms"
                  className="hover:text-[#F6F1E9] transition-colors"
                >
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link
                  href="/disclaimer"
                  className="hover:text-[#F6F1E9] transition-colors"
                >
                  Fare Data Disclaimer
                </Link>
              </li>
              <li>
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="hover:text-[#F6F1E9] transition-colors"
                >
                  Support
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-[#E8D6B3]/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[#74685C]">
          <span>© 2026 Ravadia Studios · AviaLedger</span>
          <span>
            Fares as listed on Google Flights; baggage &amp; payment fees may
            vary.
          </span>
        </div>
      </div>
    </footer>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <PersonalizationProvider>
      <RoutesProvider>
        <div className="min-h-screen flex flex-col lounge-canvas text-[#F6F1E9]">
          <TopNavbar onOpenPalette={() => setPaletteOpen(true)} />
          <LiveFareTicker />
          <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 pb-20">
            {children}
          </main>
          <AppFooter />
          <CommandPalette
            open={paletteOpen}
            onClose={() => setPaletteOpen(false)}
          />
          <AddRouteModal />
          <CheckoutPriceNotice />
        </div>
      </RoutesProvider>
    </PersonalizationProvider>
  );
}
