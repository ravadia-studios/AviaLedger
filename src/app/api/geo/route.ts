import { NextRequest, NextResponse } from "next/server";
import {
  EU_COUNTRY_CODES,
  isValidTimeZone,
  resolveRegionForCountry,
} from "@/lib/geo";

export const dynamic = "force-dynamic";

const ALLOWED_OVERRIDE_CODES = new Set([
  "IN",
  "AE",
  "SA",
  "QA",
  "OM",
  "KW",
  "BH",
  "SG",
  "MY",
  "TH",
  "AU",
  "JP",
  "GB",
  "US",
  "CA",
  "EU",
  ...EU_COUNTRY_CODES,
]);

function safeDecodeHeader(value: string | null): string | null {
  if (!value) return null;
  try {
    return decodeURIComponent(value).trim() || null;
  } catch {
    return value.trim() || null;
  }
}

export async function GET(request: NextRequest) {
  const queryCountryRaw = request.nextUrl.searchParams
    .get("country")
    ?.trim()
    .toUpperCase();

  const headerCountry = request.headers
    .get("x-vercel-ip-country")
    ?.trim()
    .toUpperCase();
  const headerRegion = safeDecodeHeader(
    request.headers.get("x-vercel-ip-country-region")
  );
  const headerCity = safeDecodeHeader(request.headers.get("x-vercel-ip-city"));
  const headerTz = request.headers.get("x-vercel-ip-timezone")?.trim() ?? null;

  const isOverride =
    Boolean(queryCountryRaw) &&
    /^[A-Z]{2}$/.test(queryCountryRaw!) &&
    ALLOWED_OVERRIDE_CODES.has(queryCountryRaw!);

  const resolvedCountry = isOverride
    ? queryCountryRaw!
    : headerCountry && /^[A-Z]{2}$/.test(headerCountry)
      ? headerCountry
      : "IN";

  // Ignore Vercel's header timezone when caller explicitly previews another country
  const timezoneHint = isOverride
    ? undefined
    : isValidTimeZone(headerTz)
      ? headerTz
      : "Asia/Kolkata";

  const profile = resolveRegionForCountry(resolvedCountry, timezoneHint);

  return NextResponse.json(
    {
      ...profile,
      city: isOverride ? null : headerCity,
      region: isOverride ? null : headerRegion,
      detectedFrom: isOverride ? "query" : headerCountry ? "edge" : "default",
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "private, no-store",
      },
    }
  );
}
