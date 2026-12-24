import type { StopsBucket } from "@/lib/types";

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
  const raw = String(sourceLayer).trim();
  if (!raw) return "—";
  switch (raw) {
    case "serpapi_gf":
      return "SerpApi";
    case "playwright_gf":
      return "Playwright";
    case "google_flights_ssr":
      return "SSR";
    case "GOOGLE_FLIGHTS_WEB":
      return "Web";
    case "SLOT5_BACKFILL":
      return "Backfill";
    default:
      return raw;
  }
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
      advice: "Below typical range — good time to book",
    };
  }
  if (typicalHighInr > 0 && currentPriceInr > typicalHighInr) {
    return {
      label: "Price High",
      tone: "rose",
      advice: "Above average — set an alert to wait for a drop",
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
  stopsBucket: StopsBucket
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

  return `https://www.google.com/travel/flights?q=${encodeURIComponent(query)}&curr=INR&gl=IN&hl=en-IN`;
}
