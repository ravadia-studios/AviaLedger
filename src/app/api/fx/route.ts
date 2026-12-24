import { NextResponse } from "next/server";
import type { SupportedCurrency } from "@/lib/format";
import { FALLBACK_FX_RATES } from "@/lib/geo";

export const dynamic = "force-dynamic";

const FX_CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const UPSTREAM_FX_URL = "https://open.er-api.com/v6/latest/INR";
const SUPPORTED: SupportedCurrency[] = ["INR", "AED", "SGD", "USD", "GBP", "EUR"];

interface CachedFxPayload {
  base: "INR";
  rates: Record<SupportedCurrency, number>;
  source: "live" | "fallback";
  updatedAt: string;
  cachedAtMs: number;
}

const globalForFx = globalThis as typeof globalThis & {
  __aviaFxCache?: CachedFxPayload | null;
};

function sanitizeRates(raw: unknown): Record<SupportedCurrency, number> | null {
  if (!raw || typeof raw !== "object") return null;
  const src = raw as Record<string, unknown>;
  const out: Record<SupportedCurrency, number> = { ...FALLBACK_FX_RATES, INR: 1 };
  let validCount = 0;

  for (const code of SUPPORTED) {
    if (code === "INR") {
      out.INR = 1;
      continue;
    }
    const val = Number(src[code]);
    if (Number.isFinite(val) && val > 0 && val < 10) {
      out[code] = Math.round(val * 1_000_000) / 1_000_000;
      validCount += 1;
    }
  }

  return validCount >= 3 ? out : null;
}

export async function GET() {
  const nowMs = Date.now();
  const cached = globalForFx.__aviaFxCache;

  if (cached && nowMs - cached.cachedAtMs < FX_CACHE_TTL_MS) {
    return NextResponse.json(
      {
        base: cached.base,
        rates: cached.rates,
        source: cached.source,
        updatedAt: cached.updatedAt,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=43200, stale-while-revalidate=86400",
        },
      }
    );
  }

  try {
    const res = await fetch(UPSTREAM_FX_URL, {
      signal: AbortSignal.timeout(2500),
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
    });

    if (res.ok) {
      const json = (await res.json()) as {
        result?: string;
        rates?: Record<string, unknown>;
        time_last_update_utc?: string;
      };
      const cleanRates = sanitizeRates(json.rates);
      if (cleanRates) {
        const updatedAt = new Date().toISOString();
        const entry: CachedFxPayload = {
          base: "INR",
          rates: cleanRates,
          source: "live",
          updatedAt,
          cachedAtMs: nowMs,
        };
        globalForFx.__aviaFxCache = entry;
        return NextResponse.json(
          {
            base: entry.base,
            rates: entry.rates,
            source: entry.source,
            updatedAt: entry.updatedAt,
          },
          {
            status: 200,
            headers: {
              "Cache-Control":
                "public, s-maxage=43200, stale-while-revalidate=86400",
            },
          }
        );
      }
    }
  } catch {
    // Graceful fallback to cached or static rates on timeout/network failure
  }

  if (cached) {
    return NextResponse.json(
      {
        base: cached.base,
        rates: cached.rates,
        source: cached.source,
        updatedAt: cached.updatedAt,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    );
  }

  const fallbackUpdatedAt = new Date().toISOString();
  return NextResponse.json(
    {
      base: "INR",
      rates: FALLBACK_FX_RATES,
      source: "fallback",
      updatedAt: fallbackUpdatedAt,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=43200",
      },
    }
  );
}
