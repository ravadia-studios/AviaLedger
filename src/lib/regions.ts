export type RegionKey = "IN" | "US" | "GB" | "EU" | "AE" | "SG";

export type HubLabelPos = "top" | "bottom" | "left" | "right";

export interface RegionalHub {
  code: string;
  x: number;
  y: number;
  labelPos: HubLabelPos;
}

export interface RegionalCorridor {
  origin: string;
  destination: string;
  stops: 0 | 1;
  tag: string;
}

export interface RegionAviationProfile {
  regionKey: RegionKey;
  regionLabel: string;
  networkTitle: string;
  networkSubtitle: string;
  hubs: RegionalHub[];
  corridors: RegionalCorridor[];
  quickTrackDefault: {
    origin: string;
    destination: string;
  };
  sampleFlightCodes: [string, string, string];
  bentoPreview: {
    pair: string;
    examplePriceInr: number;
    label: string;
  };
}

const EU_REGION_COUNTRIES = new Set([
  "EU",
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
  "CH",
  "SE",
  "NO",
  "DK",
  "PL",
]);

const GULF_REGION_COUNTRIES = new Set(["AE", "SA", "QA", "OM", "KW", "BH"]);
const APAC_REGION_COUNTRIES = new Set(["SG", "MY", "TH", "AU", "JP"]);
const NA_REGION_COUNTRIES = new Set(["US", "CA"]);

export function getRegionKey(countryCode: string | null | undefined): RegionKey {
  const code = (countryCode ?? "IN").trim().toUpperCase().slice(0, 2);
  if (code === "IN") return "IN";
  if (code === "GB") return "GB";
  if (EU_REGION_COUNTRIES.has(code)) return "EU";
  if (GULF_REGION_COUNTRIES.has(code)) return "AE";
  if (APAC_REGION_COUNTRIES.has(code)) return "SG";
  if (NA_REGION_COUNTRIES.has(code)) return "US";
  return "US";
}

export const REGION_PROFILES: Record<RegionKey, RegionAviationProfile> = {
  US: {
    regionKey: "US",
    regionLabel: "United States",
    networkTitle: "North America & Transatlantic Network",
    networkSubtitle:
      "Flagship US transcontinental and London routes. Click any dashed line to start live tracking.",
    hubs: [
      { code: "SFO", x: 78, y: 158, labelPos: "top" },
      { code: "LAX", x: 118, y: 236, labelPos: "bottom" },
      { code: "ORD", x: 268, y: 78, labelPos: "top" },
      { code: "JFK", x: 416, y: 138, labelPos: "top" },
      { code: "MIA", x: 376, y: 256, labelPos: "bottom" },
      { code: "LHR", x: 562, y: 98, labelPos: "top" },
    ],
    corridors: [
      { origin: "JFK", destination: "LAX", stops: 0, tag: "Transcontinental" },
      { origin: "SFO", destination: "JFK", stops: 0, tag: "Coast to Coast" },
      { origin: "JFK", destination: "LHR", stops: 0, tag: "Transatlantic" },
      { origin: "ORD", destination: "MIA", stops: 0, tag: "Domestic Hub" },
    ],
    quickTrackDefault: { origin: "JFK", destination: "LAX" },
    sampleFlightCodes: ["AA100", "DL1", "UA1"],
    bentoPreview: {
      pair: "JFK → LAX",
      examplePriceInr: 18500,
      label: "Example alert",
    },
  },
  GB: {
    regionKey: "GB",
    regionLabel: "United Kingdom",
    networkTitle: "UK & Atlantic Hub Network",
    networkSubtitle:
      "Key Heathrow, regional UK, transatlantic, and Gulf routes ready for automatic tracking.",
    hubs: [
      { code: "JFK", x: 92, y: 162, labelPos: "bottom" },
      { code: "EDI", x: 274, y: 78, labelPos: "top" },
      { code: "MAN", x: 246, y: 136, labelPos: "left" },
      { code: "LHR", x: 312, y: 196, labelPos: "bottom" },
      { code: "CDG", x: 388, y: 242, labelPos: "bottom" },
      { code: "DXB", x: 548, y: 176, labelPos: "bottom" },
    ],
    corridors: [
      { origin: "LHR", destination: "JFK", stops: 0, tag: "Transatlantic" },
      { origin: "LHR", destination: "DXB", stops: 0, tag: "Long-Haul" },
      { origin: "MAN", destination: "CDG", stops: 0, tag: "Short-Haul" },
      { origin: "LHR", destination: "EDI", stops: 0, tag: "Domestic UK" },
    ],
    quickTrackDefault: { origin: "LHR", destination: "JFK" },
    sampleFlightCodes: ["BA117", "VS3", "BA107"],
    bentoPreview: {
      pair: "LHR → JFK",
      examplePriceInr: 42000,
      label: "Example alert",
    },
  },
  EU: {
    regionKey: "EU",
    regionLabel: "Europe",
    networkTitle: "European & Long-Haul Network",
    networkSubtitle:
      "Core continental gateways and transatlantic routes. Start live tracking in one click.",
    hubs: [
      { code: "JFK", x: 92, y: 158, labelPos: "bottom" },
      { code: "LHR", x: 238, y: 174, labelPos: "bottom" },
      { code: "AMS", x: 356, y: 84, labelPos: "top" },
      { code: "CDG", x: 326, y: 196, labelPos: "bottom" },
      { code: "FRA", x: 468, y: 148, labelPos: "right" },
      { code: "BCN", x: 394, y: 266, labelPos: "bottom" },
    ],
    corridors: [
      { origin: "FRA", destination: "JFK", stops: 0, tag: "Transatlantic" },
      { origin: "CDG", destination: "BCN", stops: 0, tag: "Schengen" },
      { origin: "AMS", destination: "LHR", stops: 0, tag: "Channel Hop" },
      { origin: "FRA", destination: "CDG", stops: 0, tag: "Core EU" },
    ],
    quickTrackDefault: { origin: "FRA", destination: "JFK" },
    sampleFlightCodes: ["LH400", "AF6", "KL641"],
    bentoPreview: {
      pair: "FRA → JFK",
      examplePriceInr: 46000,
      label: "Example alert",
    },
  },
  AE: {
    regionKey: "AE",
    regionLabel: "UAE",
    networkTitle: "Gulf & Global Transit Network",
    networkSubtitle:
      "Live Gulf routes paired with flagship London and Singapore transit flights.",
    hubs: [
      { code: "LHR", x: 84, y: 108, labelPos: "top" },
      { code: "AUH", x: 246, y: 214, labelPos: "bottom" },
      { code: "DXB", x: 298, y: 146, labelPos: "top" },
      { code: "DEL", x: 422, y: 102, labelPos: "top" },
      { code: "BOM", x: 406, y: 218, labelPos: "bottom" },
      { code: "SIN", x: 556, y: 234, labelPos: "top" },
    ],
    corridors: [
      { origin: "BOM", destination: "DXB", stops: 0, tag: "Gulf Express" },
      { origin: "DXB", destination: "LHR", stops: 0, tag: "Flagship" },
      { origin: "DXB", destination: "SIN", stops: 0, tag: "Eastbound" },
      { origin: "AUH", destination: "LHR", stops: 0, tag: "Etihad Hub" },
    ],
    quickTrackDefault: { origin: "BOM", destination: "DXB" },
    sampleFlightCodes: ["EK501", "EK1", "EY101"],
    bentoPreview: {
      pair: "BOM → DXB",
      examplePriceInr: 14500,
      label: "Example alert",
    },
  },
  SG: {
    regionKey: "SG",
    regionLabel: "Singapore",
    networkTitle: "Asia-Pacific Hub Network",
    networkSubtitle:
      "Changi regional and long-haul routes connecting South Asia, East Asia, Oceania, and London.",
    hubs: [
      { code: "LHR", x: 82, y: 98, labelPos: "top" },
      { code: "DEL", x: 204, y: 126, labelPos: "top" },
      { code: "BKK", x: 294, y: 192, labelPos: "left" },
      { code: "SIN", x: 336, y: 236, labelPos: "bottom" },
      { code: "NRT", x: 492, y: 104, labelPos: "top" },
      { code: "SYD", x: 546, y: 256, labelPos: "bottom" },
    ],
    corridors: [
      { origin: "DEL", destination: "SIN", stops: 0, tag: "South Asia" },
      { origin: "SIN", destination: "NRT", stops: 0, tag: "East Asia" },
      { origin: "SIN", destination: "SYD", stops: 0, tag: "Oceania" },
      { origin: "SIN", destination: "BKK", stops: 0, tag: "ASEAN" },
    ],
    quickTrackDefault: { origin: "DEL", destination: "SIN" },
    sampleFlightCodes: ["SQ25", "SQ322", "SQ12"],
    bentoPreview: {
      pair: "DEL → SIN",
      examplePriceInr: 19500,
      label: "Example alert",
    },
  },
  IN: {
    regionKey: "IN",
    regionLabel: "India",
    networkTitle: "India & International Hub Network",
    networkSubtitle:
      "Every Indian domestic trunk and international gateway we actively monitor in real time.",
    hubs: [
      { code: "DXB", x: 118, y: 128, labelPos: "top" },
      { code: "DEL", x: 282, y: 92, labelPos: "top" },
      { code: "BOM", x: 242, y: 184, labelPos: "left" },
      { code: "IXR", x: 368, y: 168, labelPos: "right" },
      { code: "BLR", x: 298, y: 248, labelPos: "bottom" },
      { code: "SIN", x: 526, y: 252, labelPos: "top" },
    ],
    corridors: [
      { origin: "DEL", destination: "BOM", stops: 0, tag: "Trunk Route" },
      { origin: "BLR", destination: "DEL", stops: 0, tag: "Metro Direct" },
      { origin: "BOM", destination: "DXB", stops: 0, tag: "Gulf Express" },
      { origin: "IXR", destination: "BLR", stops: 0, tag: "Tech Corridor" },
      { origin: "DEL", destination: "SIN", stops: 0, tag: "International" },
    ],
    quickTrackDefault: { origin: "DEL", destination: "BOM" },
    sampleFlightCodes: ["6E2045", "AI101", "EK501"],
    bentoPreview: {
      pair: "DEL → BOM",
      examplePriceInr: 4490,
      label: "Example alert",
    },
  },
};

export function getRegionProfile(countryCode: string | null | undefined): RegionAviationProfile {
  return REGION_PROFILES[getRegionKey(countryCode)];
}

/**
 * Computes a default upcoming ISO date (YYYY-MM-DD) for 1-click corridor activation.
 * Call only inside client click handlers to avoid SSR hydration drift.
 */
export function getDefaultTrackingDateIso(daysAhead = 35): string {
  const dt = new Date(Date.now() + daysAhead * 86400000);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export const SUPPORTED_ROUTE_CURRENCIES = [
  "INR",
  "USD",
  "GBP",
  "EUR",
  "AED",
  "SGD",
] as const;

export const CURRENCY_RATES_PER_INR: Record<string, number> = {
  INR: 1,
  AED: 0.0435,
  SGD: 0.0158,
  USD: 0.0118,
  GBP: 0.0094,
  EUR: 0.0109,
  AUD: 0.0185,
  CAD: 0.0165,
  JPY: 1.78,
};

export const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: "₹",
  USD: "$",
  GBP: "£",
  EUR: "€",
  AED: "AED ",
  SGD: "S$",
  AUD: "A$",
  CAD: "C$",
  JPY: "¥",
};

export const CURRENCY_TARGET_BOUNDS: Record<
  string,
  { min: number; max: number; step: number; placeholder: string }
> = {
  INR: { min: 500, max: 500000, step: 50, placeholder: "e.g. 5500" },
  USD: { min: 10, max: 20000, step: 5, placeholder: "e.g. 180" },
  GBP: { min: 8, max: 15000, step: 5, placeholder: "e.g. 140" },
  EUR: { min: 10, max: 20000, step: 5, placeholder: "e.g. 160" },
  AED: { min: 40, max: 80000, step: 10, placeholder: "e.g. 650" },
  SGD: { min: 15, max: 25000, step: 10, placeholder: "e.g. 240" },
  AUD: { min: 15, max: 25000, step: 10, placeholder: "e.g. 260" },
  CAD: { min: 15, max: 25000, step: 10, placeholder: "e.g. 240" },
  JPY: { min: 1500, max: 3000000, step: 500, placeholder: "e.g. 25000" },
};

const POS_COUNTRY_LABELS: Record<string, string> = {
  IN: "India",
  US: "United States",
  GB: "United Kingdom",
  UK: "United Kingdom",
  EU: "Europe",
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
  AE: "UAE",
  SA: "Saudi Arabia",
  QA: "Qatar",
  OM: "Oman",
  KW: "Kuwait",
  BH: "Bahrain",
  SG: "Singapore",
  MY: "Malaysia",
  TH: "Thailand",
  AU: "Australia",
  CA: "Canada",
  JP: "Japan",
};

export function getCurrencySymbol(currency: string | null | undefined): string {
  const code = String(currency ?? "INR").trim().toUpperCase();
  return CURRENCY_SYMBOLS[code] ?? `${code} `;
}

export function getCountryDisplayName(posCountry: string | null | undefined): string {
  const code = String(posCountry ?? "IN").trim().toUpperCase().slice(0, 2);
  return POS_COUNTRY_LABELS[code] ?? code;
}

export function getTargetBoundsForCurrency(currency: string | null | undefined): {
  min: number;
  max: number;
  step: number;
  placeholder: string;
} {
  const code = String(currency ?? "INR").trim().toUpperCase();
  return CURRENCY_TARGET_BOUNDS[code] ?? CURRENCY_TARGET_BOUNDS.USD;
}

/**
 * Converts a fare from any source currency into any target currency.
 * Returns `amount` untouched (zero rounding drift) when currencies match.
 */
export function convertCurrency(
  amount: number,
  fromCurrency: string | null | undefined,
  toCurrency: string | null | undefined,
  liveRatesPerInr?: Record<string, number>
): number {
  if (!Number.isFinite(amount)) return 0;
  const from = String(fromCurrency ?? "INR").trim().toUpperCase() || "INR";
  const to = String(toCurrency ?? "INR").trim().toUpperCase() || "INR";
  if (from === to) return Math.round(amount);

  const fromRate =
    liveRatesPerInr?.[from] && liveRatesPerInr[from] > 0
      ? liveRatesPerInr[from]
      : CURRENCY_RATES_PER_INR[from];
  const toRate =
    liveRatesPerInr?.[to] && liveRatesPerInr[to] > 0
      ? liveRatesPerInr[to]
      : CURRENCY_RATES_PER_INR[to];

  if (!fromRate || !toRate || fromRate <= 0 || toRate <= 0) {
    return Math.round(amount);
  }
  const amountInInr = from === "INR" ? amount : amount / fromRate;
  return Math.round(amountInInr * toRate);
}

/**
 * Formats an integer fare in its native currency symbol without conversion.
 */
export function formatNativePrice(
  amount: number,
  currency: string | null | undefined
): string {
  const code = String(currency ?? "INR").trim().toUpperCase() || "INR";
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  if (code === "INR") {
    return `₹${rounded.toLocaleString("en-IN")}`;
  }
  const symbol = getCurrencySymbol(code);
  return `${symbol}${rounded.toLocaleString("en-US")}`;
}
