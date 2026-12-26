export type TimeWindow = "ANY" | "MORNING" | "AFTERNOON" | "EVENING" | "NIGHT";
export type TimeSlot = Exclude<TimeWindow, "ANY">;

export const VALID_TIME_WINDOWS: readonly TimeWindow[] = [
  "ANY",
  "MORNING",
  "AFTERNOON",
  "EVENING",
  "NIGHT",
] as const;

export const TIME_SLOTS: readonly TimeSlot[] = [
  "MORNING",
  "AFTERNOON",
  "EVENING",
  "NIGHT",
] as const;

export interface DailyFlightOption {
  airlineCode: string;
  airlineName: string;
  flightNumbers: string;
  departureTime: string; // Local "HH:MM"
  arrivalTime: string; // Local "HH:MM"
  arrivalDayOffset: number; // 0, 1, 2
  timeSlot: TimeSlot;
  durationMin: number;
  stops: number;
  layoverSummary: string | null;
  priceInr: number;
  priceLocal?: number;
  currency?: string;
  isBest: boolean;
  flightKey: string;
}

export const TIME_WINDOW_META: Record<
  TimeWindow,
  {
    label: string;
    shortRange: string;
    fullRange: string;
  }
> = {
  ANY: {
    label: "Any time",
    shortRange: "All day",
    fullRange: "Any local departure time",
  },
  MORNING: {
    label: "Morning",
    shortRange: "5am - 12pm",
    fullRange: "5:00 AM - 12:00 PM local departure",
  },
  AFTERNOON: {
    label: "Afternoon",
    shortRange: "12pm - 5pm",
    fullRange: "12:00 PM - 5:00 PM local departure",
  },
  EVENING: {
    label: "Evening",
    shortRange: "5pm - 9pm",
    fullRange: "5:00 PM - 9:00 PM local departure",
  },
  NIGHT: {
    label: "Night",
    shortRange: "9pm - 5am",
    fullRange: "9:00 PM - 5:00 AM local departure",
  },
};

export function normalizeTimeWindow(raw: unknown): TimeWindow {
  const val = String(raw ?? "").trim().toUpperCase();
  if (
    val === "MORNING" ||
    val === "AFTERNOON" ||
    val === "EVENING" ||
    val === "NIGHT"
  ) {
    return val;
  }
  return "ANY";
}

export function formatTimeWindowForEmail(window: TimeWindow): string {
  switch (window) {
    case "MORNING":
      return "Morning (5:00 AM - 12:00 PM)";
    case "AFTERNOON":
      return "Afternoon (12:00 PM - 5:00 PM)";
    case "EVENING":
      return "Evening (5:00 PM - 9:00 PM)";
    case "NIGHT":
      return "Night (9:00 PM - 5:00 AM)";
    default:
      return "Any time";
  }
}

export function formatDurationMin(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  if (safe === 0) return "";
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function parseTimeToMinutes(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return 9999;
  return Number(m[1]) * 60 + Number(m[2]);
}

function classifySlotFromTime(hhmm: string): TimeSlot {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  const hour = m ? Number(m[1]) : 9;
  if (hour >= 5 && hour < 12) return "MORNING";
  if (hour >= 12 && hour < 17) return "AFTERNOON";
  if (hour >= 17 && hour < 21) return "EVENING";
  return "NIGHT";
}

export function sanitizeDailyFlights(raw: unknown): DailyFlightOption[] {
  let list: unknown = raw;
  if (typeof raw === "string") {
    try {
      list = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];

  const out: DailyFlightOption[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const priceInr = Math.round(Number(rec.priceInr ?? 0));
    const rawLocal = Number(rec.priceLocal ?? 0);
    const priceLocal =
      Number.isFinite(rawLocal) && rawLocal > 0 ? Math.round(rawLocal) : priceInr;
    const currency =
      String(rec.currency ?? "INR").trim().toUpperCase().slice(0, 3) || "INR";
    if ((!Number.isFinite(priceInr) || priceInr <= 0) && priceLocal <= 0) continue;

    const airlineCode = String(rec.airlineCode ?? "").trim().toUpperCase().slice(0, 8);
    const airlineName = String(rec.airlineName ?? airlineCode).trim() || airlineCode;
    const flightNumbers = String(rec.flightNumbers ?? "").trim().slice(0, 64);
    const departureTime = String(rec.departureTime ?? "").trim().slice(0, 5);
    const arrivalTime = String(rec.arrivalTime ?? "").trim().slice(0, 5);
    const arrivalDayOffset = Math.max(
      0,
      Math.min(3, Math.round(Number(rec.arrivalDayOffset ?? 0)))
    );
    const rawSlot = String(rec.timeSlot ?? "").trim().toUpperCase();
    const timeSlot: TimeSlot =
      rawSlot === "MORNING" ||
      rawSlot === "AFTERNOON" ||
      rawSlot === "EVENING" ||
      rawSlot === "NIGHT"
        ? rawSlot
        : classifySlotFromTime(departureTime);
    const durationMin = Math.max(0, Math.round(Number(rec.durationMin ?? 0)));
    const stops = Math.max(0, Math.round(Number(rec.stops ?? 0)));
    const layoverRaw = rec.layoverSummary;
    const layoverSummary =
      typeof layoverRaw === "string" && layoverRaw.trim().length > 0
        ? layoverRaw.trim()
        : null;
    const isBest = Boolean(rec.isBest);
    const flightKey =
      String(rec.flightKey ?? "").trim() ||
      `${flightNumbers}|${departureTime}|${stops}`;

    out.push({
      airlineCode,
      airlineName,
      flightNumbers,
      departureTime,
      arrivalTime,
      arrivalDayOffset,
      timeSlot,
      durationMin,
      stops,
      layoverSummary,
      priceInr: priceInr > 0 ? priceInr : priceLocal,
      priceLocal,
      currency,
      isBest,
      flightKey,
    });
  }

  return out;
}
