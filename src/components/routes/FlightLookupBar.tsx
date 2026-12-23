"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, Plane, Plus, Search, X } from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";
import { formatCompactInr, formatDisplayDate } from "@/lib/format";

interface LookupEndpoint {
  iata: string;
  icao: string | null;
  name: string | null;
  city: string | null;
  country: string | null;
}

interface LookupTrackedMatch {
  routeId: string;
  origin: string;
  destination: string;
  departDate: string;
  currentPriceInr: number | null;
  historicalLowInr: number | null;
  historicalLowAt: string | null;
  historicalHighInr: number | null;
  historicalHighAt: string | null;
  sourceLayer: string | null;
  lastCheckedAt: string | null;
}

interface LookupResponse {
  ok: boolean;
  error?: string;
  query?: string;
  flight?: {
    callsign: string;
    callsignIata: string | null;
    callsignIcao: string | null;
  };
  airline?: {
    name: string | null;
    iata: string | null;
    icao: string | null;
    country: string | null;
  };
  origin?: LookupEndpoint;
  destination?: LookupEndpoint;
  trackedMatches?: LookupTrackedMatch[];
}

export function FlightLookupBar() {
  const router = useRouter();
  const { routes, openAddModal } = useRoutes();

  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LookupResponse | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) {
      setError("Enter a flight number, like EK501 or 6E320.");
      setResult(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/flight-lookup?code=${encodeURIComponent(trimmed)}`
      );
      const data = (await res.json()) as LookupResponse;
      if (!res.ok || !data.ok) {
        setResult(null);
        setError(data.error ?? "We couldn't find that flight number.");
        return;
      }
      setResult(data);
    } catch {
      setResult(null);
      setError("Unable to look up that flight right now. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setCode("");
    setError(null);
    setResult(null);
  };

  const handleJumpToMatch = (match: LookupTrackedMatch) => {
    const found =
      routes.find((r) => r.routeId === match.routeId) ??
      routes.find(
        (r) =>
          r.origin === match.origin && r.destination === match.destination
      );
    if (found) {
      router.push(`/route/${found.slug}`);
    }
  };

  const origin = result?.origin;
  const destination = result?.destination;
  const matches = result?.trackedMatches ?? [];
  const primaryMatch = matches[0] ?? null;

  return (
    <section className="glass-panel rounded-xl p-4 space-y-3">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col sm:flex-row sm:items-center gap-3"
      >
        <div className="flex items-center gap-2 shrink-0">
          <Plane className="h-4 w-4 text-[#00B8EE]" />
          <label
            htmlFor="flight-lookup-input"
            className="text-xs font-medium text-[#F5F7FA]"
          >
            Look up a flight number
          </label>
        </div>

        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#8A94A6]" />
          <input
            id="flight-lookup-input"
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="e.g. EK501, 6E320, AI101"
            className="glass-input h-9 w-full rounded-lg pl-9 pr-8 text-xs font-mono uppercase tracking-wider placeholder:font-sans placeholder:normal-case placeholder:tracking-normal"
          />
          {(code || result || error) && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear lookup"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8A94A6] hover:text-[#F5F7FA] transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 h-9 rounded-lg border border-white/[0.12] bg-white/[0.04] px-4 text-xs font-medium text-[#F5F7FA] hover:bg-white/[0.08] disabled:opacity-60 transition-colors shrink-0"
        >
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#00B8EE]" />
              Checking…
            </>
          ) : (
            "Lookup"
          )}
        </button>

        <span className="hidden md:inline text-[11px] text-[#8A94A6] sm:ml-auto">
          Find the route and start tracking fares instantly
        </span>
      </form>

      {error && (
        <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      {result && origin && destination && (
        <div className="rounded-lg border border-white/[0.08] bg-[#0A0D14] px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-md border border-[#00B8EE]/30 bg-[#00B8EE]/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#00CFEB]">
                {result.flight?.callsignIata ??
                  result.flight?.callsign ??
                  result.query}
              </span>
              <span className="font-medium text-[#F5F7FA]">
                {result.airline?.name ?? "Airline"}
              </span>
              <span className="text-[#8A94A6]/50">·</span>
              <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#F5F7FA]">
                {origin.iata}
                <ArrowRight className="h-3 w-3 text-[#8A94A6]" />
                {destination.iata}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#8A94A6] truncate">
              {origin.city ?? origin.name ?? origin.iata} →{" "}
              {destination.city ?? destination.name ?? destination.iata}
            </p>
          </div>

          {primaryMatch ? (
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <div className="text-left lg:text-right">
                <div className="flex items-center lg:justify-end gap-2">
                  <span className="rounded-md bg-emerald-500/12 border border-emerald-500/25 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                    Already tracked
                  </span>
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#F5F7FA]">
                    {primaryMatch.currentPriceInr !== null
                      ? formatCompactInr(primaryMatch.currentPriceInr)
                      : "—"}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-[#8A94A6] tabular-nums">
                  Departs {formatDisplayDate(primaryMatch.departDate)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleJumpToMatch(primaryMatch)}
                className="h-8 rounded-lg bg-[#00B8EE] px-3.5 text-xs font-semibold text-[#05070A] hover:bg-[#00CFEB] transition-colors"
              >
                View route →
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 shrink-0">
              <span className="text-[11px] text-[#8A94A6]">Not tracked yet</span>
              <button
                type="button"
                onClick={() =>
                  openAddModal({
                    origin: origin.iata,
                    destination: destination.iata,
                  })
                }
                className="inline-flex items-center gap-1.5 h-8 rounded-lg bg-[#00B8EE] px-3.5 text-xs font-semibold text-[#05070A] hover:bg-[#00CFEB] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Track this route
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
