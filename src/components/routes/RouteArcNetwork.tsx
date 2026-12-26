"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Plus } from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";
import { usePersonalization } from "@/components/providers/PersonalizationProvider";
import { getAirportCityName } from "@/lib/airports";
import { formatDisplayDate } from "@/lib/format";
import type { HubLabelPos, RegionalHub } from "@/lib/regions";
import type { TrackedRoute } from "@/lib/types";
import {
  AnimatedCounter,
  AnimatedCurrency,
  RevealOnScroll,
} from "@/components/ui/MotionPrimitives";

// Global Live mode fallback coordinates (viewBox 0 0 640 320)
const GLOBAL_HUB_COORDS: Record<string, RegionalHub> = {
  SFO: { code: "SFO", x: 52, y: 122, labelPos: "top" },
  LAX: { code: "LAX", x: 66, y: 162, labelPos: "bottom" },
  ORD: { code: "ORD", x: 108, y: 112, labelPos: "top" },
  JFK: { code: "JFK", x: 142, y: 124, labelPos: "top" },
  MIA: { code: "MIA", x: 132, y: 174, labelPos: "bottom" },
  LHR: { code: "LHR", x: 248, y: 82, labelPos: "top" },
  MAN: { code: "MAN", x: 244, y: 66, labelPos: "left" },
  EDI: { code: "EDI", x: 246, y: 50, labelPos: "top" },
  CDG: { code: "CDG", x: 268, y: 104, labelPos: "bottom" },
  AMS: { code: "AMS", x: 274, y: 82, labelPos: "right" },
  FRA: { code: "FRA", x: 294, y: 98, labelPos: "right" },
  BCN: { code: "BCN", x: 264, y: 132, labelPos: "bottom" },
  DXB: { code: "DXB", x: 356, y: 148, labelPos: "top" },
  AUH: { code: "AUH", x: 344, y: 170, labelPos: "bottom" },
  DOH: { code: "DOH", x: 326, y: 152, labelPos: "left" },
  DEL: { code: "DEL", x: 422, y: 112, labelPos: "top" },
  BOM: { code: "BOM", x: 400, y: 178, labelPos: "left" },
  PNQ: { code: "PNQ", x: 414, y: 192, labelPos: "bottom" },
  HYD: { code: "HYD", x: 432, y: 186, labelPos: "right" },
  GOI: { code: "GOI", x: 404, y: 204, labelPos: "left" },
  IXR: { code: "IXR", x: 468, y: 162, labelPos: "right" },
  CCU: { code: "CCU", x: 484, y: 148, labelPos: "right" },
  BLR: { code: "BLR", x: 426, y: 230, labelPos: "bottom" },
  MAA: { code: "MAA", x: 452, y: 224, labelPos: "right" },
  COK: { code: "COK", x: 414, y: 256, labelPos: "bottom" },
  BKK: { code: "BKK", x: 504, y: 184, labelPos: "top" },
  KUL: { code: "KUL", x: 516, y: 218, labelPos: "right" },
  SIN: { code: "SIN", x: 534, y: 244, labelPos: "bottom" },
  NRT: { code: "NRT", x: 586, y: 120, labelPos: "top" },
  SYD: { code: "SYD", x: 586, y: 274, labelPos: "left" },
};

// Focused India-centric map coords for Global Live when all live routes are IN/DXB/SIN
const INDIA_LIVE_COORDS: Record<string, RegionalHub> = {
  DXB: { code: "DXB", x: 118, y: 128, labelPos: "top" },
  AUH: { code: "AUH", x: 108, y: 156, labelPos: "left" },
  DOH: { code: "DOH", x: 86, y: 132, labelPos: "left" },
  DEL: { code: "DEL", x: 282, y: 92, labelPos: "top" },
  IXR: { code: "IXR", x: 368, y: 168, labelPos: "right" },
  CCU: { code: "CCU", x: 404, y: 152, labelPos: "right" },
  BOM: { code: "BOM", x: 242, y: 184, labelPos: "left" },
  PNQ: { code: "PNQ", x: 264, y: 196, labelPos: "right" },
  HYD: { code: "HYD", x: 304, y: 204, labelPos: "right" },
  GOI: { code: "GOI", x: 256, y: 222, labelPos: "left" },
  BLR: { code: "BLR", x: 298, y: 248, labelPos: "bottom" },
  MAA: { code: "MAA", x: 338, y: 248, labelPos: "right" },
  COK: { code: "COK", x: 278, y: 278, labelPos: "bottom" },
  SIN: { code: "SIN", x: 526, y: 252, labelPos: "top" },
  BKK: { code: "BKK", x: 478, y: 194, labelPos: "top" },
  KUL: { code: "KUL", x: 500, y: 238, labelPos: "right" },
};

const INDIA_HUB_SET = new Set(Object.keys(INDIA_LIVE_COORDS));

function getLabelProps(pos: HubLabelPos): {
  dx: number;
  dy: number;
  anchor: "middle" | "start" | "end";
} {
  switch (pos) {
    case "bottom":
      return { dx: 0, dy: 16, anchor: "middle" };
    case "left":
      return { dx: -10, dy: 4, anchor: "end" };
    case "right":
      return { dx: 10, dy: 4, anchor: "start" };
    default:
      return { dx: 0, dy: -11, anchor: "middle" };
  }
}

function arcPath(
  a: { x: number; y: number },
  b: { x: number; y: number },
  idx: number,
  origin?: string,
  destination?: string
): string {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);

  const isLongEast =
    (origin === "DEL" && destination === "SIN") ||
    (origin === "SIN" && destination === "DEL");
  if (isLongEast && a.x > 180 && b.x > 300) {
    const cx = mx + 22;
    const cy = Math.min(a.y, b.y) - 56;
    return `M ${a.x} ${a.y} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x} ${b.y}`;
  }

  const sign = idx % 2 === 0 ? -1 : -0.78;
  const lift = Math.min(72, Math.max(22, dist * 0.26)) * sign;
  // Keep arcs cleanly inside SVG top bounds
  const cy = Math.max(30, Math.min(286, my + lift));
  const cx = mx - (dy / Math.max(1, dist)) * lift * 0.22;
  return `M ${a.x} ${a.y} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x} ${b.y}`;
}

interface NetworkArcItem {
  id: string;
  origin: string;
  destination: string;
  d: string;
  dur: string;
  isLive: boolean;
  isWatched: boolean;
  tag?: string;
  liveRoute?: TrackedRoute;
}

export function RouteArcNetwork({
  onActivateCorridor,
}: {
  onActivateCorridor?: (origin: string, destination: string) => void;
}) {
  const router = useRouter();
  const { routes, metricsByRouteId, openAddModal } = useRoutes();
  const {
    regionKey,
    regionProfile,
    isWatched,
    hasPersonalWatchlist,
    formatRouteFare,
    currency,
  } = usePersonalization();

  const [networkMode, setNetworkMode] = useState<"region" | "global">("region");
  const [activeArcId, setActiveArcId] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    setActiveArcId(null);
  }, [regionKey, networkMode]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    if (mq.addEventListener) {
      mq.addEventListener("change", sync);
      return () => mq.removeEventListener("change", sync);
    }
    mq.addListener(sync);
    return () => mq.removeListener(sync);
  }, []);

  const liveRouteByPair = useMemo(() => {
    const map = new Map<string, TrackedRoute>();
    for (const r of routes) {
      const k = `${r.origin}-${r.destination}`;
      if (!map.has(k)) map.set(k, r);
    }
    return map;
  }, [routes]);

  const { arcs, hubs, liveInViewCount, readyInViewCount } = useMemo(() => {
    if (networkMode === "region") {
      const hubByCode = new Map(regionProfile.hubs.map((h) => [h.code, h]));
      const seenPairs = new Set<string>();
      const builtArcs: NetworkArcItem[] = [];

      // Flagship regional corridors first
      regionProfile.corridors.forEach((c, idx) => {
        const a = hubByCode.get(c.origin);
        const b = hubByCode.get(c.destination);
        if (!a || !b) return;
        const pairKey = `${c.origin}-${c.destination}`;
        seenPairs.add(pairKey);
        const live = liveRouteByPair.get(pairKey);
        builtArcs.push({
          id: `reg-${regionKey}-${pairKey}`,
          origin: c.origin,
          destination: c.destination,
          d: arcPath(a, b, idx, c.origin, c.destination),
          dur: `${(5.4 + (idx % 4) * 1.1).toFixed(1)}s`,
          isLive: Boolean(live),
          isWatched: live ? isWatched(live.slug) : false,
          tag: c.tag,
          liveRoute: live,
        });
      });

      // Include any extra live/watched route whose both hubs sit inside this region's map
      routes.forEach((r, idx) => {
        const pairKey = `${r.origin}-${r.destination}`;
        if (seenPairs.has(pairKey)) return;
        const a = hubByCode.get(r.origin);
        const b = hubByCode.get(r.destination);
        if (!a || !b) return;
        seenPairs.add(pairKey);
        builtArcs.push({
          id: `live-${r.routeId}`,
          origin: r.origin,
          destination: r.destination,
          d: arcPath(a, b, builtArcs.length + idx, r.origin, r.destination),
          dur: `${(5.6 + (idx % 3) * 1.1).toFixed(1)}s`,
          isLive: true,
          isWatched: isWatched(r.slug),
          liveRoute: r,
        });
      });

      const liveCount = builtArcs.filter((a) => a.isLive).length;
      const readyCount = builtArcs.filter((a) => !a.isLive).length;

      return {
        arcs: builtArcs,
        hubs: regionProfile.hubs,
        liveInViewCount: liveCount,
        readyInViewCount: readyCount,
      };
    }

    // Global Live mode
    const allInIndiaView = routes.every(
      (r) => INDIA_HUB_SET.has(r.origin) && INDIA_HUB_SET.has(r.destination)
    );
    const coordMap = allInIndiaView ? INDIA_LIVE_COORDS : GLOBAL_HUB_COORDS;
    const usedHubs = new Map<string, RegionalHub>();
    const builtArcs: NetworkArcItem[] = [];

    routes.forEach((r, idx) => {
      const a = coordMap[r.origin];
      const b = coordMap[r.destination];
      if (!a || !b) return;
      usedHubs.set(a.code, a);
      usedHubs.set(b.code, b);
      builtArcs.push({
        id: `glb-${r.routeId}`,
        origin: r.origin,
        destination: r.destination,
        d: arcPath(a, b, idx, r.origin, r.destination),
        dur: `${(5.5 + (idx % 4) * 1.1).toFixed(1)}s`,
        isLive: true,
        isWatched: isWatched(r.slug),
        liveRoute: r,
      });
    });

    return {
      arcs: builtArcs,
      hubs: Array.from(usedHubs.values()),
      liveInViewCount: builtArcs.length,
      readyInViewCount: 0,
    };
  }, [networkMode, regionProfile, regionKey, liveRouteByPair, routes, isWatched]);

  const activeArc = useMemo(() => {
    if (activeArcId) {
      const f = arcs.find((a) => a.id === activeArcId);
      if (f) return f;
    }
    return arcs[0] ?? null;
  }, [activeArcId, arcs]);

  // Smoothly cycle through routes in ALL regions (Live and Ready to track)
  useEffect(() => {
    if (reducedMotion || isPaused || arcs.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveArcId((prev) => {
        const idx = prev ? arcs.findIndex((a) => a.id === prev) : 0;
        const nextIdx = (idx + 1) % arcs.length;
        return arcs[nextIdx]?.id ?? null;
      });
    }, 3800);
    return () => window.clearInterval(timer);
  }, [arcs, isPaused, reducedMotion]);

  const activeMetrics =
    activeArc?.liveRoute
      ? metricsByRouteId.get(activeArc.liveRoute.routeId) ?? null
      : null;

  const handleArcAction = (arc: NetworkArcItem) => {
    if (arc.isLive && arc.liveRoute) {
      router.push(`/route/${arc.liveRoute.slug}`);
      return;
    }
    if (onActivateCorridor) {
      onActivateCorridor(arc.origin, arc.destination);
      return;
    }
    openAddModal({ origin: arc.origin, destination: arc.destination });
  };

  return (
    <RevealOnScroll>
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left: Editorial Copy + Mode Toggle + Stats + Active Arc Card */}
        <div className="lg:col-span-5 space-y-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#E6C999]">
                Flight Network
              </div>
              <div className="inline-flex items-center gap-0.5 rounded-full bg-[#19130E] border border-[#E8D6B3]/[0.12] p-0.5">
                <button
                  type="button"
                  onClick={() => setNetworkMode("region")}
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium whitespace-nowrap transition-colors ${
                    networkMode === "region"
                      ? "bg-[#2B221A] text-[#E6C999] border border-[#E6C999]/30"
                      : "text-[#A89C8E] border border-transparent hover:text-[#F6F1E9]"
                  }`}
                >
                  {regionProfile.regionLabel}
                </button>
                <button
                  type="button"
                  onClick={() => setNetworkMode("global")}
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium whitespace-nowrap transition-colors ${
                    networkMode === "global"
                      ? "bg-[#2B221A] text-[#F6F1E9] border border-[#E8D6B3]/[0.16]"
                      : "text-[#A89C8E] border border-transparent hover:text-[#F6F1E9]"
                  }`}
                >
                  Global Live ({routes.length})
                </button>
              </div>
            </div>

            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F6F1E9] leading-tight">
              {networkMode === "region"
                ? regionProfile.networkTitle
                : "Global Live Flight Network"}
            </h2>
            <p className="text-sm text-[#A89C8E] leading-relaxed">
              {networkMode === "region"
                ? regionProfile.networkSubtitle
                : `View every route checked live, converted to ${currency}.`}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="glass-panel rounded-xl p-3.5">
              <div className="text-[11px] text-[#A89C8E]">
                {networkMode === "region" ? "Live in Region" : "Live Routes"}
              </div>
              <div className="mt-1 text-2xl font-semibold text-[#F6F1E9]">
                <AnimatedCounter value={liveInViewCount} />
              </div>
            </div>
            <div className="glass-panel rounded-xl p-3.5">
              <div className="text-[11px] text-[#A89C8E]">
                {readyInViewCount > 0 ? "Ready to Track" : "Connected Hubs"}
              </div>
              <div className="mt-1 text-2xl font-semibold text-[#E6C999]">
                <AnimatedCounter
                  value={readyInViewCount > 0 ? readyInViewCount : hubs.length}
                />
              </div>
            </div>
          </div>

          {activeArc && activeArc.isLive && activeArc.liveRoute && activeMetrics && (
            <Link
              href={`/route/${activeArc.liveRoute.slug}`}
              className="group block glass-bronze rounded-2xl p-4 hover:border-[#E6C999]/35 transition-colors"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-[#F6F1E9] group-hover:text-[#E6C999] transition-colors">
                    <span>{activeArc.origin}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#E6C999]" />
                    <span>{activeArc.destination}</span>
                    <span className="ml-1 rounded-full bg-[#34D399]/12 border border-[#34D399]/25 px-2 py-0.5 text-[10px] font-medium text-[#34D399]">
                      Live
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-[#A89C8E] truncate">
                    {getAirportCityName(activeArc.origin)} to{" "}
                    {getAirportCityName(activeArc.destination)} ·{" "}
                    {formatDisplayDate(activeArc.liveRoute.departDate)}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-lg font-semibold text-[#F6F1E9] tabular-nums">
                    <AnimatedCurrency
                      value={
                        activeArc.liveRoute.currentPriceLocal ??
                        activeMetrics.currentBestInterval?.priceLocal ??
                        activeMetrics.currentPriceInr
                      }
                      sourceCurrency={activeArc.liveRoute.currency || "INR"}
                    />
                  </div>
                  <div className="text-[11px] text-[#E6C999]">Open route →</div>
                </div>
              </div>
            </Link>
          )}

          {activeArc && !activeArc.isLive && (
            <button
              type="button"
              onClick={() => handleArcAction(activeArc)}
              className="w-full text-left group block rounded-2xl border border-dashed border-[#E6C999]/35 bg-[#15100C]/90 p-4 hover:border-[#E6C999]/60 hover:bg-[#1B140F] transition-colors"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-[#F6F1E9] group-hover:text-[#E6C999] transition-colors">
                    <span>{activeArc.origin}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#E6C999]" />
                    <span>{activeArc.destination}</span>
                    <span className="rounded-full border border-[#E6C999]/25 bg-[#E6C999]/10 px-2 py-0.5 text-[10px] font-medium text-[#E6C999]">
                      Ready to track
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-[#A89C8E] truncate">
                    {getAirportCityName(activeArc.origin)} to{" "}
                    {getAirportCityName(activeArc.destination)}
                    {activeArc.tag ? ` · ${activeArc.tag}` : ""}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#2B221A] border border-[#E6C999]/35 px-3 py-1.5 text-[11px] font-semibold text-[#E6C999] shrink-0">
                  <Plus className="h-3 w-3" />
                  Activate
                </span>
              </div>
            </button>
          )}
        </div>

        {/* Right: Smoked-Espresso SVG Arc Map */}
        <div
          className="lg:col-span-7 glass-panel rounded-2xl p-3 sm:p-4 relative overflow-hidden"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onFocusCapture={() => setIsPaused(true)}
          onBlurCapture={() => setIsPaused(false)}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse 65% 60% at 52% 50%, rgba(212,174,106,0.08), transparent 70%)",
            }}
          />
          <svg
            viewBox="0 0 640 320"
            className="relative z-10 w-full h-[250px] sm:h-[310px]"
            role="img"
            aria-label={
              networkMode === "region"
                ? `${regionProfile.regionLabel} flight network map`
                : "Global live flight network map"
            }
          >
            <defs>
              <linearGradient
                id={`arcGold-${regionKey}`}
                x1="0%"
                y1="0%"
                x2="100%"
                y2="0%"
              >
                <stop offset="0%" stopColor="#D4AE6A" stopOpacity="0.32" />
                <stop offset="50%" stopColor="#F3E1BF" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#D4AE6A" stopOpacity="0.32" />
              </linearGradient>
            </defs>

            {/* Subtle latitude/longitude graticule */}
            {[64, 128, 192, 256].map((y) => (
              <line
                key={`lat-${y}`}
                x1="20"
                y1={y}
                x2="620"
                y2={y}
                stroke="rgba(232,214,179,0.05)"
                strokeDasharray="2 6"
              />
            ))}
            {[120, 240, 360, 480].map((x) => (
              <line
                key={`lon-${x}`}
                x1={x}
                y1="20"
                x2={x}
                y2="300"
                stroke="rgba(232,214,179,0.05)"
                strokeDasharray="2 6"
              />
            ))}

            {/* Curved arcs: unified animated flight sweep + beacon across ALL regions */}
            {arcs.map((arc) => {
              const isSelected = activeArc?.id === arc.id;
              const strokeColor = isSelected
                ? "#F3E1BF"
                : arc.isWatched
                  ? "#E6C999"
                  : `url(#arcGold-${regionKey})`;

              const strokeW = isSelected
                ? arc.isLive
                  ? 2.4
                  : 2.0
                : arc.isWatched
                  ? 1.9
                  : 1.35;

              const strokeOp = isSelected
                ? 0.96
                : !arc.isLive
                  ? 0.62
                  : arc.isWatched
                    ? 0.88
                    : hasPersonalWatchlist && networkMode === "global"
                      ? 0.36
                      : 0.68;

              return (
                <g
                  key={arc.id}
                  role="button"
                  tabIndex={0}
                  aria-label={
                    arc.isLive
                      ? `Inspect live ${arc.origin} to ${arc.destination} route`
                      : `Activate tracking for ${arc.origin} to ${arc.destination}`
                  }
                  className="cursor-pointer focus:outline-none"
                  onMouseEnter={() => setActiveArcId(arc.id)}
                  onFocus={() => setActiveArcId(arc.id)}
                  onClick={() => handleArcAction(arc)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleArcAction(arc);
                    }
                  }}
                >
                  {/* Soft ambient glow beneath the active arc */}
                  {isSelected && (
                    <path
                      d={arc.d}
                      fill="none"
                      stroke="#E6C999"
                      strokeWidth="6"
                      strokeOpacity="0.16"
                      strokeLinecap="round"
                    />
                  )}
                  <path
                    id={`arc-path-${arc.id}`}
                    d={arc.d}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={strokeW}
                    strokeOpacity={strokeOp}
                    strokeLinecap="round"
                    strokeDasharray={arc.isLive ? undefined : "5 5"}
                    className="transition-[stroke-opacity,stroke-width] duration-300"
                  />
                  {/* Invisible wider hit target */}
                  <path
                    d={arc.d}
                    fill="none"
                    stroke="transparent"
                    strokeWidth="14"
                  />
                  {/* Animated glowing flight beacon + directional marker for ALL arcs */}
                  {!reducedMotion && (
                    <g pointerEvents="none">
                      <circle
                        r={isSelected ? 8.5 : arc.isWatched ? 6.5 : 5.5}
                        fill="#F3E1BF"
                        fillOpacity={isSelected ? 0.28 : arc.isWatched ? 0.22 : 0.16}
                      />
                      <path
                        d={
                          isSelected
                            ? "M -5.2 -3.2 L 5.6 0 L -5.2 3.2 L -2.6 0 Z"
                            : "M -3.8 -2.3 L 4.1 0 L -3.8 2.3 L -1.9 0 Z"
                        }
                        fill={isSelected ? "#FFF6E3" : "#F3E1BF"}
                      />
                      <animateMotion
                        dur={arc.dur}
                        repeatCount="indefinite"
                        rotate="auto"
                      >
                        <mpath href={`#arc-path-${arc.id}`} />
                      </animateMotion>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Airport hubs with explicit label placement */}
            {hubs.map((hub) => {
              const { dx, dy, anchor } = getLabelProps(hub.labelPos);
              const isEndpointActive =
                activeArc?.origin === hub.code ||
                activeArc?.destination === hub.code;
              const isLiveHub = arcs.some(
                (a) =>
                  a.isLive && (a.origin === hub.code || a.destination === hub.code)
              );

              return (
                <g key={hub.code} transform={`translate(${hub.x}, ${hub.y})`}>
                  {!reducedMotion && (
                    <circle
                      r={isEndpointActive ? "8" : "5.5"}
                      fill="none"
                      stroke={isEndpointActive || isLiveHub ? "#E6C999" : "#D4AE6A"}
                      strokeOpacity={isEndpointActive ? 0.72 : isLiveHub ? 0.5 : 0.38}
                      strokeWidth={isEndpointActive ? "1.2" : "1"}
                      className="anim-radar-ping"
                    />
                  )}
                  <circle
                    r={isEndpointActive ? "4" : "3.4"}
                    fill={isLiveHub || isEndpointActive ? "#F3E1BF" : "#15100C"}
                    stroke={isLiveHub ? "none" : "#E6C999"}
                    strokeWidth={isLiveHub ? 0 : 1.5}
                  />
                  <text
                    x={dx}
                    y={dy}
                    textAnchor={anchor}
                    fill={isEndpointActive ? "#F3E1BF" : "#F6F1E9"}
                    fontSize="10"
                    fontWeight="600"
                    letterSpacing="0.06em"
                  >
                    {hub.code}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Compact Legend */}
          <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2 text-[10px] text-[#74685C]">
            <div className="flex items-center gap-3">
              {liveInViewCount > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#F3E1BF]" />
                  Live checked
                </span>
              )}
              {readyInViewCount > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block w-3 border-t border-dashed border-[#E6C999]/70" />
                  Ready to track
                </span>
              )}
            </div>
            <span className="tabular-nums text-[#A89C8E]">
              {activeArc?.isLive && activeArc.liveRoute && activeMetrics
                ? formatRouteFare(
                    activeArc.liveRoute.currentPriceLocal ??
                      activeMetrics.currentBestInterval?.priceLocal ??
                      activeMetrics.currentPriceInr,
                    activeArc.liveRoute.currency
                  )
                : activeArc
                  ? `${activeArc.origin} → ${activeArc.destination}`
                  : ""}
            </span>
          </div>
        </div>
      </section>
    </RevealOnScroll>
  );
}
