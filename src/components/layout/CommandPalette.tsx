"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  Plane,
  Plus,
  Search,
  TrendingDown,
  X,
} from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";
import { usePersonalization } from "@/components/providers/PersonalizationProvider";
import {
  getAirportCityName,
  matchesAirportQuery,
  resolveAirportCode,
} from "@/lib/airports";
import { rankRoutesForCountry } from "@/lib/format";

interface CommandItem {
  id: string;
  group: "Actions" | "Routes" | "Popular" | "Pages";
  title: string;
  subtitle?: string;
  rightText?: string;
  searchTokens?: string;
  airportCodes?: string[];
  watched?: boolean;
  icon: React.ReactNode;
  onSelect: () => void;
}

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { routes, metricsByRouteId, openAddModal } = useRoutes();
  const { country, regionProfile, isWatched, formatFare } = usePersonalization();
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIdx(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(id);
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();

    const actions: CommandItem[] = [
      {
        id: "action-track",
        group: "Actions",
        title: "Track a New Flight",
        subtitle: "Monitor a route for fare drops",
        icon: <Plus className="h-4 w-4 text-[#E6C999]" />,
        onSelect: () => {
          onClose();
          openAddModal();
        },
      },
    ];

    const livePairs = new Set(
      routes.map((r) => `${r.origin}-${r.destination}`)
    );

    const popularItems: CommandItem[] = regionProfile.corridors
      .filter((c) => !livePairs.has(`${c.origin}-${c.destination}`))
      .map((c) => ({
        id: `popular-${regionProfile.regionKey}-${c.origin}-${c.destination}`,
        group: "Popular",
        title: `${c.origin} → ${c.destination}`,
        subtitle: `Popular in ${regionProfile.regionLabel} · ${getAirportCityName(c.origin)} to ${getAirportCityName(c.destination)}`,
        rightText: "Track Live",
        airportCodes: [c.origin, c.destination],
        icon: <Plus className="h-4 w-4 text-[#E6C999]/80" />,
        onSelect: () => {
          onClose();
          openAddModal({ origin: c.origin, destination: c.destination });
        },
      }));

    const ranked = rankRoutesForCountry(routes, country);
    const sortedRoutes = [
      ...ranked.filter((r) => isWatched(r.slug)),
      ...ranked.filter((r) => !isWatched(r.slug)),
    ];

    const routeItems: CommandItem[] = sortedRoutes.map((route) => {
      const m = metricsByRouteId.get(route.routeId);
      const originCity = getAirportCityName(route.origin);
      const destCity = getAirportCityName(route.destination);
      const watched = isWatched(route.slug);
      return {
        id: `route-${route.routeId}`,
        group: "Routes",
        title: `${route.origin} → ${route.destination}`,
        subtitle: `${originCity} to ${destCity}`,
        rightText: m ? formatFare(m.currentPriceInr) : undefined,
        airportCodes: [route.origin, route.destination],
        watched,
        icon: <Plane className="h-4 w-4 text-[#E6C999]" />,
        onSelect: () => {
          onClose();
          router.push(`/route/${route.slug}`);
        },
      };
    });

    const pages: CommandItem[] = [
      {
        id: "page-routes",
        group: "Pages",
        title: "Routes",
        subtitle: "First Class Lounge overview",
        icon: <ArrowRight className="h-4 w-4 text-[#A89C8E]" />,
        onSelect: () => {
          onClose();
          router.push("/");
        },
      },
      {
        id: "page-drops",
        group: "Pages",
        title: "Drops",
        subtitle: "Recent fare drops and unusual deals",
        icon: <TrendingDown className="h-4 w-4 text-[#34D399]" />,
        onSelect: () => {
          onClose();
          router.push("/events");
        },
      },
      {
        id: "page-lookup",
        group: "Pages",
        title: "Lookup",
        subtitle: "Search any airline flight number",
        icon: <Search className="h-4 w-4 text-[#A89C8E]" />,
        onSelect: () => {
          onClose();
          router.push("/#flight-lookup");
        },
      },
      {
        id: "page-status",
        group: "Pages",
        title: "Status",
        subtitle: "System health and fare checks",
        icon: <Activity className="h-4 w-4 text-[#A89C8E]" />,
        onSelect: () => {
          onClose();
          router.push("/status");
        },
      },
    ];

    const all = [...actions, ...popularItems, ...routeItems, ...pages];
    if (!q) return all;

    const filtered = all.filter((item) => {
      if (
        `${item.title} ${item.subtitle ?? ""} ${item.rightText ?? ""} ${item.searchTokens ?? ""}`
          .toLowerCase()
          .includes(q)
      ) {
        return true;
      }
      if (item.airportCodes?.some((code) => matchesAirportQuery(code, q))) {
        return true;
      }
      return false;
    });

    const hasRouteMatch = filtered.some(
      (item) => item.group === "Routes" || item.group === "Popular"
    );
    const matchedAirport =
      q.length >= 2 ? resolveAirportCode(q, regionProfile.regionKey) : null;

    if (matchedAirport && !hasRouteMatch) {
      return [
        {
          id: `track-from-${matchedAirport.code}`,
          group: "Actions",
          title: `Track a new route from ${matchedAirport.city} (${matchedAirport.code})`,
          subtitle: matchedAirport.name,
          rightText: "New Route",
          icon: <Plus className="h-4 w-4 text-[#E6C999]" />,
          onSelect: () => {
            onClose();
            openAddModal({ origin: matchedAirport.code });
          },
        },
        ...filtered,
      ];
    }

    return filtered;
  }, [query, routes, metricsByRouteId, onClose, openAddModal, router, country, regionProfile, isWatched, formatFare]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIdx((prev) => (items.length ? (prev + 1) % items.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIdx((prev) =>
          items.length ? (prev - 1 + items.length) % items.length : 0
        );
      } else if (e.key === "Enter" && items[activeIdx]) {
        e.preventDefault();
        items[activeIdx].onSelect();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, items, activeIdx, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="absolute inset-0 bg-black/75 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-lg rounded-2xl border border-[#E8D6B3]/20 bg-[#15100C]/95 backdrop-blur-md shadow-[0_24px_64px_rgba(0,0,0,0.8)] overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#E8D6B3]/[0.10]">
          <Search className="h-4 w-4 text-[#E6C999] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search routes, cities, or actions..."
            className="flex-1 bg-transparent text-sm text-[#F6F1E9] placeholder:text-[#74685C] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded-lg p-1 text-[#A89C8E] hover:bg-[#221B15] hover:text-[#F6F1E9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[340px] overflow-y-auto p-2 space-y-1">
          {items.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#A89C8E]">
              No matching routes or commands.
            </div>
          ) : (
            items.map((item, idx) => {
              const selected = idx === activeIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={item.onSelect}
                  className={`w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                    selected
                      ? "bg-[#2B221A] border border-[#E8D6B3]/[0.16]"
                      : "border border-transparent hover:bg-[#221B15]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="shrink-0">{item.icon}</span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F6F1E9] truncate">
                        <span>{item.title}</span>
                        {item.watched && (
                          <span
                            title="In your watchlist"
                            className="inline-block h-1.5 w-1.5 rounded-full bg-[#E6C999] shrink-0"
                          />
                        )}
                      </div>
                      {item.subtitle && (
                        <div className="text-[11px] text-[#A89C8E] truncate">
                          {item.subtitle}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.rightText && (
                      <span className="text-xs font-semibold tabular-nums text-[#E6C999]">
                        {item.rightText}
                      </span>
                    )}
                    <span className="rounded bg-[#19130E] px-1.5 py-0.5 text-[10px] text-[#74685C]">
                      {item.group}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-2.5 border-t border-[#E8D6B3]/[0.08] bg-[#110D0A] text-[10px] text-[#74685C]">
          <span>↑↓ Navigate · Enter Select</span>
          <span>Esc Close</span>
        </div>
      </div>
    </div>
  );
}
