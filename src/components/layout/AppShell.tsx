"use client";

import React from "react";
import Link from "next/link";
import { RoutesProvider, useRoutes } from "@/components/providers/RoutesProvider";
import { AviaLogoMark, TopNavbar } from "@/components/layout/TopNavbar";
import { AddRouteModal } from "@/components/routes/AddRouteModal";

function AppFooter() {
  const { dataSource } = useRoutes();

  return (
    <footer className="border-t border-white/[0.06] bg-[#05070B]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
          {/* Left: Brand */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <AviaLogoMark size={24} />
              <span className="text-sm font-semibold text-white">
                AviaLedger{" "}
                <span className="font-normal text-zinc-500">
                  by Ravadia Studios
                </span>
              </span>
            </div>
            <p className="text-xs leading-relaxed text-zinc-400 max-w-xs">
              Zero-cost automated flight fare monitoring &amp; price-drop alerts
              in INR.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] text-zinc-300">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  dataSource === "neon" ? "bg-[#10B981]" : "bg-zinc-500"
                }`}
              />
              <span>
                {dataSource === "neon"
                  ? "Live · INR / IST"
                  : "Preview · INR / IST"}
              </span>
            </div>
          </div>

          {/* Middle: Product */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-white">Product</div>
            <ul className="space-y-2 text-xs text-zinc-400">
              <li>
                <Link href="/" className="hover:text-white transition-colors">
                  Routes
                </Link>
              </li>
              <li>
                <Link
                  href="/events"
                  className="hover:text-white transition-colors"
                >
                  Price Drops
                </Link>
              </li>
              <li>
                <Link
                  href="/status"
                  className="hover:text-white transition-colors"
                >
                  System Status
                </Link>
              </li>
            </ul>
          </div>

          {/* Right: Data */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-white">Data</div>
            <ul className="space-y-2 text-xs text-zinc-400">
              <li>Fares in INR · Times in IST</li>
              <li>Automated fare checks</li>
              <li>One-click unsubscribe alerts</li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-zinc-500">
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
  return (
    <RoutesProvider>
      <div className="min-h-screen flex flex-col canvas-glow text-[#F4F6FA]">
        <TopNavbar />
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-20">
          {children}
        </main>
        <AppFooter />
        <AddRouteModal />
      </div>
    </RoutesProvider>
  );
}
