"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";
import { usePersonalization } from "@/components/providers/PersonalizationProvider";
import { getAirportCityName } from "@/lib/airports";
import { formatDisplayDate } from "@/lib/format";
import { AnimatedCounter, AnimatedCurrency, RevealOnScroll } from "@/components/ui/MotionPrimitives";

// Stylized SVG hub coordinates (viewBox 0 0 640 320)
const HUB_COORDS: Record<string, { x: number; y: number; labelOffset?: [number, number] }> = {
  DXB: { x: 118, y: 128, labelOffset: [-6, -12] },
  AUH: { x: 108, y: 150, labelOffset: [-26, 4] },
  DOH: { x: 86, y: 132, labelOffset: [-26, -8] },
  DEL: { x: 282, y: 92, labelOffset: [0, -12] },
  IXR: { x: 356, y: 168, labelOffset: [20, 12] },
  CCU: { x: 398, y: 152, labelOffset: [20, 4] },
  BOM: { x: 242, y: 184, labelOffset: [-26, 6] },
  PNQ: { x: 262, y: 196, labelOffset: [18, 12] },
  HYD: { x: 304, y: 204, labelOffset: [18, 2] },
  GOI: { x: 256, y: 222, labelOffset: [-24, 12] },
  BLR: { x: 298, y: 248, labelOffset: [20, 10] },
  MAA: { x: 336, y: 248, labelOffset: [22, 6] },
  COK: { x: 278, y: 278, labelOffset: [-22, 14] },
  SIN: { x: 526, y: 262, labelOffset: [0, -12] },
  BKK: { x: 478, y: 194, labelOffset: [18, -6] },
  KUL: { x: 500, y: 242, labelOffset: [20, 4] },
  LHR: { x: 54, y: 66, labelOffset: [0, -12] },
};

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
  // Route long east-bound DEL<->SIN arcs cleanly above IXR/CCU hubs
  const isLongEast =
    (origin === "DEL" && destination === "SIN") ||
    (origin === "SIN" && destination === "DEL");
  if (isLongEast) {
    const cx = mx + 22;
    const cy = Math.min(a.y, b.y) - 62;
    return `M ${a.x} ${a.y} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x} ${b.y}`;
  }
  const curveLift = Math.min(82, Math.max(26, dist * 0.28)) * (idx % 2 === 0 ? -1 : -0.75);
  const cx = mx - (dy / Math.max(1, dist)) * curveLift * 0.35;
  const cy = my + curveLift;
  return `M ${a.x} ${a.y} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x} ${b.y}`;
}

export function RouteArcNetwork() {
  const router = useRouter();
  const { routes, metricsByRouteId } = useRoutes();
  const { isWatched, hasPersonalWatchlist, formatFare, currency } =
    usePersonalization();
  const [activeId, setActiveId] = useState<string | null>(null);

  const mappedRoutes = useMemo(() => {
    return routes
      .map((route, idx) => {
        const a = HUB_COORDS[route.origin];
        const b = HUB_COORDS[route.destination];
        if (!a || !b) return null;
        return {
          route,
          a,
          b,
          d: arcPath(a, b, idx, route.origin, route.destination),
          pathId: `arc-path-${route.routeId}`,
          dur: `${(5.5 + (idx % 4) * 1.1).toFixed(1)}s`,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [routes]);

  const hubs = useMemo(() => {
    const codes = new Set<string>();
    for (const mr of mappedRoutes) {
      codes.add(mr.route.origin);
      codes.add(mr.route.destination);
    }
    return Array.from(codes).map((code) => ({
      code,
      city: getAirportCityName(code),
      ...HUB_COORDS[code],
    }));
  }, [mappedRoutes]);

  const activeRoute = useMemo(() => {
    if (activeId) {
      const f = routes.find((r) => r.routeId === activeId);
      if (f) return f;
    }
    return mappedRoutes[0]?.route ?? routes[0] ?? null;
  }, [activeId, routes, mappedRoutes]);

  const activeMetrics = activeRoute
    ? metricsByRouteId.get(activeRoute.routeId) ?? null
    : null;

  return (
    <RevealOnScroll>
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left: Editorial Copy + Stats + Interactive Preview */}
        <div className="lg:col-span-5 space-y-5">
          <div className="space-y-2">
            <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#E6C999]">
              Corridor Network
            </div>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F6F1E9] leading-tight">
              Every hub we watch, live.
            </h2>
            <p className="text-sm text-[#A89C8E] leading-relaxed">
              Select any active route arc to inspect its latest {currency} fare, or
              click through for full history and drop alerts.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="glass-panel rounded-xl p-3.5">
              <div className="text-[11px] text-[#A89C8E]">Active Routes</div>
              <div className="mt-1 text-2xl font-semibold text-[#F6F1E9]">
                <AnimatedCounter value={routes.length} />
              </div>
            </div>
            <div className="glass-panel rounded-xl p-3.5">
              <div className="text-[11px] text-[#A89C8E]">Connected Hubs</div>
              <div className="mt-1 text-2xl font-semibold text-[#E6C999]">
                <AnimatedCounter value={hubs.length} />
              </div>
            </div>
          </div>

          {activeRoute && activeMetrics && (
            <Link
              href={`/route/${activeRoute.slug}`}
              className="group block glass-bronze rounded-2xl p-4 hover:border-[#E6C999]/35 transition-colors"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-[#F6F1E9] group-hover:text-[#E6C999] transition-colors">
                    <span>{activeRoute.origin}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#E6C999]" />
                    <span>{activeRoute.destination}</span>
                  </div>
                  <div className="mt-0.5 text-xs text-[#A89C8E]">
                    {getAirportCityName(activeRoute.origin)} to{" "}
                    {getAirportCityName(activeRoute.destination)} ·{" "}
                    {formatDisplayDate(activeRoute.departDate)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-semibold text-[#F6F1E9]">
                    <AnimatedCurrency value={activeMetrics.currentPriceInr} />
                  </div>
                  <div className="text-[11px] text-[#E6C999]">Open route →</div>
                </div>
              </div>
            </Link>
          )}
        </div>

        {/* Right: Smoked-Espresso SVG Arc Map */}
        <div className="lg:col-span-7 glass-panel rounded-2xl p-3 sm:p-4 relative overflow-hidden">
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
            className="relative z-10 w-full h-[260px] sm:h-[310px]"
            role="img"
            aria-label="Animated flight corridor network map"
          >
            <defs>
              <linearGradient id="arcGold" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#D4AE6A" stopOpacity="0.28" />
                <stop offset="50%" stopColor="#F3E1BF" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#D4AE6A" stopOpacity="0.28" />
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

            {/* Animated champagne arcs + gliding comet dots */}
            {mappedRoutes.map((mr) => {
              const isSelected = activeRoute?.routeId === mr.route.routeId;
              const isRouteWatched = isWatched(mr.route.slug);
              const strokeColor = isSelected
                ? "#F3E1BF"
                : isRouteWatched
                  ? "#E6C999"
                  : "url(#arcGold)";
              const strokeW = isSelected ? 2.4 : isRouteWatched ? 1.9 : 1.2;
              const strokeOp = isSelected
                ? 0.96
                : isRouteWatched
                  ? 0.88
                  : hasPersonalWatchlist
                    ? 0.34
                    : 0.62;
              return (
                <g
                  key={mr.route.routeId}
                  role="button"
                  tabIndex={0}
                  aria-label={`Inspect ${mr.route.origin} to ${mr.route.destination} route`}
                  className="cursor-pointer focus:outline-none"
                  onMouseEnter={() => setActiveId(mr.route.routeId)}
                  onFocus={() => setActiveId(mr.route.routeId)}
                  onClick={() => router.push(`/route/${mr.route.slug}`)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      router.push(`/route/${mr.route.slug}`);
                    }
                  }}
                >
                  <path
                    id={mr.pathId}
                    d={mr.d}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={strokeW}
                    strokeOpacity={strokeOp}
                  />
                  {/* Invisible wider hit target */}
                  <path d={mr.d} fill="none" stroke="transparent" strokeWidth="14" />
                  {/* Lightweight gliding comet dot (halo + core, zero feGaussianBlur) */}
                  <g>
                    <circle
                      r={isSelected ? 7.5 : isRouteWatched ? 6.5 : 5.5}
                      fill="#F3E1BF"
                      fillOpacity={isSelected ? 0.26 : isRouteWatched ? 0.22 : 0.14}
                    />
                    <circle
                      r={isSelected ? 3.2 : isRouteWatched ? 2.8 : 2.2}
                      fill="#FFF2D6"
                    />
                    <animateMotion dur={mr.dur} repeatCount="indefinite">
                      <mpath href={`#${mr.pathId}`} />
                    </animateMotion>
                  </g>
                </g>
              );
            })}

            {/* Airport hubs with subtle radar-ping halos */}
            {hubs.map((hub) => (
              <g key={hub.code} transform={`translate(${hub.x}, ${hub.y})`}>
                <circle
                  r="6"
                  fill="none"
                  stroke="#E6C999"
                  strokeOpacity="0.45"
                  strokeWidth="1"
                  className="anim-radar-ping"
                />
                <circle r="3.4" fill="#F3E1BF" />
                <text
                  x={hub.labelOffset?.[0] ?? 0}
                  y={hub.labelOffset?.[1] ?? -10}
                  textAnchor="middle"
                  fill="#F6F1E9"
                  fontSize="10"
                  fontWeight="600"
                  letterSpacing="0.06em"
                >
                  {hub.code}
                </text>
              </g>
            ))}
          </svg>

          {/* Compact Legend */}
          <div className="absolute bottom-3 right-4 flex items-center gap-3 text-[10px] text-[#74685C]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F3E1BF]" />
              {hasPersonalWatchlist ? "Watched highlighted" : "Live corridor"}
            </span>
            <span>
              {activeRoute && activeMetrics
                ? formatFare(activeMetrics.currentPriceInr)
                : ""}
            </span>
          </div>
        </div>
      </section>
    </RevealOnScroll>
  );
}
