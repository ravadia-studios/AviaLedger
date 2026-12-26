"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";
import { usePersonalization } from "@/components/providers/PersonalizationProvider";
import { computePriceVerdict, rankRoutesForCountry } from "@/lib/format";

interface TickerItem {
  id: string;
  origin: string;
  destination: string;
  kind: "live" | "ready";
  watched: boolean;
  priceLocal?: number;
  currency?: string;
  verdictLabel?: string;
  toneColor?: string;
  slug?: string;
  isGlobalTag?: boolean;
}

export function LiveFareTicker() {
  const { routes, metricsByRouteId, openAddModal } = useRoutes();
  const { country, regionProfile, isWatched, formatRouteFare } = usePersonalization();

  const items = useMemo<TickerItem[]>(() => {
    const ranked = rankRoutesForCountry(routes, country);
    const orderedLive = [
      ...ranked.filter((r) => isWatched(r.slug)),
      ...ranked.filter((r) => !isWatched(r.slug)),
    ];

    const regionPairs = new Set(
      regionProfile.corridors.map((c) => `${c.origin}-${c.destination}`)
    );
    const livePairs = new Set(
      routes.map((r) => `${r.origin}-${r.destination}`)
    );
    const hasRegionLive = orderedLive.some((r) =>
      regionPairs.has(`${r.origin}-${r.destination}`)
    );

    const liveItems: TickerItem[] = orderedLive.map((route) => {
      const m = metricsByRouteId.get(route.routeId);
      const priceLocal =
        route.currentPriceLocal ??
        m?.currentBestInterval?.priceLocal ??
        m?.currentPriceInr ??
        route.slot5TypicalLocal ??
        route.slot5TypicalInr;
      const verdict = computePriceVerdict(
        priceLocal,
        route.slot5LowLocal ?? route.slot5LowInr,
        route.slot5HighLocal ?? route.slot5HighInr
      );
      const toneColor =
        verdict.tone === "emerald"
          ? "text-[#34D399]"
          : verdict.tone === "rose"
            ? "text-[#F07167]"
            : "text-[#A89C8E]";
      return {
        id: `live-${route.routeId}`,
        origin: route.origin,
        destination: route.destination,
        kind: "live",
        watched: isWatched(route.slug),
        priceLocal,
        currency: route.currency || "INR",
        verdictLabel: verdict.label,
        toneColor,
        slug: route.slug,
        isGlobalTag: !hasRegionLive,
      };
    });

    if (hasRegionLive) {
      return liveItems;
    }

    // Regions with 0 live routes yet lead with honest "Ready to track" regional corridors
    const readyItems: TickerItem[] = regionProfile.corridors
      .filter((c) => !livePairs.has(`${c.origin}-${c.destination}`))
      .map((c) => ({
        id: `ready-${regionProfile.regionKey}-${c.origin}-${c.destination}`,
        origin: c.origin,
        destination: c.destination,
        kind: "ready",
        watched: false,
      }));

    return [...readyItems, ...liveItems];
  }, [routes, metricsByRouteId, country, regionProfile, isWatched]);

  if (items.length === 0) return null;

  // Duplicate list for seamless infinite scroll loop
  const track = [...items, ...items];

  return (
    <div className="anim-ticker-wrap relative z-30 h-8 w-full overflow-hidden border-b border-[#E8D6B3]/[0.07] bg-[#110D0A]">
      <div className="ticker-mask h-full flex items-center">
        <div className="anim-ticker flex items-center">
          {track.map((item, idx) =>
            item.kind === "live" && item.slug ? (
              <Link
                key={`${item.id}-${idx}`}
                href={`/route/${item.slug}`}
                className="inline-flex items-center gap-2 px-5 text-[11px] whitespace-nowrap hover:text-[#F6F1E9] transition-colors group"
              >
                <span
                  className={`h-1 w-1 rounded-full ${
                    item.watched ? "bg-[#E6C999]" : "bg-[#E6C999]/50"
                  }`}
                />
                {item.isGlobalTag && (
                  <span className="text-[9px] uppercase tracking-[0.08em] text-[#74685C]">
                    Global Live
                  </span>
                )}
                <span className="inline-flex items-center gap-1 font-semibold text-[#F6F1E9] group-hover:text-[#E6C999]">
                  {item.origin}
                  <ArrowRight className="h-2.5 w-2.5 text-[#E6C999]/80" />
                  {item.destination}
                </span>
                <span className="tabular-nums font-medium text-[#E6C999]">
                  {formatRouteFare(item.priceLocal ?? 0, item.currency)}
                </span>
                <span className={item.toneColor}>{item.verdictLabel}</span>
              </Link>
            ) : (
              <button
                key={`${item.id}-${idx}`}
                type="button"
                onClick={() =>
                  openAddModal({
                    origin: item.origin,
                    destination: item.destination,
                  })
                }
                className="inline-flex items-center gap-2 px-5 text-[11px] whitespace-nowrap hover:text-[#F6F1E9] transition-colors group"
              >
                <span className="h-1 w-1 rounded-full bg-[#D4AE6A]/45" />
                <span className="text-[9px] uppercase tracking-[0.08em] text-[#A89C8E]">
                  Ready to track
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#F6F1E9] group-hover:text-[#E6C999]">
                  {item.origin}
                  <ArrowRight className="h-2.5 w-2.5 text-[#E6C999]/75" />
                  {item.destination}
                </span>
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
}
