"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";
import { computePriceVerdict, formatCompactInr } from "@/lib/format";

export function LiveFareTicker() {
  const { routes, metricsByRouteId } = useRoutes();

  if (routes.length === 0) return null;

  const items = routes.map((route) => {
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
    return { route, price, verdictLabel: verdict.label, toneColor };
  });

  // Duplicate list for seamless infinite scroll loop
  const track = [...items, ...items];

  return (
    <div className="relative z-30 h-8 w-full overflow-hidden border-b border-[#E8D6B3]/[0.07] bg-[#120D0A]/85 backdrop-blur-md">
      <div className="pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-[#0D0A08] to-transparent z-10" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[#0D0A08] to-transparent z-10" />

      <div className="h-full flex items-center">
        <div className="anim-ticker flex items-center">
          {track.map((item, idx) => (
            <Link
              key={`${item.route.routeId}-${idx}`}
              href={`/route/${item.route.slug}`}
              className="inline-flex items-center gap-2 px-5 text-[11px] whitespace-nowrap hover:text-[#F6F1E9] transition-colors group"
            >
              <span className="h-1 w-1 rounded-full bg-[#E6C999]/60" />
              <span className="inline-flex items-center gap-1 font-semibold text-[#F6F1E9] group-hover:text-[#E6C999]">
                {item.route.origin}
                <ArrowRight className="h-2.5 w-2.5 text-[#E6C999]/80" />
                {item.route.destination}
              </span>
              <span className="tabular-nums font-medium text-[#E6C999]">
                {formatCompactInr(item.price)}
              </span>
              <span className={item.toneColor}>{item.verdictLabel}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
