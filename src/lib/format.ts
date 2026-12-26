import type { StopsBucket } from "@/lib/types";

export type SupportedCurrency = "INR" | "AED" | "SGD" | "USD" | "GBP" | "EUR";

const CURRENCY_FORMATTERS: Record<SupportedCurrency, Intl.NumberFormat> = {
  INR: new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }),
  AED: new Intl.NumberFormat("en-AE", {
    style: "currency",
    currency: "AED",
    maximumFractionDigits: 0,
  }),
  SGD: new Intl.NumberFormat("en-SG", {
    style: "currency",
    currency: "SGD",
    maximumFractionDigits: 0,
  }),
  USD: new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }),
  GBP: new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }),
  EUR: new Intl.NumberFormat("en-IE", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }),
};

const DOMESTIC_INDIA_HUBS = new Set([
  "DEL",
  "BOM",
  "BLR",
  "IXR",
  "CCU",
  "HYD",
  "MAA",
  "GOI",
  "GOX",
  "PNQ",
  "AMD",
  "COK",
  "JAI",
  "LKO",
  "PAT",
  "GAU",
  "BBI",
  "SXR",
  "IXC",
  "VNS",
  "IDR",
  "NAG",
  "TRV",
  "ATQ",
  "IXB",
]);

const UAE_HUBS = new Set(["DXB", "AUH"]);
const SG_HUBS = new Set(["SIN"]);

export function convertFromInr(
  amountInr: number,
  currency: SupportedCurrency,
  rates: Record<SupportedCurrency, number>
): number {
  if (!Number.isFinite(amountInr)) return 0;
  if (currency === "INR") return Math.round(amountInr);
  const rate = rates[currency];
  if (!Number.isFinite(rate) || rate <= 0) return Math.round(amountInr);
  return Math.round(amountInr * rate);
}

export function formatMoney(
  amountInr: number,
  currency: SupportedCurrency,
  rates: Record<SupportedCurrency, number>
): string {
  const converted = convertFromInr(amountInr, currency, rates);
  if (currency === "INR") {
    return `₹${converted.toLocaleString("en-IN")}`;
  }
  if (currency === "AED") {
    return `AED ${converted.toLocaleString("en-US")}`;
  }
  if (currency === "SGD") {
    return `S$${converted.toLocaleString("en-US")}`;
  }
  const formatter = CURRENCY_FORMATTERS[currency];
  return formatter ? formatter.format(converted) : `$${converted.toLocaleString("en-US")}`;
}

export function formatLocalDateTime(
  iso: string | null | undefined,
  timeZone: string,
  tzLabel?: string
): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";

  let safeTz = "Asia/Kolkata";
  try {
    new Intl.DateTimeFormat("en-IN", { timeZone });
    safeTz = timeZone;
  } catch {
    safeTz = "Asia/Kolkata";
  }

  const formatted = new Intl.DateTimeFormat("en-IN", {
    timeZone: safeTz,
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);

  const label =
    tzLabel ??
    (safeTz === "Asia/Kolkata"
      ? "IST"
      : safeTz === "Asia/Dubai"
        ? "GST"
        : safeTz === "Asia/Singapore"
          ? "SGT"
          : "");

  return label ? `${formatted} ${label}` : formatted;
}

export function formatLocalClock(
  iso: string | Date,
  timeZone: string,
  tzLabel?: string
): string {
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";

  let safeTz = "Asia/Kolkata";
  try {
    new Intl.DateTimeFormat("en-IN", { timeZone });
    safeTz = timeZone;
  } catch {
    safeTz = "Asia/Kolkata";
  }

  const formatted = new Intl.DateTimeFormat("en-IN", {
    timeZone: safeTz,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(d);

  const label =
    tzLabel ??
    (safeTz === "Asia/Kolkata"
      ? "IST"
      : safeTz === "Asia/Dubai"
        ? "GST"
        : safeTz === "Asia/Singapore"
          ? "SGT"
          : "");

  return label ? `${formatted} ${label}` : formatted;
}

export function rankRoutesForCountry<
  T extends { origin: string; destination: string },
>(routes: T[], country: string): T[] {
  const code = (country || "IN").trim().toUpperCase();

  const score = (route: T): number => {
    const orig = route.origin.trim().toUpperCase();
    const dest = route.destination.trim().toUpperCase();
    if (code === "AE") {
      return UAE_HUBS.has(orig) || UAE_HUBS.has(dest) ? 0 : 1;
    }
    if (code === "SG") {
      return SG_HUBS.has(orig) || SG_HUBS.has(dest) ? 0 : 1;
    }
    if (code === "IN") {
      const bothDomestic =
        DOMESTIC_INDIA_HUBS.has(orig) && DOMESTIC_INDIA_HUBS.has(dest);
      return bothDomestic ? 0 : 1;
    }
    // US, GB, EU, and other international visitors see international corridors first
    const isInternational =
      !DOMESTIC_INDIA_HUBS.has(orig) || !DOMESTIC_INDIA_HUBS.has(dest);
    return isInternational ? 0 : 1;
  };

  return routes
    .map((route, idx) => ({ route, idx, rank: score(route) }))
    .sort((a, b) => (a.rank !== b.rank ? a.rank - b.rank : a.idx - b.idx))
    .map((item) => item.route);
}

const INR_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const IST_TIME_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

const IST_DATETIME_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const IST_DATETIME_12H_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});

const IST_DATE_SHORT_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const IST_DAY_HOUR_FORMATTER = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Kolkata",
  weekday: "short",
  hour: "2-digit",
  hour12: false,
});

export function formatInr(amount: number): string {
  return INR_FORMATTER.format(Math.round(amount));
}

export function formatCompactInr(amount: number): string {
  const rounded = Math.round(amount);
  return `₹${rounded.toLocaleString("en-IN")}`;
}

export function formatSignedPct(pct: number, digits = 1): string {
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(digits)}%`;
}

export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return "0m";
  const rounded = Math.round(minutes);
  const days = Math.floor(rounded / 1440);
  const hours = Math.floor((rounded % 1440) / 60);
  const mins = rounded % 60;

  if (days > 0) {
    return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  }
  if (hours > 0) {
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  return `${mins}m`;
}

export function formatIstClock(date: Date): string {
  return `${IST_TIME_FORMATTER.format(date)} IST`;
}

export function formatIstDateTime(iso: string | null): string {
  if (!iso) return "Active";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return `${IST_DATETIME_FORMATTER.format(d)} IST`;
}

export function formatIstDateTime12h(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return `${IST_DATETIME_12H_FORMATTER.format(d)} IST`;
}

export function formatSourceLayerBadge(
  sourceLayer: string | null | undefined
): string {
  if (!sourceLayer) return "—";
  const raw = String(sourceLayer).trim().toLowerCase();
  if (!raw) return "—";
  if (raw.includes("seed") || raw.includes("backfill")) {
    return "Baseline";
  }
  return "Automatic check";
}

export interface PriceVerdict {
  label: "Good Deal" | "Fair Price" | "Price High";
  tone: "emerald" | "neutral" | "rose";
  advice: string;
}

export function computePriceVerdict(
  currentPriceInr: number,
  typicalLowInr: number,
  typicalHighInr: number
): PriceVerdict {
  if (typicalLowInr > 0 && currentPriceInr < typicalLowInr) {
    return {
      label: "Good Deal",
      tone: "emerald",
      advice: "Below typical range, good time to book",
    };
  }
  if (typicalHighInr > 0 && currentPriceInr > typicalHighInr) {
    return {
      label: "Price High",
      tone: "rose",
      advice: "Above average. Set an alert to wait for a drop",
    };
  }
  return {
    label: "Fair Price",
    tone: "neutral",
    advice: "Within normal range for this route",
  };
}

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return "just now";
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return "recently";
  const diffSec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

const IST_ISO_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function dateKeyToUtcMs(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return Number.NaN;
  return Date.UTC(y, m - 1, d);
}

export function formatDepartureCountdown(isoDate: string): {
  label: string;
  isPast: boolean;
} {
  const cleanDate = isoDate.trim().slice(0, 10);
  const targetMs = dateKeyToUtcMs(cleanDate);
  if (Number.isNaN(targetMs)) return { label: "", isPast: false };
  const todayIstKey = IST_ISO_DATE_FORMATTER.format(new Date());
  const todayMs = dateKeyToUtcMs(todayIstKey);
  if (Number.isNaN(todayMs)) return { label: "", isPast: false };
  const diffDays = Math.round((targetMs - todayMs) / 86400000);
  if (diffDays < 0) return { label: "Departed", isPast: true };
  if (diffDays === 0) return { label: "Today", isPast: false };
  if (diffDays === 1) return { label: "Tomorrow", isPast: false };
  return { label: `In ${diffDays} days`, isPast: false };
}

export function formatDisplayDate(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00+05:30`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return IST_DATE_SHORT_FORMATTER.format(d);
}

export function formatStopsLabel(stopsBucket: StopsBucket): string {
  switch (stopsBucket) {
    case "NONSTOP":
      return "Nonstop";
    case "ONE_STOP":
      return "1-Stop";
    default:
      return "Any Stops";
  }
}

export function formatStopsCount(stops: number): string {
  if (stops === 0) return "Nonstop";
  if (stops === 1) return "1 stop";
  return `${stops} stops`;
}

export function getIstWeekdayAndHour(iso: string): {
  dayIndex: number;
  hourIst: number;
} {
  const parts = IST_DAY_HOUR_FORMATTER.formatToParts(new Date(iso));
  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const rawHour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const hourIst = rawHour === 24 ? 0 : rawHour;

  const weekdayMap: Record<string, number> = {
    Mon: 0,
    Tue: 1,
    Wed: 2,
    Thu: 3,
    Fri: 4,
    Sat: 5,
    Sun: 6,
  };

  return {
    dayIndex: weekdayMap[weekday] ?? 0,
    hourIst: Math.max(0, Math.min(23, hourIst)),
  };
}

export function normalizeRouteKey(
  origin: string,
  destination: string,
  departDate: string,
  stopsBucket: StopsBucket
): string {
  const orig = origin.trim().toUpperCase();
  const dest = destination.trim().toUpperCase();
  return `${orig}-${dest}:${departDate}:${stopsBucket}:ECONOMY:IN:INR`;
}

export function buildRouteSlug(
  origin: string,
  destination: string,
  departDate: string
): string {
  return `${origin.trim().toLowerCase()}-${destination.trim().toLowerCase()}-${departDate}`;
}

export function buildGoogleFlightsUrl(
  origin: string,
  destination: string,
  departDate: string,
  stopsBucket: StopsBucket,
  currency = "INR",
  glCountry = "IN"
): string {
  const stopsText =
    stopsBucket === "NONSTOP"
      ? "nonstop"
      : stopsBucket === "ONE_STOP"
        ? "1 stop"
        : "";
  const query = [
    "Flights",
    "to",
    destination.toUpperCase(),
    "from",
    origin.toUpperCase(),
    "on",
    departDate,
    "oneway",
    stopsText,
  ]
    .filter(Boolean)
    .join(" ");

  const curr = String(currency || "INR").trim().toUpperCase();
  const gl = String(glCountry || "IN").trim().toUpperCase().slice(0, 2);
  return `https://www.google.com/travel/flights?q=${encodeURIComponent(query)}&curr=${encodeURIComponent(curr)}&gl=${encodeURIComponent(gl)}&hl=en`;
}
