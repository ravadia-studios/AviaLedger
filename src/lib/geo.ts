import type { SupportedCurrency } from "@/lib/format";

export interface RegionProfile {
  country: string;
  countryName: string;
  city?: string | null;
  region?: string | null;
  currency: SupportedCurrency;
  symbol: string;
  timezone: string;
  timezoneLabel: string;
  hubHints: string[];
}

export interface RegionPreset {
  id: string;
  country: string;
  countryName: string;
  shortLabel: string;
  currency: SupportedCurrency;
  symbol: string;
  timezone: string;
  timezoneLabel: string;
  defaultOrigin: string;
  defaultDestination: string;
}

export const REGION_PRESETS: RegionPreset[] = [
  {
    id: "IN",
    country: "IN",
    countryName: "India",
    shortLabel: "India",
    currency: "INR",
    symbol: "₹",
    timezone: "Asia/Kolkata",
    timezoneLabel: "IST",
    defaultOrigin: "DEL",
    defaultDestination: "BOM",
  },
  {
    id: "AE",
    country: "AE",
    countryName: "UAE",
    shortLabel: "UAE",
    currency: "AED",
    symbol: "AED",
    timezone: "Asia/Dubai",
    timezoneLabel: "GST",
    defaultOrigin: "DXB",
    defaultDestination: "BOM",
  },
  {
    id: "SG",
    country: "SG",
    countryName: "Singapore",
    shortLabel: "Singapore",
    currency: "SGD",
    symbol: "S$",
    timezone: "Asia/Singapore",
    timezoneLabel: "SGT",
    defaultOrigin: "SIN",
    defaultDestination: "DEL",
  },
  {
    id: "US",
    country: "US",
    countryName: "United States",
    shortLabel: "USA",
    currency: "USD",
    symbol: "$",
    timezone: "America/New_York",
    timezoneLabel: "EST",
    defaultOrigin: "JFK",
    defaultDestination: "DEL",
  },
  {
    id: "GB",
    country: "GB",
    countryName: "United Kingdom",
    shortLabel: "UK",
    currency: "GBP",
    symbol: "£",
    timezone: "Europe/London",
    timezoneLabel: "GMT",
    defaultOrigin: "LHR",
    defaultDestination: "BOM",
  },
  {
    id: "EU",
    country: "DE",
    countryName: "Europe",
    shortLabel: "Europe",
    currency: "EUR",
    symbol: "€",
    timezone: "Europe/Berlin",
    timezoneLabel: "CET",
    defaultOrigin: "FRA",
    defaultDestination: "DEL",
  },
];

export const EU_COUNTRY_CODES = new Set([
  "DE",
  "FR",
  "NL",
  "ES",
  "IT",
  "IE",
  "AT",
  "BE",
  "PT",
  "FI",
]);

export const COUNTRY_NAMES: Record<string, string> = {
  IN: "India",
  AE: "UAE",
  SG: "Singapore",
  GB: "United Kingdom",
  US: "United States",
  DE: "Germany",
  FR: "France",
  NL: "Netherlands",
  ES: "Spain",
  IT: "Italy",
  IE: "Ireland",
  AT: "Austria",
  BE: "Belgium",
  PT: "Portugal",
  FI: "Finland",
  EU: "Europe",
  AU: "Australia",
  CA: "Canada",
  JP: "Japan",
  QA: "Qatar",
  SA: "Saudi Arabia",
  TH: "Thailand",
  MY: "Malaysia",
};

export const FALLBACK_FX_RATES: Record<SupportedCurrency, number> = {
  INR: 1,
  AED: 0.0435,
  SGD: 0.0158,
  USD: 0.0118,
  GBP: 0.0094,
  EUR: 0.0109,
};

export const DEFAULT_REGION_PROFILE: RegionProfile = {
  country: "IN",
  countryName: "India",
  city: null,
  region: null,
  currency: "INR",
  symbol: "₹",
  timezone: "Asia/Kolkata",
  timezoneLabel: "IST",
  hubHints: ["DEL", "BOM", "BLR", "IXR"],
};

export function isValidTimeZone(tz: string | null | undefined): tz is string {
  if (!tz || typeof tz !== "string") return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function deriveTimezoneLabel(
  timeZone: string,
  fallback = "IST"
): string {
  const tz = timeZone.trim();
  if (tz === "Asia/Kolkata" || tz === "Asia/Calcutta") return "IST";
  if (tz === "Asia/Dubai" || tz === "Asia/Muscat") return "GST";
  if (tz === "Asia/Singapore") return "SGT";
  if (tz === "UTC" || tz === "Etc/UTC") return "UTC";

  if (!isValidTimeZone(tz)) return fallback;

  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      timeZoneName: "short",
    }).formatToParts(new Date());
    const raw = parts.find((p) => p.type === "timeZoneName")?.value ?? "";
    if (!raw) return fallback;
    // Normalize verbose GMT offsets where standard aviation names apply
    if (tz === "Europe/London") return raw === "BST" ? "BST" : "GMT";
    if (raw.startsWith("GMT+") || raw.startsWith("GMT-")) {
      if (tz === "Europe/Berlin" || tz === "Europe/Paris") return "CET";
      if (tz === "America/New_York") return "EST";
      if (tz === "America/Los_Angeles") return "PST";
    }
    return raw;
  } catch {
    return fallback;
  }
}

export function resolveRegionForCountry(
  rawCountry: string | null | undefined,
  detectedTimezone?: string | null
): RegionProfile {
  const code = (rawCountry ?? "IN").trim().toUpperCase().slice(0, 2) || "IN";
  const safeDetectedTz = isValidTimeZone(detectedTimezone)
    ? detectedTimezone
    : null;

  if (code === "IN") {
    return {
      country: "IN",
      countryName: "India",
      currency: "INR",
      symbol: "₹",
      timezone: "Asia/Kolkata",
      timezoneLabel: "IST",
      hubHints: ["DEL", "BOM", "BLR", "IXR"],
    };
  }

  if (code === "AE") {
    return {
      country: "AE",
      countryName: "UAE",
      currency: "AED",
      symbol: "AED",
      timezone: "Asia/Dubai",
      timezoneLabel: "GST",
      hubHints: ["DXB", "AUH"],
    };
  }

  if (code === "SG") {
    return {
      country: "SG",
      countryName: "Singapore",
      currency: "SGD",
      symbol: "S$",
      timezone: "Asia/Singapore",
      timezoneLabel: "SGT",
      hubHints: ["SIN"],
    };
  }

  if (code === "GB") {
    const tz = "Europe/London";
    return {
      country: "GB",
      countryName: "United Kingdom",
      currency: "GBP",
      symbol: "£",
      timezone: tz,
      timezoneLabel: "GMT/BST",
      hubHints: ["LHR", "LGW"],
    };
  }

  if (code === "US") {
    const tz = safeDetectedTz ?? "America/New_York";
    return {
      country: "US",
      countryName: "United States",
      currency: "USD",
      symbol: "$",
      timezone: tz,
      timezoneLabel: deriveTimezoneLabel(tz, "EST"),
      hubHints: ["JFK", "SFO"],
    };
  }

  if (code === "EU" || EU_COUNTRY_CODES.has(code)) {
    const tz = safeDetectedTz ?? "Europe/Berlin";
    return {
      country: code === "EU" ? "DE" : code,
      countryName: COUNTRY_NAMES[code] ?? "Europe",
      currency: "EUR",
      symbol: "€",
      timezone: tz,
      timezoneLabel: deriveTimezoneLabel(tz, "CET"),
      hubHints: ["FRA", "AMS", "CDG"],
    };
  }

  const tz = safeDetectedTz ?? "UTC";
  return {
    country: code,
    countryName: COUNTRY_NAMES[code] ?? code,
    currency: "USD",
    symbol: "$",
    timezone: tz,
    timezoneLabel: deriveTimezoneLabel(tz, "UTC"),
    hubHints: ["DXB", "SIN", "LHR"],
  };
}

export function getSuggestedRouteForCountry(country: string): {
  origin: string;
  destination: string;
} {
  const code = country.trim().toUpperCase();
  if (code === "AE") return { origin: "DXB", destination: "BOM" };
  if (code === "SG") return { origin: "SIN", destination: "DEL" };
  if (code === "GB") return { origin: "LHR", destination: "BOM" };
  if (code === "US") return { origin: "JFK", destination: "DEL" };
  if (code === "EU" || EU_COUNTRY_CODES.has(code)) {
    return { origin: "FRA", destination: "DEL" };
  }
  return { origin: "DEL", destination: "BOM" };
}
