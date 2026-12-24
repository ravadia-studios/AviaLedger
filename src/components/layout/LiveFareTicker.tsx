"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";
import { usePersonalization } from "@/components/providers/PersonalizationProvider";
import { computePriceVerdict, rankRoutesForCountry } from "@/lib/format";

export function LiveFareTicker() {
  const { routes, metricsByRouteId } = useRoutes();
  const { country, isWatched, formatFare } = usePersonalization();

  const items = useMemo(() => {
    if (routes.length === 0) return [];
    const ranked = rankRoutesForCountry(routes, country);
    const ordered = [
      ...ranked.filter((r) => isWatched(r.slug)),
      ...ranked.filter((r) => !isWatched(r.slug)),
    ];

    return ordered.map((route) => {
      const m = metricsByRouteId.get(route.routeId);
      const price = m?.currentPriceInr ?? route.slot5TypicalInr;
      const verdict = computePriceVerdict(
        price,
        route.slot5LowInr,
        route.slot5HighInr
      );
      const toneColor =
        verdict.tone === "emerald"
          ? "text-[#34D399]"
          : verdict.tone === "rose"
            ? "text-[#F07167]"
            : "text-[#A89C8E]";
      return {
        route,
        price,
        watched: isWatched(route.slug),
        verdictLabel: verdict.label,
        toneColor,
      };
    });
  }, [routes, metricsByRouteId, country, isWatched]);

  if (items.length === 0) return null;

  // Duplicate list for seamless infinite scroll loop
  const track = [...items, ...items];

  return (
    <div className="anim-ticker-wrap relative z-30 h-8 w-full overflow-hidden border-b border-[#E8D6B3]/[0.07] bg-[#110D0A]">
      <div className="ticker-mask h-full flex items-center">
        <div className="anim-ticker flex items-center">
          {track.map((item, idx) => (
            <Link
              key={`${item.route.routeId}-${idx}`}
              href={`/route/${item.route.slug}`}
              className="inline-flex items-center gap-2 px-5 text-[11px] whitespace-nowrap hover:text-[#F6F1E9] transition-colors group"
            >
              <span
                className={`h-1 w-1 rounded-full ${
                  item.watched ? "bg-[#E6C999]" : "bg-[#E6C999]/50"
                }`}
              />
              <span className="inline-flex items-center gap-1 font-semibold text-[#F6F1E9] group-hover:text-[#E6C999]">
                {item.route.origin}
                <ArrowRight className="h-2.5 w-2.5 text-[#E6C999]/80" />
                {item.route.destination}
              </span>
              <span className="tabular-nums font-medium text-[#E6C999]">
                {formatFare(item.price)}
              </span>
              <span className={item.toneColor}>{item.verdictLabel}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
