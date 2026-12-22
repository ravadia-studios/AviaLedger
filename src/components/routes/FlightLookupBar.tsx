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
      setError("Enter a flight number (e.g. EK 501 or AI 101).");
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
        setError(data.error ?? "Flight route lookup failed.");
        return;
      }
      setResult(data);
    } catch {
      setResult(null);
      setError("Network error while looking up flight number.");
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
          r.origin === match.origin &&
          r.destination === match.destination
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
    <section className="glass-panel rounded-xl p-3.5 space-y-3">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col sm:flex-row sm:items-center gap-2.5"
      >
        <div className="flex items-center gap-2 shrink-0">
          <Plane className="h-3.5 w-3.5 text-[#00B8EE]" />
          <label
            htmlFor="flight-lookup-input"
            className="text-[11px] font-medium uppercase tracking-wider text-zinc-400"
          >
            Flight Number Lookup
          </label>
        </div>

        <div className="relative flex-1 max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
          <input
            id="flight-lookup-input"
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="e.g. EK 501, AI 101, 6E 1453"
            className="glass-input h-8 w-full rounded-lg pl-8 pr-8 font-mono text-xs uppercase tracking-wider"
          />
          {(code || result || error) && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear lookup"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200 transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 h-8 rounded-lg border border-white/[0.12] bg-white/[0.04] px-3 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] disabled:opacity-60 transition-colors shrink-0"
        >
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#00B8EE]" />
              Looking up…
            </>
          ) : (
            "Lookup"
          )}
        </button>

        <span className="hidden md:inline text-[11px] text-zinc-500 sm:ml-auto">
          Resolves via ADSBDB &amp; matches tracked Neon corridors
        </span>
      </form>

      {error && (
        <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}

      {result && origin && destination && (
        <div className="rounded-lg border border-white/[0.08] bg-white/[0.02] px-3.5 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded border border-[#00B8EE]/35 bg-[#00B8EE]/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#38BDF8]">
                {result.flight?.callsignIata ?? result.flight?.callsign ?? result.query}
              </span>
              <span className="font-medium text-zinc-200">
                {result.airline?.name ?? "Unknown Airline"}
              </span>
              <span className="text-zinc-600">·</span>
              <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-zinc-100">
                {origin.iata}
                <ArrowRight className="h-3 w-3 text-zinc-500" />
                {destination.iata}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-zinc-400 truncate">
              {origin.city ?? origin.name ?? origin.iata}
              {origin.name ? ` (${origin.name})` : ""} →{" "}
              {destination.city ?? destination.name ?? destination.iata}
              {destination.name ? ` (${destination.name})` : ""}
            </p>
          </div>

          {primaryMatch ? (
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <div className="text-left lg:text-right">
                <div className="flex items-center lg:justify-end gap-2">
                  <span className="rounded border border-[#10B981]/35 bg-[#10B981]/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#34D399]">
                    Tracked
                  </span>
                  <span className="font-mono text-sm font-semibold tabular-nums text-zinc-100">
                    {primaryMatch.currentPriceInr !== null
                      ? formatCompactInr(primaryMatch.currentPriceInr)
                      : "—"}
                  </span>
                </div>
                <div className="mt-0.5 font-mono text-[10px] tabular-nums text-zinc-400">
                  Low{" "}
                  {primaryMatch.historicalLowInr !== null
                    ? formatCompactInr(primaryMatch.historicalLowInr)
                    : "—"}{" "}
                  · High{" "}
                  {primaryMatch.historicalHighInr !== null
                    ? formatCompactInr(primaryMatch.historicalHighInr)
                    : "—"}{" "}
                  · {formatDisplayDate(primaryMatch.departDate)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleJumpToMatch(primaryMatch)}
                className="h-8 rounded-lg border border-[#00B8EE]/45 bg-[#00B8EE]/12 px-3 text-xs font-medium text-[#38BDF8] hover:bg-[#00B8EE]/20 transition-colors"
              >
                Open Route
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 shrink-0">
              <span className="rounded border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                Not tracked yet
              </span>
              <button
                type="button"
                onClick={() =>
                  openAddModal({
                    origin: origin.iata,
                    destination: destination.iata,
                  })
                }
                className="inline-flex items-center gap-1.5 h-8 rounded-lg border border-[#00B8EE]/45 bg-[#00B8EE]/12 px-3 text-xs font-medium text-[#38BDF8] hover:bg-[#00B8EE]/20 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Track {origin.iata}–{destination.iata}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
