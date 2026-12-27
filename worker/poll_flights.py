"""Cloud-hosted SCD Type 2 flight fare poller for AviaLedger (Ravadia Studios).

Fetches live INR fares via isolated per-route Playwright Chromium driving the
Google Flights search UI and writes compressed SCD Type 2 intervals into Neon
PostgreSQL without ever polluting `price_intervals` on failed or empty polls.
"""

from __future__ import annotations

import argparse
import base64
import html
import json
import os
import random
import re
import sys
import time
import traceback
import urllib.error
import urllib.parse
import urllib.request
import uuid
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from typing import Any

import psycopg
from playwright.sync_api import Browser, BrowserContext, Page, sync_playwright
from psycopg.rows import dict_row

WORKER_REGION = "github-actions"
SOURCE_LAYER = "playwright_gf"
MAX_RANK = 3
JITTER_MIN_SEC = 3.0
JITTER_MAX_SEC = 5.5
CHROME_USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/131.0.0.0 Safari/537.36"
)
GOOGLE_CONSENT_COOKIE = (
    "CONSENT=PENDING+987; "
    "SOCS=CAESHAgBEhJnd3NfMjAyMzA4MTAtMF9SQzIaAmVuIAEaBgiAo_CmBg"
)

AIRLINE_IATA_MAP: dict[str, str] = {
    "indigo": "6E",
    "air india": "AI",
    "air india express": "IX",
    "akasa air": "QP",
    "akasa": "QP",
    "spicejet": "SG",
    "vistara": "UK",
    "emirates": "EK",
    "singapore airlines": "SQ",
    "etihad": "EY",
    "etihad airways": "EY",
    "flydubai": "FZ",
    "scoot": "TR",
    "airasia": "AK",
    "air arabia": "G9",
    "qatar airways": "QR",
    "thai airways": "TG",
    "malaysia airlines": "MH",
    "lufthansa": "LH",
    "british airways": "BA",
}

CABIN_MAP: dict[str, str] = {
    "ECONOMY": "economy",
    "PREMIUM_ECONOMY": "premium-economy",
    "BUSINESS": "business",
    "FIRST": "first",
}


POS_TO_GL: dict[str, str] = {
    "IN": "in",
    "US": "us",
    "UK": "uk",
    "GB": "uk",
    "EU": "de",
    "DE": "de",
    "FR": "fr",
    "NL": "nl",
    "ES": "es",
    "IT": "it",
    "IE": "ie",
    "AT": "at",
    "BE": "be",
    "PT": "pt",
    "FI": "fi",
    "CH": "ch",
    "SE": "se",
    "NO": "no",
    "DK": "dk",
    "PL": "pl",
    "AE": "ae",
    "SA": "sa",
    "QA": "qa",
    "OM": "om",
    "KW": "kw",
    "BH": "bh",
    "SG": "sg",
    "MY": "my",
    "TH": "th",
    "JP": "jp",
    "AU": "au",
    "CA": "ca",
}

CURRENCY_SYMBOLS: dict[str, str] = {
    "INR": "₹",
    "USD": "$",
    "GBP": "£",
    "EUR": "€",
    "AED": "AED ",
    "SGD": "S$",
    "JPY": "¥",
    "AUD": "A$",
    "CAD": "C$",
}

CURRENCY_MIN_DROP: dict[str, int] = {
    "INR": 500,
    "USD": 10,
    "EUR": 10,
    "GBP": 8,
    "AUD": 15,
    "CAD": 15,
    "SGD": 15,
    "AED": 40,
    "JPY": 1500,
}

# Approximate INR per 1 unit of foreign currency (used strictly to populate legacy price_inr column)
CURRENCY_TO_INR_FALLBACK: dict[str, float] = {
    "INR": 1.0,
    "USD": 84.75,
    "GBP": 106.38,
    "EUR": 91.74,
    "AED": 22.99,
    "SGD": 63.29,
    "JPY": 0.56,
    "AUD": 54.0,
    "CAD": 60.5,
}


def resolve_gl_code(pos_country: str | None) -> str:
    """Map tracked_routes.pos_country to a valid Google Flights gl parameter."""
    code = (pos_country or "IN").strip().upper()[:2]
    return POS_TO_GL.get(code, "in")


def normalize_route_currency(currency: str | None) -> str:
    """Normalize route currency code safely to uppercase ISO code (default INR)."""
    code = (currency or "INR").strip().upper()[:3]
    return code if code and code.isalpha() else "INR"


def convert_local_to_inr(amount_local: int, currency: str | None) -> int:
    """Convert local amount to approximate INR for legacy column compatibility."""
    curr = normalize_route_currency(currency)
    if curr == "INR":
        return int(amount_local)
    rate = CURRENCY_TO_INR_FALLBACK.get(curr, 84.75)
    return max(1, int(round(amount_local * rate)))


def get_min_drop_for_currency(currency: str | None) -> int:
    """Return minimum absolute drop threshold in the route's native currency."""
    curr = normalize_route_currency(currency)
    return CURRENCY_MIN_DROP.get(curr, 10)


def format_native_price(amount: int, currency: str | None) -> str:
    """Format an integer fare using the route's native currency symbol."""
    curr = normalize_route_currency(currency)
    symbol = CURRENCY_SYMBOLS.get(curr, f"{curr} ")
    if curr == "INR":
        return f"₹{int(amount):,}"
    return f"{symbol}{int(amount):,}"


def parse_price_insights(data: dict[str, Any]) -> dict[str, int | None]:
    """Extract Google Flights native price_insights (low, high, typical) in route currency."""
    insights = data.get("price_insights") if isinstance(data, dict) else None
    if not isinstance(insights, dict):
        return {"low_local": None, "high_local": None, "typical_local": None}

    low_local: int | None = None
    high_local: int | None = None
    typical_local: int | None = None

    raw_range = insights.get("typical_price_range")
    if isinstance(raw_range, list) and len(raw_range) >= 2:
        lo = parse_price_inr(raw_range[0])
        hi = parse_price_inr(raw_range[1])
        if lo > 0:
            low_local = lo
        if hi > 0:
            high_local = hi
        if low_local is not None and high_local is not None:
            typical_local = int(round((low_local + high_local) / 2))

    raw_lowest = parse_price_inr(insights.get("lowest_price"))
    if raw_lowest > 0 and typical_local is None:
        typical_local = raw_lowest

    return {
        "low_local": low_local,
        "high_local": high_local,
        "typical_local": typical_local,
    }


@dataclass(frozen=True)
class ParsedItinerary:
    airline_code: str
    flight_numbers: str
    stops: int
    duration_min: int
    price_inr: int
    price_local: int = 0
    currency: str = "INR"

    def effective_local_price(self) -> int:
        return self.price_local if self.price_local > 0 else self.price_inr


def parse_price_inr(raw: Any) -> int:
    """Extract a positive integer INR fare from int/float/formatted strings."""
    if raw is None or isinstance(raw, bool):
        return 0
    if isinstance(raw, (int, float)):
        val = int(round(raw))
        return val if val > 0 else 0

    text = str(raw).strip()
    if not text:
        return 0

    digits = re.sub(r"[^\d.]", "", text)
    if not digits:
        return 0
    try:
        val = int(round(float(digits)))
        return val if val > 0 else 0
    except ValueError:
        return 0


def parse_duration_minutes(raw: Any) -> int:
    """Parse duration from integer minutes or strings like '2 hr 15 min' / '2h 15m'."""
    if raw is None or isinstance(raw, bool):
        return 0
    if isinstance(raw, (int, float)):
        return max(0, int(round(raw)))

    text = str(raw).lower().strip()
    if not text:
        return 0

    total = 0
    day_match = re.search(r"(\d+)\s*d", text)
    hr_match = re.search(r"(\d+)\s*(?:hr|h|hour)", text)
    min_match = re.search(r"(\d+)\s*(?:min|m\b)", text)

    if day_match:
        total += int(day_match.group(1)) * 1440
    if hr_match:
        total += int(hr_match.group(1)) * 60
    if min_match:
        total += int(min_match.group(1))

    if total == 0 and text.isdigit():
        return int(text)
    return total


def normalize_airline_code(raw_name: Any, flight_numbers: str = "") -> str:
    """Map common airline names to 2-char IATA codes, truncated safely to VARCHAR(8)."""
    text = str(raw_name or "").strip()
    lower = text.lower()

    for key, code in AIRLINE_IATA_MAP.items():
        if key in lower:
            return code[:8]

    # If the string is already a short IATA-like code (e.g., '6E', 'AI')
    if re.fullmatch(r"[A-Za-z0-9]{2,3}", text):
        return text.upper()[:8]

    # Try inferring from flight number prefix (e.g., '6E-2104' or 'AI865')
    prefix_match = re.match(r"^([A-Za-z0-9]{2})\s*[- ]?\s*\d+", flight_numbers.strip())
    if prefix_match:
        return prefix_match.group(1).upper()[:8]

    compact = re.sub(r"[^A-Za-z0-9]", "", text).upper()
    return (compact[:8] if compact else "UNK")


def extract_flight_numbers(item: Any, legs: list[Any], airline_code: str) -> str:
    """Extract readable flight numbers safely truncated to VARCHAR(48)."""
    parts: list[str] = []

    for leg in legs:
        fn = (
            getattr(leg, "flight_number", None)
            or getattr(leg, "code", None)
            or getattr(leg, "number", None)
        )
        if fn:
            parts.append(str(fn).strip())

    if not parts:
        top_fn = getattr(item, "flight_number", None) or getattr(item, "code", None)
        if top_fn:
            parts.append(str(top_fn).strip())

    if not parts:
        return f"{airline_code}-FLT"[:48]

    joined = " / ".join(dict.fromkeys(parts))
    return joined[:48]


def filter_itineraries_by_stops(
    itineraries: list[ParsedItinerary],
    stops_bucket: str | None,
) -> list[ParsedItinerary]:
    """Apply tracked_routes.stops_bucket locally after parsing."""
    bucket = (stops_bucket or "ANY").strip().upper()
    if bucket in ("NON_STOP", "NONSTOP"):
        filtered = [it for it in itineraries if it.stops == 0]
    elif bucket == "ONE_STOP":
        filtered = [it for it in itineraries if it.stops <= 1]
    else:
        filtered = list(itineraries)

    filtered.sort(key=lambda it: (it.price_inr, it.stops, it.duration_min))
    return filtered[:MAX_RANK]


def extract_itineraries(
    raw_result: Any,
    stops_bucket: str | None = None,
) -> list[ParsedItinerary]:
    """Defensively parse `fast_flights.get_flights` results into top-3 cheapest itineraries."""
    if raw_result is None:
        return []

    if isinstance(raw_result, list):
        candidates = raw_result
    else:
        flights_attr = getattr(raw_result, "flights", None)
        if isinstance(flights_attr, list):
            candidates = flights_attr
        elif isinstance(raw_result, dict) and isinstance(raw_result.get("flights"), list):
            candidates = raw_result["flights"]
        else:
            candidates = []

    parsed: list[ParsedItinerary] = []

    for item in candidates:
        raw_price = (
            item.get("price") if isinstance(item, dict) else getattr(item, "price", None)
        )
        price_inr = parse_price_inr(raw_price)
        if price_inr <= 0:
            continue

        legs_raw = (
            item.get("flights")
            if isinstance(item, dict)
            else getattr(item, "flights", None)
        )
        legs = legs_raw if isinstance(legs_raw, list) else []

        raw_airline = (
            item.get("name") or item.get("airline")
            if isinstance(item, dict)
            else getattr(item, "name", None) or getattr(item, "airline", None)
        )
        if not raw_airline and legs:
            first_leg = legs[0]
            raw_airline = (
                first_leg.get("airline")
                if isinstance(first_leg, dict)
                else getattr(first_leg, "airline", None)
            )

        raw_airlines = (
            item.get("airlines")
            if isinstance(item, dict)
            else getattr(item, "airlines", None)
        )
        if not raw_airline and isinstance(raw_airlines, list) and raw_airlines:
            raw_airline = raw_airlines[0]

        airline_code = normalize_airline_code(raw_airline)
        flight_numbers = extract_flight_numbers(item, legs, airline_code)
        if airline_code == "UNK":
            airline_code = normalize_airline_code(raw_airline, flight_numbers)

        # Compute stops safely from attribute or legs count
        raw_stops = (
            item.get("stops") if isinstance(item, dict) else getattr(item, "stops", None)
        )
        if isinstance(raw_stops, int):
            stops = max(0, raw_stops)
        elif isinstance(raw_stops, str) and raw_stops.isdigit():
            stops = max(0, int(raw_stops))
        elif isinstance(raw_stops, str) and "nonstop" in raw_stops.lower():
            stops = 0
        elif legs:
            stops = max(0, len(legs) - 1)
        else:
            stops = 0

        # Compute duration safely from attribute or sum of legs
        raw_duration = (
            item.get("duration")
            if isinstance(item, dict)
            else getattr(item, "duration", None)
        )
        duration_min = parse_duration_minutes(raw_duration)
        if duration_min <= 0 and legs:
            leg_sum = 0
            for leg in legs:
                leg_dur = (
                    leg.get("duration")
                    if isinstance(leg, dict)
                    else getattr(leg, "duration", None)
                )
                leg_sum += parse_duration_minutes(leg_dur)
            duration_min = leg_sum

        parsed.append(
            ParsedItinerary(
                airline_code=airline_code[:8],
                flight_numbers=flight_numbers[:48],
                stops=stops,
                duration_min=max(0, duration_min),
                price_inr=price_inr,
            )
        )

    return filter_itineraries_by_stops(_dedupe_itineraries(parsed), stops_bucket)


def resolve_max_stops(stops_bucket: str | None) -> int | None:
    """Map tracked_routes.stops_bucket to fast-flights max_stops."""
    bucket = (stops_bucket or "ANY").strip().upper()
    if bucket in ("NON_STOP", "NONSTOP"):
        return 0
    if bucket == "ONE_STOP":
        return 1
    return None


def next_poll_interval_hours(poll_tier: Any) -> int:
    """Schedule next poll interval based on route tier (1 -> 2h, 2 -> 4h, 3 -> 6h)."""
    if isinstance(poll_tier, int):
        if poll_tier <= 1:
            return 2
        if poll_tier == 2:
            return 4
        return 6

    text = str(poll_tier or "").strip().upper()
    if text in ("1", "TIER_1", "HIGH", "URGENT"):
        return 2
    if text in ("3", "TIER_3", "LOW", "SLOW"):
        return 6
    return 4


def backoff_interval_hours(consecutive_fails: int) -> int:
    """Exponential backoff capped at 6h for failing/empty routes."""
    return min(6, 2 ** min(consecutive_fails, 4))


def _varint(value: int) -> bytes:
    """Encode a non-negative integer as an unsigned protobuf varint."""
    n = max(0, int(value))
    out = bytearray()
    while n >= 0x80:
        out.append((n & 0x7F) | 0x80)
        n >>= 7
    out.append(n)
    return bytes(out)


def _ld(field_num: int, payload: bytes) -> bytes:
    """Encode a length-delimited protobuf field (wire type 2)."""
    return _varint((field_num << 3) | 2) + _varint(len(payload)) + payload


def _encode_place(airport_iata: str) -> bytes:
    """Encode a Google Flights Place message (type=1 airport + IATA string)."""
    iata_bytes = airport_iata.strip().upper().encode("utf-8")
    return _varint((1 << 3) | 0) + _varint(1) + _ld(2, iata_bytes)


def _encode_leg(depart_str: str, origin: str, destination: str) -> bytes:
    """Encode one Google Flights leg message (field 3)."""
    return (
        _ld(2, depart_str.encode("utf-8"))
        + _ld(13, _encode_place(origin))
        + _ld(14, _encode_place(destination))
    )


def encode_tfs_protobuf(route: dict[str, Any]) -> str:
    """Encode Google Flights' canonical CBwQAh... `tfs=` protobuf using stdlib only."""
    origin = str(route["origin"]).strip().upper()
    destination = str(route["destination"]).strip().upper()
    depart_val = route["depart_date"]
    depart_str = (
        depart_val.isoformat()
        if isinstance(depart_val, date)
        else str(depart_val)[:10]
    )

    return_val = route.get("return_date")
    return_str = (
        return_val.isoformat()
        if isinstance(return_val, date)
        else (str(return_val)[:10] if return_val else None)
    )

    cabin_key = str(route.get("cabin") or "ECONOMY").strip().upper()
    cabin_codes = {
        "ECONOMY": 1,
        "PREMIUM_ECONOMY": 2,
        "BUSINESS": 3,
        "FIRST": 4,
    }
    cabin_code = cabin_codes.get(cabin_key, 1)

    msg = bytearray()
    # field 1 = 28 (\x08\x1c), field 2 = 2 (\x10\x02) -> base64 starts with CBwQAh
    msg.extend(b"\x08\x1c\x10\x02")
    # field 3 = outbound leg
    msg.extend(_ld(3, _encode_leg(depart_str, origin, destination)))
    # field 3 = return leg (if round-trip)
    if return_str:
        msg.extend(_ld(3, _encode_leg(return_str, destination, origin)))
        trip_code = 1
    else:
        trip_code = 2

    # field 8 = 1 (unpacked varint, 1 adult)
    msg.extend(b"\x40\x01")
    # field 9 = cabin code
    msg.extend(_varint((9 << 3) | 0) + _varint(cabin_code))
    # field 14 = 1 (display flag)
    msg.extend(b"\x70\x01")
    # field 16 = submessage with field 1 = -1 (int64)
    msg.extend(b"\x82\x01\x0b\x08\xff\xff\xff\xff\xff\xff\xff\xff\xff\x01")
    # field 19 = 2 (one-way) or 1 (round-trip)
    msg.extend(_varint((19 << 3) | 0) + _varint(trip_code))

    return base64.urlsafe_b64encode(bytes(msg)).rstrip(b"=").decode("ascii")


def build_canonical_tfs_url(route: dict[str, Any]) -> str:
    """Build primary Google Flights URL using verified Field-16 tfs= protobuf."""
    currency = normalize_route_currency(route.get("currency"))
    gl_code = resolve_gl_code(route.get("pos_country"))
    tfs = encode_tfs_protobuf(route)
    return (
        f"https://www.google.com/travel/flights"
        f"?tfs={tfs}&hl=en&gl={gl_code}&curr={currency}"
    )


def build_natural_query_url(route: dict[str, Any]) -> str:
    """Build fallback Google Flights plain-English `q=` URL (no /search path)."""
    origin = str(route["origin"]).strip().upper()
    destination = str(route["destination"]).strip().upper()
    depart_val = route["depart_date"]
    depart_str = (
        depart_val.isoformat()
        if isinstance(depart_val, date)
        else str(depart_val)[:10]
    )

    return_val = route.get("return_date")
    return_str = (
        return_val.isoformat()
        if isinstance(return_val, date)
        else (str(return_val)[:10] if return_val else None)
    )

    if return_str:
        query_text = (
            f"Round trip flights from {origin} to {destination} "
            f"departing {depart_str} returning {return_str}"
        )
    else:
        query_text = f"One-way flights from {origin} to {destination} on {depart_str}"

    cabin_key = str(route.get("cabin") or "ECONOMY").strip().upper()
    cabin_phrases = {
        "PREMIUM_ECONOMY": "premium economy",
        "BUSINESS": "business class",
        "FIRST": "first class",
    }
    if cabin_key in cabin_phrases:
        query_text = f"{query_text} {cabin_phrases[cabin_key]}"

    currency = normalize_route_currency(route.get("currency"))
    gl_code = resolve_gl_code(route.get("pos_country"))
    encoded_q = urllib.parse.quote(query_text, safe="")
    return (
        f"https://www.google.com/travel/flights"
        f"?q={encoded_q}&hl=en&gl={gl_code}&curr={currency}"
    )


def resolve_google_flights_url(
    query: Any,
    currency: str = "INR",
    pos_country: str = "IN",
) -> str | None:
    """Build fallback Google Flights search URL with unpadded tfs= (no tfu=)."""
    curr = normalize_route_currency(currency)
    gl_code = resolve_gl_code(pos_country)

    as_b64 = getattr(query, "as_b64", None)
    if callable(as_b64):
        try:
            b64_raw = as_b64()
            b64_str = b64_raw.decode("utf-8") if isinstance(b64_raw, bytes) else str(b64_raw)
            b64_str = b64_str.rstrip("=")
            if b64_str:
                tfs = urllib.parse.quote(b64_str, safe="")
                return (
                    f"https://www.google.com/travel/flights/search"
                    f"?tfs={tfs}&hl=en&gl={gl_code}&curr={curr}"
                )
        except Exception:
            pass

    for attr in ("url", "as_url"):
        val = getattr(query, attr, None)
        if callable(val):
            try:
                url = val()
                if isinstance(url, str) and url.startswith("http"):
                    return url
            except Exception:
                pass
        elif isinstance(val, str) and val.startswith("http"):
            return val

    as_str = str(query)
    if as_str.startswith("http"):
        return as_str
    return None


CURRENCY_ARIA_PATTERNS: dict[str, tuple[str, ...]] = {
    "INR": (
        r"(?:from\s+)?([\d,]+(?:\.\d+)?)\s*indian\s+rupees?",
        r"₹\s*([\d,]+(?:\.\d+)?)",
        r"\binr\s*([\d,]+(?:\.\d+)?)",
        r"([\d,]+(?:\.\d+)?)\s*inr\b",
    ),
    "USD": (
        r"(?:from\s+)?([\d,]+(?:\.\d+)?)\s*(?:us|u\.s\.)?\s*dollars?",
        r"(?<![A-Za-z])\$\s*([\d,]+(?:\.\d+)?)",
        r"\busd\s*([\d,]+(?:\.\d+)?)",
        r"([\d,]+(?:\.\d+)?)\s*usd\b",
    ),
    "GBP": (
        r"(?:from\s+)?([\d,]+(?:\.\d+)?)\s*(?:british\s+)?pounds?(?:\s+sterling)?",
        r"£\s*([\d,]+(?:\.\d+)?)",
        r"\bgbp\s*([\d,]+(?:\.\d+)?)",
        r"([\d,]+(?:\.\d+)?)\s*gbp\b",
    ),
    "EUR": (
        r"(?:from\s+)?([\d,]+(?:\.\d+)?)\s*euros?",
        r"€\s*([\d,]+(?:\.\d+)?)",
        r"\beur\s*([\d,]+(?:\.\d+)?)",
        r"([\d,]+(?:\.\d+)?)\s*eur\b",
    ),
    "AED": (
        r"(?:from\s+)?([\d,]+(?:\.\d+)?)\s*(?:uae\s+|emirati\s+)?dirhams?",
        r"\baed\s*([\d,]+(?:\.\d+)?)",
        r"([\d,]+(?:\.\d+)?)\s*aed\b",
    ),
    "SGD": (
        r"(?:from\s+)?([\d,]+(?:\.\d+)?)\s*singapore\s+dollars?",
        r"S\$\s*([\d,]+(?:\.\d+)?)",
        r"\bsgd\s*([\d,]+(?:\.\d+)?)",
        r"([\d,]+(?:\.\d+)?)\s*sgd\b",
    ),
    "AUD": (
        r"(?:from\s+)?([\d,]+(?:\.\d+)?)\s*australian\s+dollars?",
        r"A\$\s*([\d,]+(?:\.\d+)?)",
        r"\baud\s*([\d,]+(?:\.\d+)?)",
        r"([\d,]+(?:\.\d+)?)\s*aud\b",
    ),
    "CAD": (
        r"(?:from\s+)?([\d,]+(?:\.\d+)?)\s*canadian\s+dollars?",
        r"C\$\s*([\d,]+(?:\.\d+)?)",
        r"\bcad\s*([\d,]+(?:\.\d+)?)",
        r"([\d,]+(?:\.\d+)?)\s*cad\b",
    ),
    "JPY": (
        r"(?:from\s+)?([\d,]+(?:\.\d+)?)\s*(?:japanese\s+)?yen",
        r"¥\s*([\d,]+(?:\.\d+)?)",
        r"\bjpy\s*([\d,]+(?:\.\d+)?)",
        r"([\d,]+(?:\.\d+)?)\s*jpy\b",
    ),
}


def parse_accessible_price_local(text: str, currency: str = "INR") -> int:
    """Extract price strictly matching the route's currency; returns 0 on mismatch."""
    if not text:
        return 0
    curr = normalize_route_currency(currency)
    # Guard: never mis-parse INR cards when a non-INR route was requested
    if curr != "INR" and re.search(
        r"₹|\bindian\s+rupees?\b|\binr\b", text, flags=re.IGNORECASE
    ):
        return 0
    # Guard: avoid parsing bare "$" as USD when text explicitly says S$/A$/C$
    if curr == "USD" and re.search(
        r"\bsingapore\s+dollars?\b|\baustralian\s+dollars?\b|\bcanadian\s+dollars?\b|\b[SAC]\$\s*\d",
        text,
        flags=re.IGNORECASE,
    ):
        return 0

    patterns = CURRENCY_ARIA_PATTERNS.get(curr)
    if not patterns:
        escaped = re.escape(curr)
        patterns = (
            rf"\b{escaped}\s*([\d,]+(?:\.\d+)?)",
            rf"([\d,]+(?:\.\d+)?)\s*{escaped}\b",
        )
    for pat in patterns:
        match = re.search(pat, text, flags=re.IGNORECASE)
        if match:
            price = parse_price_inr(match.group(1))
            if price > 0:
                return price
    return 0


def parse_accessible_price_inr(text: str) -> int:
    """Extract INR price from aria-label or card text ('Indian rupees', 'INR', '₹')."""
    return parse_accessible_price_local(text, "INR")


def parse_accessible_stops(text: str) -> int:
    """Extract stop count from accessible flight card text."""
    lower = text.lower()
    if "nonstop" in lower or "non-stop" in lower or "direct flight" in lower:
        return 0
    match = re.search(r"\b(\d+)\s+stops?\b", lower)
    if match:
        return max(0, int(match.group(1)))
    return 0


def parse_accessible_airline(text: str) -> str:
    """Infer carrier IATA code from aria-label ('flight with IndiGo.') or card text."""
    with_match = re.search(
        r"\bwith\s+([A-Za-z0-9 &'\-]+?)(?:\.|,|\s+Leaves\b|\s+Departs\b|\s+Operated\b)",
        text,
        flags=re.IGNORECASE,
    )
    if with_match:
        candidate = with_match.group(1).strip()
        # Handle multi-carrier strings like "IndiGo and Air India" by taking primary carrier
        primary = re.split(r"\s+and\s+|\s*,\s*", candidate, maxsplit=1)[0].strip()
        code = normalize_airline_code(primary)
        if code and code != "UNK":
            return code

    lower = text.lower()
    for name, code in AIRLINE_IATA_MAP.items():
        if name in lower:
            return code[:8]
    return "UNK"


def parse_card_aria_and_text(
    aria_label: str,
    inner_text: str,
    currency: str = "INR",
) -> ParsedItinerary | None:
    """Parse one rendered Google Flights result card strictly in route currency."""
    combined = f"{aria_label}\n{inner_text}".strip()
    if not combined:
        return None

    curr = normalize_route_currency(currency)
    price_local = parse_accessible_price_local(aria_label, curr) or parse_accessible_price_local(
        inner_text, curr
    )
    if price_local <= 0:
        return None
    price_inr = convert_local_to_inr(price_local, curr)

    # Prefer accessible aria-label, fall back to inner_text
    source_text = aria_label if aria_label.strip() else inner_text
    stops = parse_accessible_stops(source_text)
    if stops == 0 and "nonstop" not in source_text.lower() and "non-stop" not in source_text.lower():
        stops = parse_accessible_stops(inner_text)

    dur_match = re.search(
        r"total\s+duration\s+(\d+\s*(?:d|day|hr|h|hour)[a-z0-9\s]*?)(?:\.|$|,|\n)",
        source_text,
        flags=re.IGNORECASE,
    )
    duration_min = parse_duration_minutes(dur_match.group(1)) if dur_match else 0
    if duration_min <= 0:
        generic_dur = re.search(
            r"\b(\d+\s*(?:hr|h)\s*(?:\d+\s*(?:min|m))?|\d+\s*(?:min|m))\b",
            combined,
            flags=re.IGNORECASE,
        )
        duration_min = parse_duration_minutes(generic_dur.group(1)) if generic_dur else 0

    airline_code = parse_accessible_airline(aria_label)
    if airline_code == "UNK":
        airline_code = parse_accessible_airline(inner_text)

    flight_match = re.search(
        r"\b((?=[A-Z0-9]*[A-Z])[A-Z0-9]{2}[-\s]?\d{2,4})\b", combined
    )
    flight_numbers = (
        flight_match.group(1).replace(" ", "-").upper()[:48]
        if flight_match
        else f"{airline_code}-FLT"[:48]
    )

    return ParsedItinerary(
        airline_code=airline_code[:8],
        flight_numbers=flight_numbers[:48],
        stops=stops,
        duration_min=max(0, duration_min),
        price_inr=price_inr,
        price_local=price_local,
        currency=curr,
    )


def handle_consent_if_present(page: Page) -> None:
    """Click Google consent button if redirected to consent.google.com or modal is visible."""
    selectors = (
        'button:has-text("Reject all")',
        'button:has-text("Accept all")',
        'button:has-text("I agree")',
    )
    on_consent = "consent.google.com" in (page.url or "").lower()

    for selector in selectors:
        try:
            locator = page.locator(selector).first
            if locator.is_visible(timeout=1500 if on_consent else 500):
                locator.click(timeout=5000)
                page.wait_for_load_state("domcontentloaded", timeout=15000)
                page.wait_for_timeout(1200)
                return
        except Exception:
            continue


def is_blank_homepage_title(title: str) -> bool:
    """Detect Google Flights blank landing page title."""
    return "find cheap flights worldwide" in (title or "").lower()


def parse_clock_time_hhmm(raw: Any) -> str:
    """Parse local wall-clock time into 'HH:MM' from [H, M], 24h, or 12h AM/PM formats."""
    if raw is None or isinstance(raw, bool):
        return ""
    if isinstance(raw, (list, tuple)) and len(raw) >= 1:
        try:
            hour = int(raw[0])
            minute = int(raw[1]) if len(raw) >= 2 and raw[1] is not None else 0
        except (TypeError, ValueError):
            return ""
        if 0 <= hour <= 23 and 0 <= minute <= 59:
            return f"{hour:02d}:{minute:02d}"
        return ""

    text = str(raw).replace("\u202f", " ").replace("\xa0", " ").strip()
    if not text:
        return ""

    # 12-hour format with AM/PM (e.g. "6:15 AM", "12:05 AM", "12:45 PM")
    m_ampm = re.search(r"\b(\d{1,2}):(\d{2})\s*([AaPp])\.?[Mm]\.?\b", text)
    if m_ampm:
        hour = int(m_ampm.group(1))
        minute = int(m_ampm.group(2))
        mer = m_ampm.group(3).upper()
        if 1 <= hour <= 12 and 0 <= minute <= 59:
            if mer == "A":
                hour = 0 if hour == 12 else hour
            else:
                hour = 12 if hour == 12 else hour + 12
            return f"{hour:02d}:{minute:02d}"
        return ""

    # ISO datetime or 24-hour format (e.g. "2027-02-28 06:15", "08:30", "23:40")
    m_24 = re.search(r"(?:^|[ T])(\d{1,2}):(\d{2})\b", text)
    if m_24:
        hour = int(m_24.group(1))
        minute = int(m_24.group(2))
        if 0 <= hour <= 23 and 0 <= minute <= 59:
            return f"{hour:02d}:{minute:02d}"
    return ""


def _hhmm_to_minutes(hhmm: str) -> int | None:
    m = re.match(r"^(\d{2}):(\d{2})$", str(hhmm or "").strip())
    if not m:
        return None
    return int(m.group(1)) * 60 + int(m.group(2))


def _parse_date_tuple(raw: Any) -> date | None:
    if isinstance(raw, (list, tuple)) and len(raw) >= 3:
        try:
            y = int(raw[0])
            mo = int(raw[1])
            d = int(raw[2])
            if 1990 <= y <= 2100:
                return date(y, mo, d)
        except (TypeError, ValueError):
            return None
    return None


def _compute_arrival_day_offset(
    dep_date: date | None,
    arr_date: date | None,
    dep_time: str,
    arr_time: str,
    explicit_offset: int | None = None,
) -> int:
    if explicit_offset is not None and explicit_offset > 0:
        return max(0, min(3, int(explicit_offset)))
    if dep_date is not None and arr_date is not None:
        return max(0, min(3, (arr_date - dep_date).days))
    dep_min = _hhmm_to_minutes(dep_time)
    arr_min = _hhmm_to_minutes(arr_time)
    if dep_min is not None and arr_min is not None and arr_min < dep_min:
        return 1
    return 0


def finalize_daily_flights(
    raw_flights: list[dict[str, Any]],
    stops_bucket: str | None = None,
    limit: int = 40,
) -> list[dict[str, Any]]:
    """Filter, classify local timeSlot, deduplicate by flightKey, sort, and cap daily flights."""
    bucket = (stops_bucket or "ANY").strip().upper()
    by_key: dict[str, dict[str, Any]] = {}

    for item in raw_flights:
        if not isinstance(item, dict):
            continue
        price_local = parse_price_inr(item.get("priceLocal"))
        if price_local <= 0:
            price_local = parse_price_inr(item.get("priceInr"))
        if price_local <= 0:
            continue

        route_currency = normalize_route_currency(item.get("currency"))
        price_inr = parse_price_inr(item.get("priceInr")) or convert_local_to_inr(
            price_local, route_currency
        )
        stops = max(0, int(item.get("stops") or 0))
        if bucket in ("NON_STOP", "NONSTOP") and stops != 0:
            continue
        if bucket == "ONE_STOP" and stops > 1:
            continue

        dep_time = parse_clock_time_hhmm(item.get("departureTime"))
        arr_time = parse_clock_time_hhmm(item.get("arrivalTime"))
        if not dep_time:
            continue

        airline_code = (str(item.get("airlineCode") or "UNK").strip().upper() or "UNK")[:8]
        airline_name = (
            re.sub(r"\s+", " ", str(item.get("airlineName") or airline_code).strip())
            or airline_code
        )[:64]
        flight_numbers = (
            re.sub(r"\s+", " ", str(item.get("flightNumbers") or f"{airline_code}-FLT").strip())
            or f"{airline_code}-FLT"
        )[:64]
        duration_min = max(0, int(item.get("durationMin") or 0))
        arrival_day_offset = max(0, min(3, int(item.get("arrivalDayOffset") or 0)))
        layover_raw = item.get("layoverSummary")
        layover_summary = (
            re.sub(r"\s+", " ", str(layover_raw).strip())[:64]
            if stops > 0 and layover_raw is not None and str(layover_raw).strip()
            else (None if stops == 0 else ("1 stop" if stops == 1 else f"{stops} stops"))
        )
        is_best = bool(item.get("isBest"))
        time_slot = classify_time_slot(dep_time)
        flight_key = str(item.get("flightKey") or "").strip() or f"{flight_numbers}|{dep_time}|{stops}"

        normalized: dict[str, Any] = {
            "airlineCode": airline_code,
            "airlineName": airline_name,
            "flightNumbers": flight_numbers,
            "departureTime": dep_time,
            "arrivalTime": arr_time,
            "arrivalDayOffset": arrival_day_offset,
            "timeSlot": time_slot,
            "durationMin": duration_min,
            "stops": stops,
            "layoverSummary": layover_summary,
            "priceInr": price_inr,
            "priceLocal": price_local,
            "currency": route_currency,
            "isBest": is_best,
            "flightKey": flight_key,
        }

        prev = by_key.get(flight_key)
        if prev is None or price_local < int(prev["priceLocal"]):
            by_key[flight_key] = normalized
        elif price_local == int(prev["priceLocal"]) and is_best and not prev["isBest"]:
            by_key[flight_key] = normalized

    flights = list(by_key.values())
    flights.sort(
        key=lambda f: (
            int(f["priceLocal"]),
            int(f["stops"]),
            int(f["durationMin"]),
            str(f["departureTime"]),
        )
    )
    return flights[: max(1, int(limit))]


def _parse_accessible_month_day(text: str) -> tuple[int, int] | None:
    months = {
        "jan": 1, "january": 1,
        "feb": 2, "february": 2,
        "mar": 3, "march": 3,
        "apr": 4, "april": 4,
        "may": 5,
        "jun": 6, "june": 6,
        "jul": 7, "july": 7,
        "aug": 8, "august": 8,
        "sep": 9, "sept": 9, "september": 9,
        "oct": 10, "october": 10,
        "nov": 11, "november": 11,
        "dec": 12, "december": 12,
    }
    clean = str(text or "").strip()
    m1 = re.search(
        r"\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2})\b",
        clean,
        flags=re.IGNORECASE,
    )
    if m1:
        return (months[m1.group(1).lower()], int(m1.group(2)))
    m2 = re.search(
        r"\b(\d{1,2})\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\b",
        clean,
        flags=re.IGNORECASE,
    )
    if m2:
        return (months[m2.group(2).lower()], int(m2.group(1)))
    return None


def _month_day_diff(dep_md: tuple[int, int] | None, arr_md: tuple[int, int] | None) -> int | None:
    if not dep_md or not arr_md:
        return None
    if dep_md == arr_md:
        return 0
    try:
        d1 = date(2028, dep_md[0], dep_md[1])
        d2 = date(2028, arr_md[0], arr_md[1])
        diff = (d2 - d1).days
        if diff < -180:
            d2 = date(2029, arr_md[0], arr_md[1])
            diff = (d2 - d1).days
        if 0 <= diff <= 3:
            return diff
    except ValueError:
        return None
    return None


def parse_card_daily_flight(
    aria_label: str,
    inner_text: str,
    currency: str = "INR",
    is_best: bool = False,
) -> dict[str, Any] | None:
    """Extract a DailyFlightOption dict from a rendered Google Flights card."""
    curr = normalize_route_currency(currency)
    price_local = parse_accessible_price_local(aria_label, curr) or parse_accessible_price_local(
        inner_text, curr
    )
    if price_local <= 0:
        return None
    price_inr = convert_local_to_inr(price_local, curr)

    aria_clean = str(aria_label or "").replace("\u202f", " ").replace("\xa0", " ")
    text_clean = str(inner_text or "").replace("\u202f", " ").replace("\xa0", " ")
    combined = f"{aria_clean}\n{text_clean}".strip()
    if not combined:
        return None

    dep_time = ""
    arr_time = ""
    explicit_offset: int | None = None

    # 1. Accessible aria-label ("Leaves ... at 6:15 AM on ... and arrives ... at 8:50 AM on ...")
    leaves_match = re.search(
        r"\b(?:leaves|departs)\b.*?\bat\s+(\d{1,2}:\d{2}(?:\s*[AP]\.?M\.?)?)(?:\s+on\s+([^.]+?))?(?=\s+and\s+(?:arrives|lands)|\.|$)",
        aria_clean,
        flags=re.IGNORECASE,
    )
    arrives_match = re.search(
        r"\barrives\b.*?\bat\s+(\d{1,2}:\d{2}(?:\s*[AP]\.?M\.?)?)(?:\s+on\s+([^.]+?))?(?=\.|\s+Total\s+duration|$)",
        aria_clean,
        flags=re.IGNORECASE,
    )
    if leaves_match:
        dep_time = parse_clock_time_hhmm(leaves_match.group(1))
    if arrives_match:
        arr_time = parse_clock_time_hhmm(arrives_match.group(1))
    if leaves_match and arrives_match:
        dep_md = _parse_accessible_month_day(leaves_match.group(2) or "")
        arr_md = _parse_accessible_month_day(arrives_match.group(2) or "")
        explicit_offset = _month_day_diff(dep_md, arr_md)

    # 2. Fallback visible time range ("6:15 AM – 8:50 AM" or "06:15 – 08:50+1")
    if not dep_time or not arr_time:
        range_match = re.search(
            r"(\d{1,2}:\d{2}(?:\s*[AP]\.?M\.?)?)\s*(?:[\u2013\u2014\-]|to)\s*(\d{1,2}:\d{2}(?:\s*[AP]\.?M\.?)?)(?:\s*\+(\d))?",
            text_clean,
            flags=re.IGNORECASE,
        )
        if range_match:
            if not dep_time:
                dep_time = parse_clock_time_hhmm(range_match.group(1))
            if not arr_time:
                arr_time = parse_clock_time_hhmm(range_match.group(2))
            if explicit_offset is None and range_match.group(3):
                explicit_offset = int(range_match.group(3))

    if explicit_offset is None:
        plus_match = re.search(r"\+(\d)\s*(?:d|day)?\b", combined, flags=re.IGNORECASE)
        if plus_match and re.search(r"(?:arrives|\d{1,2}:\d{2}\s*\+\d)", combined, flags=re.IGNORECASE):
            explicit_offset = int(plus_match.group(1))
        elif re.search(r"\bnext\s+day\b", combined, flags=re.IGNORECASE):
            explicit_offset = 1

    if not dep_time:
        return None

    source_text = aria_clean if aria_clean.strip() else text_clean
    stops = parse_accessible_stops(source_text)
    if stops == 0 and "nonstop" not in source_text.lower() and "non-stop" not in source_text.lower():
        stops = parse_accessible_stops(text_clean)

    dur_match = re.search(
        r"total\s+duration\s+(\d+\s*(?:d|day|hr|h|hour)[a-z0-9\s]*?)(?:\.|$|,|\n)",
        source_text,
        flags=re.IGNORECASE,
    )
    duration_min = parse_duration_minutes(dur_match.group(1)) if dur_match else 0
    if duration_min <= 0:
        generic_dur = re.search(
            r"\b(\d+\s*(?:hr|h)\s*(?:\d+\s*(?:min|m))?|\d+\s*(?:min|m))\b",
            combined,
            flags=re.IGNORECASE,
        )
        duration_min = parse_duration_minutes(generic_dur.group(1)) if generic_dur else 0

    airline_name = ""
    with_match = re.search(
        r"\bwith\s+([A-Za-z0-9 &'\-]+?)(?:\.|,|\s+Leaves\b|\s+Departs\b|\s+Operated\b)",
        aria_clean,
        flags=re.IGNORECASE,
    )
    if with_match:
        airline_name = re.split(r"\s+and\s+|\s*,\s*", with_match.group(1).strip(), maxsplit=1)[0].strip()
    if not airline_name:
        lower_comb = combined.lower()
        for known_name in AIRLINE_IATA_MAP:
            if known_name in lower_comb:
                airline_name = known_name.title()
                break

    airline_code = normalize_airline_code(airline_name) if airline_name else parse_accessible_airline(combined)
    if not airline_name:
        airline_name = _EMAIL_AIRLINE_NAMES.get(airline_code, airline_code)

    flight_match = re.search(
        r"\b((?=[A-Z0-9]*[A-Z])[A-Z0-9]{2}[-\s]?\d{2,4})\b", combined
    )
    flight_numbers = (
        flight_match.group(1).replace(" ", "-").upper()[:64]
        if flight_match
        else f"{airline_code}-FLT"[:64]
    )

    layover_summary: str | None = None
    if stops > 0:
        lv_match = re.search(
            r"(\d+\s*(?:hr|h)\s*(?:\d+\s*(?:min|m))?|\d+\s*(?:min|m))\s+(?:layover\s+(?:at|in)|in)\s+([A-Z]{3})\b",
            combined,
            flags=re.IGNORECASE,
        )
        if lv_match:
            lv_dur = _format_duration_short(parse_duration_minutes(lv_match.group(1)))
            lv_code = lv_match.group(2).upper()
            layover_summary = f"{lv_dur} in {lv_code}" if lv_dur else f"Stop in {lv_code}"
        else:
            stop_code_match = re.search(r"\b(?:stop|layover)\s+(?:in|at)\s+([A-Z]{3})\b", combined, flags=re.IGNORECASE)
            if stop_code_match:
                layover_summary = f"Stop in {stop_code_match.group(1).upper()}"
            else:
                layover_summary = "1 stop" if stops == 1 else f"{stops} stops"

    arrival_day_offset = _compute_arrival_day_offset(
        None, None, dep_time, arr_time, explicit_offset=explicit_offset
    )
    flight_key = f"{flight_numbers}|{dep_time}|{stops}"

    return {
        "airlineCode": airline_code[:8],
        "airlineName": airline_name[:64],
        "flightNumbers": flight_numbers,
        "departureTime": dep_time,
        "arrivalTime": arr_time,
        "arrivalDayOffset": arrival_day_offset,
        "timeSlot": classify_time_slot(dep_time),
        "durationMin": max(0, duration_min),
        "stops": stops,
        "layoverSummary": layover_summary,
        "priceInr": price_inr,
        "priceLocal": price_local,
        "currency": curr,
        "isBest": bool(is_best),
        "flightKey": flight_key,
    }


def _extract_from_rendered_page(
    page: Page,
    stops_bucket: str | None,
    currency: str = "INR",
) -> tuple[list[ParsedItinerary], list[dict[str, Any]]]:
    """Run Layer 2 (DOM aria-label + card innerText) and fallback ds:1 parsers."""
    route_currency = normalize_route_currency(currency)

    # Best-effort single click on "View more flights" to capture flights beyond initial fold
    try:
        more_btn = page.locator(
            'button:has-text("View more flights"), button[aria-label*="more flights" i]'
        ).first
        if more_btn.is_visible(timeout=800):
            more_btn.click(timeout=2500)
            page.wait_for_timeout(1500)
    except Exception:
        pass

    raw_cards: list[dict[str, Any]] = page.evaluate(
        """() => {
            const seen = new Set();
            const out = [];
            const priceRe = /₹\\s?[\\d,]+|INR\\s?[\\d,]+|indian\\s+rupees?|\\$\\s?[\\d,]+|USD\\s?[\\d,]+|dollars?|£\\s?[\\d,]+|GBP\\s?[\\d,]+|pounds?|€\\s?[\\d,]+|EUR\\s?[\\d,]+|euros?|AED\\s?[\\d,]+|dirhams?|S\\$\\s?[\\d,]+|SGD\\s?[\\d,]+|A\\$\\s?[\\d,]+|AUD\\s?[\\d,]+|C\\$\\s?[\\d,]+|CAD\\s?[\\d,]+|¥\\s?[\\d,]+|JPY\\s?[\\d,]+|yen/i;

            // Track whether an element sits under "Top/Best departing flights" vs "Other departing flights"
            const isElementInBestSection = (el) => {
                let node = el;
                while (node && node !== document.body) {
                    let prev = node.previousElementSibling;
                    while (prev) {
                        const heading = (prev.innerText || "").toLowerCase();
                        if (heading.includes("other departing flights") || heading.includes("other flights")) {
                            return false;
                        }
                        if (heading.includes("top departing flights") || heading.includes("best departing flights")) {
                            return true;
                        }
                        prev = prev.previousElementSibling;
                    }
                    node = node.parentElement;
                }
                return false;
            };

            const push = (el, ariaOverride) => {
                if (!el || seen.has(el)) return;
                seen.add(el);
                const aria = ariaOverride !== undefined ? ariaOverride : (el.getAttribute("aria-label") || "");
                const text = el.innerText || "";
                if (aria || text) out.push({ aria, text, isBest: isElementInBestSection(el) });
            };

            document.querySelectorAll("li.pIav2d, [role='listitem'], li").forEach((el) => {
                const nested = el.querySelector("[aria-label*='rupees' i], [aria-label*='INR' i], [aria-label*='₹'], [aria-label*='dollars' i], [aria-label*='USD' i], [aria-label*='$'], [aria-label*='pounds' i], [aria-label*='GBP' i], [aria-label*='£'], [aria-label*='euros' i], [aria-label*='EUR' i], [aria-label*='€'], [aria-label*='dirhams' i], [aria-label*='AED' i], [aria-label*='SGD' i], [aria-label*='yen' i], [aria-label*='¥']");
                const aria = (nested && nested.getAttribute("aria-label")) || el.getAttribute("aria-label") || "";
                const text = el.innerText || "";
                if (priceRe.test(aria) || priceRe.test(text)) {
                    push(el, aria);
                }
            });

            document.querySelectorAll("[aria-label]").forEach((el) => {
                const aria = el.getAttribute("aria-label") || "";
                const lower = aria.toLowerCase();
                if (
                    lower.includes("flight") &&
                    priceRe.test(aria)
                ) {
                    push(el);
                }
            });

            return out;
        }"""
    )

    parsed: list[ParsedItinerary] = []
    daily_raw: list[dict[str, Any]] = []
    dedupe_keys: set[tuple[str, int, int, int]] = set()
    for card in raw_cards:
        aria = card.get("aria") or ""
        text = card.get("text") or ""
        is_best = bool(card.get("isBest"))
        item = parse_card_aria_and_text(aria, text, currency=route_currency)
        if item is not None:
            key = (item.airline_code, item.stops, item.duration_min, item.price_inr)
            if key not in dedupe_keys:
                dedupe_keys.add(key)
                parsed.append(item)
        daily = parse_card_daily_flight(
            aria, text, currency=route_currency, is_best=is_best
        )
        if daily is not None:
            daily_raw.append(daily)

    itineraries = filter_itineraries_by_stops(parsed, stops_bucket)
    daily_flights = finalize_daily_flights(daily_raw, stops_bucket=stops_bucket, limit=40)

    # Layer 2 (Fallback): Rendered HTML ds:1 payload (only if currency matches safely)
    if not itineraries:
        html = page.content()
        if route_currency == "INR" or not re.search(
            r"₹|\bindian\s+rupees?\b", html, flags=re.IGNORECASE
        ):
            itineraries, daily_flights = _parse_ds1_both(
                html, stops_bucket=stops_bucket, currency=route_currency, max_flights=40
            )

    return (itineraries, daily_flights)


def wait_for_flight_results(page: Page, timeout_ms: int = 22000) -> None:
    """Wait until hydrated flight cards with fares appear or Google reports no results."""
    try:
        page.wait_for_function(
            """() => {
                const bodyText = (document.body && document.body.innerText) || "";
                if (bodyText.includes("Loading results")) {
                    return false;
                }
                const cardFareRe = /(?:₹|INR|\\$|USD|£|GBP|€|EUR|AED|S\\$|SGD|A\\$|AUD|C\\$|CAD|¥|JPY)\\s*\\d|\\d[\\d,]*\\s+(?:Indian rupees|dollars?|pounds?|euros?|dirhams?|yen)/i;
                const cards = document.querySelectorAll("li.pIav2d");
                for (const card of cards) {
                    const text = (card.innerText || "") + " " + (card.getAttribute("aria-label") || "");
                    if (cardFareRe.test(text)) {
                        return true;
                    }
                }
                const itinCueRe = /(?:Nonstop|\\d+\\s+stop|Leaves\\s)/i;
                const fareCueRe = /(?:Indian rupees|INR|₹|dollars?|USD|\\$|pounds?|GBP|£|euros?|EUR|€|dirhams?|AED|SGD|yen|¥)/i;
                const labeledEls = document.querySelectorAll("[aria-label]");
                for (const el of labeledEls) {
                    const aria = el.getAttribute("aria-label") || "";
                    if (itinCueRe.test(aria) && fareCueRe.test(aria)) {
                        return true;
                    }
                }
                if (
                    bodyText.includes("No flights found") ||
                    bodyText.includes("No options matching your search")
                ) {
                    return true;
                }
                return false;
            }""",
            timeout=timeout_ms,
        )
    except Exception:
        pass
    page.wait_for_timeout(1500)


def fetch_via_playwright(
    context: BrowserContext,
    route: dict[str, Any],
) -> tuple[list[ParsedItinerary], list[dict[str, Any]], str, str, int, str, str, str, int, str]:
    """Render Google Flights in headless Chromium and extract top-3 + all daily flights."""
    origin = str(route["origin"]).strip().upper()
    destination = str(route["destination"]).strip().upper()
    stops_bucket = route.get("stops_bucket")
    route_currency = normalize_route_currency(route.get("currency"))

    tfs_url = build_canonical_tfs_url(route)
    natural_url = build_natural_query_url(route)

    page = context.new_page()
    final_url = tfs_url
    title = ""
    li_count = 0
    body_snippet = ""
    screenshot_path = ""
    via = "tfs"
    tfs_ms = 0
    tfs_title = ""
    daily_flights: list[dict[str, Any]] = []

    try:
        # Primary attempt: canonical CBwQAh... tfs= protobuf URL
        tfs_started = time.perf_counter()
        page.goto(tfs_url, wait_until="domcontentloaded", timeout=30000)
        handle_consent_if_present(page)
        wait_for_flight_results(page, timeout_ms=22000)

        itineraries, daily_flights = _extract_from_rendered_page(
            page, stops_bucket, route_currency
        )
        tfs_ms = int(round((time.perf_counter() - tfs_started) * 1000))
        try:
            tfs_title = (page.title() or "").replace("\n", " ").strip()[:120]
        except Exception:
            tfs_title = ""

        # Fallback attempt: plain-English /travel/flights?q=... URL (NO /search)
        if not itineraries:
            via = "q"
            page.goto(natural_url, wait_until="domcontentloaded", timeout=30000)
            handle_consent_if_present(page)
            wait_for_flight_results(page, timeout_ms=22000)

            itineraries, daily_flights = _extract_from_rendered_page(
                page, stops_bucket, route_currency
            )

        final_url = page.url or natural_url
        try:
            title = page.title() or ""
        except Exception:
            title = ""

        if not itineraries:
            try:
                li_count = int(page.evaluate("() => document.querySelectorAll('li').length"))
            except Exception:
                li_count = 0
            try:
                raw_body = page.evaluate(
                    "() => (document.body && document.body.innerText) ? document.body.innerText : ''"
                )
                body_snippet = re.sub(r"\s+", " ", str(raw_body or "")).strip()[:240]
            except Exception:
                body_snippet = ""
            try:
                os.makedirs("worker", exist_ok=True)
                screenshot_path = os.path.join("worker", f"debug_{origin}_{destination}.png")
                page.screenshot(path=screenshot_path, full_page=False)
            except Exception:
                screenshot_path = ""

        return (
            itineraries,
            daily_flights,
            final_url,
            title,
            li_count,
            body_snippet,
            screenshot_path,
            via,
            tfs_ms,
            tfs_title,
        )
    finally:
        try:
            page.close()
        except Exception:
            pass


def _extract_ds1_raw(html: str) -> str:
    """Extract raw JSON array string for AF_initDataCallback key 'ds:1' using bracket matching."""
    if not html:
        return ""
    key_match = re.search(
        r"AF_initDataCallback\(\{[^}]*key:\s*['\"]ds:1['\"][^}]*data:\s*",
        html,
        re.DOTALL,
    )
    if not key_match:
        return ""
    start = html.find("[", key_match.end())
    if start == -1:
        return ""

    depth = 0
    in_string = False
    escape = False
    for idx in range(start, len(html)):
        ch = html[idx]
        if in_string:
            if escape:
                escape = False
            elif ch == "\\":
                escape = True
            elif ch == '"':
                in_string = False
            continue
        if ch == '"':
            in_string = True
        elif ch == "[":
            depth += 1
        elif ch == "]":
            depth -= 1
            if depth == 0:
                return html[start : idx + 1]
    return ""


def _format_ds1_layover_summary(
    details: list[Any],
    legs: list[list[Any]],
    stops: int,
) -> str | None:
    if stops <= 0:
        return None

    # Prefer explicit layovers array in details[13] when present
    layover_parts: list[tuple[int, str]] = []
    if len(details) > 13 and isinstance(details[13], list):
        for lv in details[13]:
            if isinstance(lv, list) and lv:
                dur = parse_duration_minutes(lv[0]) if len(lv) > 0 else 0
                code = ""
                for candidate in lv[1:4]:
                    if isinstance(candidate, str) and re.fullmatch(r"[A-Za-z]{3}", candidate.strip()):
                        code = candidate.strip().upper()
                        break
                if dur > 0 or code:
                    layover_parts.append((dur, code))

    # Derive from adjacent legs when details[13] is absent
    if not layover_parts and len(legs) >= 2:
        for idx in range(len(legs) - 1):
            cur_leg = legs[idx]
            nxt_leg = legs[idx + 1]
            arr_code = (
                str(cur_leg[6]).strip().upper()
                if len(cur_leg) > 6 and isinstance(cur_leg[6], str) and re.fullmatch(r"[A-Za-z]{3}", cur_leg[6].strip())
                else ""
            )
            arr_t = parse_clock_time_hhmm(cur_leg[10]) if len(cur_leg) > 10 else ""
            dep_t = parse_clock_time_hhmm(nxt_leg[8]) if len(nxt_leg) > 8 else ""
            arr_d = _parse_date_tuple(cur_leg[21]) if len(cur_leg) > 21 else None
            dep_d = _parse_date_tuple(nxt_leg[20]) if len(nxt_leg) > 20 else None
            dur = 0
            a_min = _hhmm_to_minutes(arr_t)
            d_min = _hhmm_to_minutes(dep_t)
            if a_min is not None and d_min is not None:
                day_diff = (dep_d - arr_d).days if (arr_d and dep_d) else (1 if d_min < a_min else 0)
                dur = max(0, (day_diff * 1440) + (d_min - a_min))
            if dur > 0 or arr_code:
                layover_parts.append((dur, arr_code))

    if stops == 1 and layover_parts:
        dur, code = layover_parts[0]
        dur_str = _format_duration_short(dur)
        if dur_str and code:
            return f"{dur_str} in {code}"
        if code:
            return f"Stop in {code}"
        if dur_str:
            return f"{dur_str} layover"

    if stops >= 2 and layover_parts:
        codes = [code for _, code in layover_parts if code]
        if codes:
            return f"{stops} stops ({', '.join(codes[:3])})"

    return "1 stop" if stops == 1 else f"{stops} stops"


def _parse_ds1_both(
    html: str,
    stops_bucket: str | None = None,
    currency: str = "INR",
    max_flights: int = 40,
) -> tuple[list[ParsedItinerary], list[dict[str, Any]]]:
    """Parse Google Flights `ds:1` HTML into (top3_itineraries, all_daily_flights)."""
    route_currency = normalize_route_currency(currency)
    raw_json = _extract_ds1_raw(html)
    if not raw_json:
        return ([], [])

    try:
        payload = json.loads(raw_json)
    except json.JSONDecodeError:
        return ([], [])

    if not isinstance(payload, list):
        return ([], [])

    tagged_entries: list[tuple[bool, Any]] = []
    for path, is_best in (((2, 0), True), ((3, 0), False)):
        node: Any = payload
        for idx in path:
            if isinstance(node, list) and idx < len(node):
                node = node[idx]
            else:
                node = None
                break
        if isinstance(node, list):
            for entry in node:
                tagged_entries.append((is_best, entry))

    parsed: list[ParsedItinerary] = []
    daily_raw: list[dict[str, Any]] = []

    for is_best, entry in tagged_entries:
        try:
            if not isinstance(entry, list) or len(entry) < 2:
                continue

            # Price is typically at entry[1][0][1]
            price_local = 0
            price_block = entry[1]
            if (
                isinstance(price_block, list)
                and price_block
                and isinstance(price_block[0], list)
                and len(price_block[0]) > 1
            ):
                price_local = parse_price_inr(price_block[0][1])

            if price_local <= 0:
                continue
            price_inr = convert_local_to_inr(price_local, route_currency)

            details = entry[0] if isinstance(entry[0], list) else []
            legs_raw = details[2] if len(details) > 2 and isinstance(details[2], list) else []
            legs = [leg for leg in legs_raw if isinstance(leg, list)]

            airline_name: str = ""
            flight_parts: list[str] = []
            duration_min = 0

            if len(details) > 9 and isinstance(details[9], (int, float)):
                duration_min = max(0, int(round(details[9])))

            for leg in legs:
                # Common Google Flights leg layout: leg[22] = [carrier_code, flight_num, ..., airline_name]
                if len(leg) > 22 and isinstance(leg[22], list) and leg[22]:
                    code_part = str(leg[22][0]).strip() if len(leg[22]) > 0 and leg[22][0] else ""
                    num_part = str(leg[22][1]).strip() if len(leg[22]) > 1 and leg[22][1] else ""
                    if code_part and num_part:
                        flight_parts.append(f"{code_part}-{num_part}")
                    if not airline_name and len(leg[22]) > 3 and leg[22][3]:
                        airline_name = str(leg[22][3]).strip()
                    elif not airline_name and code_part:
                        airline_name = code_part
                if duration_min <= 0 and len(leg) > 11 and isinstance(leg[11], (int, float)):
                    duration_min += max(0, int(round(leg[11])))

            if not airline_name and len(details) > 1 and isinstance(details[1], list) and details[1]:
                airline_name = str(details[1][0]).strip()

            flight_numbers = " / ".join(dict.fromkeys(flight_parts))
            airline_code = normalize_airline_code(airline_name, flight_numbers)
            if not flight_numbers:
                flight_numbers = f"{airline_code}-FLT"
            if not airline_name:
                airline_name = _EMAIL_AIRLINE_NAMES.get(airline_code, airline_code)

            stops = max(0, len(legs) - 1) if legs else 0

            parsed.append(
                ParsedItinerary(
                    airline_code=airline_code[:8],
                    flight_numbers=flight_numbers[:48],
                    stops=stops,
                    duration_min=max(0, duration_min),
                    price_inr=price_inr,
                    price_local=price_local,
                    currency=route_currency,
                )
            )

            # Extract full daily flight timing details from first/last legs safely
            if legs:
                first_leg = legs[0]
                last_leg = legs[-1]
                dep_time = parse_clock_time_hhmm(first_leg[8]) if len(first_leg) > 8 else ""
                arr_time = parse_clock_time_hhmm(last_leg[10]) if len(last_leg) > 10 else ""
                if not dep_time and len(details) > 5:
                    dep_time = parse_clock_time_hhmm(details[5])
                if not arr_time and len(details) > 6:
                    arr_time = parse_clock_time_hhmm(details[6])
                if dep_time:
                    dep_date = _parse_date_tuple(first_leg[20]) if len(first_leg) > 20 else None
                    arr_date = _parse_date_tuple(last_leg[21]) if len(last_leg) > 21 else None
                    arrival_day_offset = _compute_arrival_day_offset(
                        dep_date, arr_date, dep_time, arr_time
                    )
                    layover_summary = _format_ds1_layover_summary(details, legs, stops)
                    daily_raw.append(
                        {
                            "airlineCode": airline_code[:8],
                            "airlineName": airline_name[:64],
                            "flightNumbers": flight_numbers[:64],
                            "departureTime": dep_time,
                            "arrivalTime": arr_time,
                            "arrivalDayOffset": arrival_day_offset,
                            "durationMin": max(0, duration_min),
                            "stops": stops,
                            "layoverSummary": layover_summary,
                            "priceInr": price_inr,
                            "priceLocal": price_local,
                            "currency": route_currency,
                            "isBest": is_best,
                        }
                    )
        except Exception:
            continue

    top3 = filter_itineraries_by_stops(_dedupe_itineraries(parsed), stops_bucket)
    daily_flights = finalize_daily_flights(
        daily_raw, stops_bucket=stops_bucket, limit=max_flights
    )
    return (top3, daily_flights)


def parse_ds1_payload(
    html: str,
    stops_bucket: str | None = None,
    currency: str = "INR",
) -> list[ParsedItinerary]:
    """Defensively parse `AF_initDataCallback` `ds:1` JSON into top-3 cheapest itineraries."""
    top3, _daily = _parse_ds1_both(html, stops_bucket=stops_bucket, currency=currency)
    return top3


def parse_ds1_all_daily_flights(
    html: str,
    stops_bucket: str | None = None,
    currency: str = "INR",
    max_flights: int = 40,
) -> list[dict[str, Any]]:
    """Defensively parse `AF_initDataCallback` `ds:1` JSON into up to 40 DailyFlightOptions."""
    _top3, daily = _parse_ds1_both(
        html, stops_bucket=stops_bucket, currency=currency, max_flights=max_flights
    )
    return daily


def format_traceback_location(exc: BaseException) -> str:
    """Return 'filename:lineno' from the deepest frame of an exception traceback."""
    tb = traceback.extract_tb(exc.__traceback__)
    if not tb:
        return "unknown:0"
    frame = tb[-1]
    return f"{os.path.basename(frame.filename)}:{frame.lineno}"


def _select_airport_option(page: Page, selector: str, iata: str) -> None:
    """Click a Google Flights airport field, type IATA code, and pick its option."""
    field = page.locator(selector).first
    field.wait_for(state="visible", timeout=10000)
    field.click(timeout=5000)
    page.wait_for_timeout(250)

    # Clear prefilled airport value (e.g., geolocation default origin)
    page.keyboard.press("Control+a")
    page.keyboard.press("Backspace")
    page.wait_for_timeout(150)

    # Google Flights may focus an overlay input rather than the original locator
    page.keyboard.type(iata, delay=45)
    page.wait_for_timeout(500)

    option_locator = page.locator('[role="listbox"] [role="option"], ul[role="listbox"] li')
    try:
        option_locator.first.wait_for(state="visible", timeout=5000)
    except Exception:
        page.keyboard.press("ArrowDown")
        page.wait_for_timeout(150)
        page.keyboard.press("Enter")
        page.wait_for_timeout(300)
        return

    code_re = re.compile(rf"\b{re.escape(iata)}\b", re.IGNORECASE)
    count = min(option_locator.count(), 12)
    for idx in range(count):
        opt = option_locator.nth(idx)
        try:
            text = (opt.inner_text() or "").strip()
            aria = (opt.get_attribute("aria-label") or "").strip()
            data_code = (opt.get_attribute("data-code") or "").strip().upper()
            if data_code == iata or code_re.search(text) or code_re.search(aria):
                opt.click(timeout=5000)
                page.wait_for_timeout(300)
                return
        except Exception:
            continue

    option_locator.first.click(timeout=5000)
    page.wait_for_timeout(300)


def _fill_date_input(page: Page, selector: str, iso_date: str) -> None:
    """Fill a Google Flights Departure/Return date field."""
    field = page.locator(selector).first
    field.wait_for(state="visible", timeout=10000)
    field.click(timeout=5000)
    page.wait_for_timeout(250)

    # Prefer the visible active date input inside the dialog if present
    active_input = page.locator(
        f'{selector}, div[role="dialog"] input[type="text"]'
    ).last
    try:
        if active_input.is_visible(timeout=1000):
            active_input.click(timeout=3000)
            active_input.fill(iso_date, timeout=5000)
        else:
            page.keyboard.press("Control+a")
            page.keyboard.type(iso_date, delay=30)
    except Exception:
        page.keyboard.press("Control+a")
        page.keyboard.type(iso_date, delay=30)

    page.keyboard.press("Enter")
    page.wait_for_timeout(300)


def _page_matches_route(title: str, body_text: str, origin: str, destination: str) -> bool:
    """Verify rendered page actually reflects the requested origin or destination."""
    haystack = f"{title}\n{body_text}".upper()
    return (
        bool(re.search(rf"\b{re.escape(origin)}\b", haystack))
        or bool(re.search(rf"\b{re.escape(destination)}\b", haystack))
    )


def _collect_price_diagnostics(page: Page, body_text: str) -> tuple[str, int]:
    """Collect compact fare regex matches and HTML length for EMPTY diagnostics."""
    html_len = 0
    try:
        html_len = len(page.content() or "")
    except Exception:
        html_len = 0

    candidates: list[str] = []
    try:
        aria_texts = page.evaluate(
            """() => Array.from(document.querySelectorAll('[aria-label]'))
                .map(el => el.getAttribute('aria-label') || '')
                .filter(Boolean)"""
        )
        if isinstance(aria_texts, list):
            candidates.extend(str(a) for a in aria_texts)
    except Exception:
        pass

    if body_text:
        candidates.append(body_text)

    pattern = re.compile(
        r"(?:.{0,20}(?:₹\s*[\d,]+|\bINR\s*[\d,]+|\d[\d,]*\s*indian\s+rupees?).{0,25}"
        r"|\b\d[\d,]*\b.{0,25}\b(?:flight|stop|hr)\b"
        r"|\b(?:flight|stop|hr)\b.{0,25}\b\d[\d,]*\b)",
        flags=re.IGNORECASE,
    )
    hits: list[str] = []
    seen: set[str] = set()
    for text in candidates:
        for match in pattern.finditer(text):
            snippet = re.sub(r"\s+", " ", match.group(0)).strip()[:64]
            if snippet and snippet not in seen:
                seen.add(snippet)
                hits.append(snippet)
                if len(hits) >= 3:
                    return ("; ".join(hits), html_len)

    return ("; ".join(hits) if hits else "none", html_len)


def _dedupe_itineraries(itineraries: list[ParsedItinerary]) -> list[ParsedItinerary]:
    """Deduplicate itineraries by carrier, stops, duration, and price."""
    deduped: list[ParsedItinerary] = []
    seen: set[tuple[str, int, int, int]] = set()
    for item in itineraries:
        key = (item.airline_code, item.stops, item.duration_min, item.price_inr)
        if key in seen:
            continue
        seen.add(key)
        deduped.append(item)
    return deduped


def _extract_ds1_length(html: str) -> int:
    """Return byte/char length of the AF_initDataCallback ds:1 payload if present."""
    return len(_extract_ds1_raw(html))


def fetch_via_curl_cffi(
    route: dict[str, Any],
) -> tuple[list[ParsedItinerary], list[dict[str, Any]], str, int, str, str, str]:
    """Fetch clean Google Flights tfs= HTML via curl_cffi into top-3 + all daily flights."""
    route_currency = normalize_route_currency(route.get("currency"))
    gl_code = resolve_gl_code(route.get("pos_country"))
    tfs_url = build_canonical_tfs_url(route)
    stops_bucket = route.get("stops_bucket")
    try:
        from curl_cffi import requests as cffi_requests
    except Exception as exc:
        return ([], [], f"import_error:{type(exc).__name__}", 0, "unavailable", tfs_url, "")

    accept_lang = {
        "in": "en-IN,en;q=0.9",
        "us": "en-US,en;q=0.9",
        "uk": "en-GB,en;q=0.9",
        "sg": "en-SG,en;q=0.9",
        "ae": "en-AE,en;q=0.9",
        "au": "en-AU,en;q=0.9",
        "ca": "en-CA,en;q=0.9",
    }.get(gl_code, "en-US,en;q=0.9")

    headers = {
        "Accept-Language": accept_lang,
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Referer": "https://www.google.com/",
    }
    socs_value = "CAESHAgBEhJnd3NfMjAyMzA4MTAtMF9SQzIaAmVuIAEaBgiAo_CmBg"
    last_status = "none"
    last_ds1_len = 0
    last_ds1_head = "none"
    last_url = tfs_url
    last_title = ""

    for attempt in range(1, 2):
        session = None
        try:
            session = cffi_requests.Session(impersonate="chrome")
            session.cookies.set("SOCS", socs_value, domain=".google.com", path="/")
            resp = session.get(
                tfs_url,
                headers=headers,
                timeout=25,
                allow_redirects=True,
            )
            last_status = str(resp.status_code)
            last_url = str(getattr(resp, "url", tfs_url) or tfs_url)
            html = resp.text or ""
            title_match = re.search(r"<title[^>]*>(.*?)</title>", html, re.IGNORECASE | re.DOTALL)
            last_title = re.sub(r"\s+", " ", title_match.group(1)).strip()[:120] if title_match else ""

            ds1_raw = _extract_ds1_raw(html)
            last_ds1_len = len(ds1_raw)
            last_ds1_head = (
                re.sub(r"\s+", " ", ds1_raw).strip()[:160] if ds1_raw else "missing"
            )

            blocked = (
                "Verifying..." in html
                or "Before you continue" in html
            )
            if resp.status_code != 200 or blocked or last_ds1_len < 1000:
                if blocked:
                    last_status = f"{resp.status_code}:blocked"
                continue

            # Guard: for non-INR routes, fall through cleanly if SSR HTML shows INR fares
            if route_currency != "INR" and re.search(
                r"₹|\bindian\s+rupees?\b", html, flags=re.IGNORECASE
            ):
                last_status = f"{resp.status_code}:currency_mismatch"
                continue

            itineraries, daily_flights = _parse_ds1_both(
                html, stops_bucket=stops_bucket, currency=route_currency, max_flights=40
            )
            if itineraries:
                return (
                    itineraries,
                    daily_flights,
                    last_status,
                    last_ds1_len,
                    last_ds1_head,
                    last_url,
                    last_title,
                )
        except Exception as exc:
            last_status = f"err:{type(exc).__name__}"
            last_ds1_head = re.sub(r"\s+", " ", str(exc)).strip()[:120] or "error"
        finally:
            if session is not None:
                try:
                    session.close()
                except Exception:
                    pass

    return ([], [], last_status, last_ds1_len, last_ds1_head, last_url, last_title)


def _format_duration_short(minutes: int) -> str:
    safe = max(0, int(minutes))
    if safe <= 0:
        return ""
    h, m = divmod(safe, 60)
    if h == 0:
        return f"{m}m"
    if m == 0:
        return f"{h}h"
    return f"{h}h {m}m"


VALID_TIME_WINDOWS = ("ANY", "MORNING", "AFTERNOON", "EVENING", "NIGHT")

TIME_WINDOW_LABELS: dict[str, str] = {
    "ANY": "Any time",
    "MORNING": "Morning (5:00 AM - 12:00 PM)",
    "AFTERNOON": "Afternoon (12:00 PM - 5:00 PM)",
    "EVENING": "Evening (5:00 PM - 9:00 PM)",
    "NIGHT": "Night (9:00 PM - 5:00 AM)",
}


def normalize_time_window(raw: Any) -> str:
    val = str(raw or "").strip().upper()
    return val if val in VALID_TIME_WINDOWS else "ANY"


def classify_time_slot(departure_time: str) -> str:
    """Classify local wall-clock departure hour (never converts to UTC/IST)."""
    m = re.match(r"^(\d{1,2}):(\d{2})", str(departure_time or "").strip())
    if not m:
        return "MORNING"
    hour = int(m.group(1))
    if 5 <= hour < 12:
        return "MORNING"
    if 12 <= hour < 17:
        return "AFTERNOON"
    if 17 <= hour < 21:
        return "EVENING"
    return "NIGHT"


def _parse_local_datetime_parts(raw: Any) -> tuple[date | None, str]:
    """Parse SerpApi local airport string 'YYYY-MM-DD HH:MM' without timezone conversion."""
    text = str(raw or "").strip()
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})", text)
    if m:
        try:
            d = date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        except ValueError:
            d = None
        return (d, f"{int(m.group(4)):02d}:{int(m.group(5)):02d}")
    m_time = re.search(r"(\d{1,2}):(\d{2})", text)
    if m_time:
        return (None, f"{int(m_time.group(1)):02d}:{int(m_time.group(2)):02d}")
    return (None, "")


def _format_layover_summary(item: dict[str, Any], stops: int) -> str | None:
    if stops <= 0:
        return None
    layovers_raw = item.get("layovers")
    layovers = (
        [lv for lv in layovers_raw if isinstance(lv, dict)]
        if isinstance(layovers_raw, list)
        else []
    )
    if stops == 1 and layovers:
        lv = layovers[0]
        dur = parse_duration_minutes(lv.get("duration"))
        airport_id = str(lv.get("id") or "").strip().upper()
        dur_str = _format_duration_short(dur)
        if dur_str and airport_id:
            return f"{dur_str} in {airport_id}"
        if airport_id:
            return f"Stop in {airport_id}"
        if dur_str:
            return f"{dur_str} layover"
    if stops >= 2 and layovers:
        ids = [
            str(lv.get("id") or "").strip().upper()
            for lv in layovers
            if str(lv.get("id") or "").strip()
        ]
        if ids:
            return f"{stops} stops ({', '.join(ids[:3])})"
    return "1 stop" if stops == 1 else f"{stops} stops"


def parse_all_daily_flights(
    data: dict[str, Any],
    stops_bucket: str | None = None,
    max_flights: int = 40,
    currency: str = "INR",
) -> list[dict[str, Any]]:
    """Extract ALL deduplicated flights from SerpApi best_flights + other_flights."""
    if not isinstance(data, dict):
        return []

    route_currency = normalize_route_currency(currency)
    bucket = (stops_bucket or "ANY").strip().upper()
    tagged_candidates: list[tuple[bool, dict[str, Any]]] = []
    for key, is_best in (("best_flights", True), ("other_flights", False)):
        group = data.get(key)
        if isinstance(group, list):
            for item in group:
                if isinstance(item, dict):
                    tagged_candidates.append((is_best, item))

    raw_flights: list[dict[str, Any]] = []
    for is_best, item in tagged_candidates:
        price_local = parse_price_inr(item.get("price"))
        if price_local <= 0:
            continue
        price_inr = convert_local_to_inr(price_local, route_currency)
        legs_raw = item.get("flights")
        legs = [l for l in legs_raw if isinstance(l, dict)] if isinstance(legs_raw, list) else []
        if not legs:
            continue

        stops = max(0, len(legs) - 1)
        if bucket in ("NON_STOP", "NONSTOP") and stops != 0:
            continue
        if bucket == "ONE_STOP" and stops > 1:
            continue

        total_dur_raw = item.get("total_duration")
        if total_dur_raw is not None:
            duration_min = parse_duration_minutes(total_dur_raw)
        else:
            duration_min = sum(parse_duration_minutes(l.get("duration")) for l in legs)
        duration_min = max(0, duration_min)

        first_leg = legs[0]
        last_leg = legs[-1]
        leg_fns: list[str] = []
        for leg in legs:
            fn = re.sub(r"\s+", " ", str(leg.get("flight_number") or "").strip())
            if fn:
                leg_fns.append(fn)

        first_fn = leg_fns[0] if leg_fns else ""
        first_token = first_fn.split()[0].upper() if first_fn else ""
        if len(first_token) == 2 and first_token.isalnum():
            airline_code = first_token
        else:
            norm = normalize_airline_code(first_leg.get("airline"), first_fn)
            airline_code = norm if norm and norm != "UNK" else "XX"

        airline_name = (
            re.sub(r"\s+", " ", str(first_leg.get("airline") or "").strip())
            or airline_code
        )
        flight_numbers = (" / ".join(dict.fromkeys(leg_fns)) or f"{airline_code}-FLT")[:64]

        dep_airport = first_leg.get("departure_airport") or {}
        arr_airport = last_leg.get("arrival_airport") or {}
        dep_date, dep_time = _parse_local_datetime_parts(dep_airport.get("time"))
        arr_date, arr_time = _parse_local_datetime_parts(arr_airport.get("time"))

        arrival_day_offset = _compute_arrival_day_offset(
            dep_date, arr_date, dep_time, arr_time
        )
        layover_summary = _format_layover_summary(item, stops)
        flight_key = f"{flight_numbers}|{dep_time}|{stops}"

        raw_flights.append(
            {
                "airlineCode": airline_code[:8],
                "airlineName": airline_name[:64],
                "flightNumbers": flight_numbers,
                "departureTime": dep_time,
                "arrivalTime": arr_time,
                "arrivalDayOffset": arrival_day_offset,
                "durationMin": duration_min,
                "stops": stops,
                "layoverSummary": layover_summary,
                "priceLocal": price_local,
                "currency": route_currency,
                "priceInr": price_inr,
                "isBest": bool(is_best),
                "flightKey": flight_key,
            }
        )

    return finalize_daily_flights(raw_flights, stops_bucket=bucket, limit=max_flights)


def build_serpapi_params(route: dict[str, Any], api_key: str) -> dict[str, str]:
    """Build SerpApi Google Flights params using the route's real pos_country and currency."""
    origin = str(route["origin"]).strip().upper()
    destination = str(route["destination"]).strip().upper()
    depart_val = route["depart_date"]
    depart_str = (
        depart_val.isoformat()
        if isinstance(depart_val, date)
        else str(depart_val)[:10]
    )
    return_val = route.get("return_date")
    return_str = (
        return_val.isoformat()
        if isinstance(return_val, date)
        else (str(return_val)[:10] if return_val else None)
    )
    cabin_upper = str(route.get("cabin") or "ECONOMY").strip().upper()
    travel_class = {
        "ECONOMY": "1",
        "PREMIUM_ECONOMY": "2",
        "BUSINESS": "3",
        "FIRST": "4",
    }.get(cabin_upper, "1")
    pos_country = str(route.get("pos_country") or "IN").strip().upper()
    currency = normalize_route_currency(route.get("currency"))
    gl_code = resolve_gl_code(pos_country)

    params: dict[str, str] = {
        "engine": "google_flights",
        "departure_id": origin,
        "arrival_id": destination,
        "outbound_date": depart_str,
        "type": "1" if return_str else "2",
        "currency": currency,
        "gl": gl_code,
        "hl": "en",
        "adults": "1",
        "sort_by": "2",
        "travel_class": travel_class,
        "api_key": api_key,
    }
    if return_str:
        params["return_date"] = return_str
    return params


def fetch_via_serpapi_full(
    route: dict[str, Any],
) -> tuple[
    list[ParsedItinerary],
    list[dict[str, Any]],
    dict[str, int | None],
    str | None,
    str | None,
    str | None,
]:
    """Layer 3 fallback using SerpApi Google Flights via Python stdlib only.
    Returns (top3_itineraries, all_daily_flights, price_insights, source_layer, via, error).
    """
    empty_insights: dict[str, int | None] = {
        "low_local": None,
        "high_local": None,
        "typical_local": None,
    }
    api_key = os.environ.get("SERPAPI_API_KEY", "").strip()
    if not api_key:
        return ([], [], empty_insights, None, None, "no_api_key")

    params = build_serpapi_params(route, api_key)
    currency = params["currency"]
    req_url = f"https://serpapi.com/search.json?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(req_url, headers={"Accept": "application/json"})

    def _scrub_secret(msg: str) -> str:
        if api_key and api_key in msg:
            return msg.replace(api_key, "[REDACTED]")
        return msg

    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            raw_body = resp.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as exc:
        return ([], [], empty_insights, None, None, _scrub_secret(f"http_error:{exc.code}"))
    except urllib.error.URLError as exc:
        reason = type(exc.reason).__name__ if exc.reason else "URLError"
        return ([], [], empty_insights, None, None, _scrub_secret(f"url_error:{reason}"))
    except Exception as exc:
        return ([], [], empty_insights, None, None, _scrub_secret(f"req_error:{type(exc).__name__}"))

    try:
        data = json.loads(raw_body)
    except json.JSONDecodeError:
        return ([], [], empty_insights, None, None, "json_decode_error")

    if not isinstance(data, dict):
        return ([], [], empty_insights, None, None, "invalid_payload")

    if "error" in data and data["error"]:
        err_msg = _scrub_secret(re.sub(r"\s+", " ", str(data["error"])).strip())
        return ([], [], empty_insights, None, None, f"api_error:{err_msg[:120]}")

    stops_bucket = route.get("stops_bucket")
    all_flights = parse_all_daily_flights(
        data, stops_bucket, max_flights=40, currency=currency
    )
    insights = parse_price_insights(data)

    parsed: list[ParsedItinerary] = [
        ParsedItinerary(
            airline_code=str(f["airlineCode"])[:8],
            flight_numbers=str(f["flightNumbers"])[:48],
            stops=int(f["stops"]),
            duration_min=int(f["durationMin"]),
            price_inr=int(f["priceInr"]),
            price_local=int(f.get("priceLocal", f["priceInr"])),
            currency=currency,
        )
        for f in all_flights
    ]

    itineraries = filter_itineraries_by_stops(_dedupe_itineraries(parsed), stops_bucket)
    if not itineraries:
        return ([], [], insights, None, None, "no_matching_flights")
    return (itineraries, all_flights, insights, "serpapi_gf", "serpapi", None)


def fetch_via_serpapi_with_flights(
    route: dict[str, Any],
) -> tuple[list[ParsedItinerary], list[dict[str, Any]], str | None, str | None, str | None]:
    """Backwards-compatible wrapper returning (top3_itineraries, all_daily_flights, source, via, error)."""
    itineraries, all_flights, _insights, source_layer, via, err = fetch_via_serpapi_full(route)
    return (itineraries, all_flights, source_layer, via, err)


def fetch_via_serpapi(
    route: dict[str, Any],
) -> tuple[list[ParsedItinerary], str | None, str | None, str | None]:
    """Backwards-compatible wrapper returning (top3_itineraries, source, via, error)."""
    itineraries, _all_flights, source_layer, via, err = fetch_via_serpapi_with_flights(route)
    return (itineraries, source_layer, via, err)


def fetch_via_playwright_ui(
    browser: Browser,
    route: dict[str, Any],
) -> tuple[list[ParsedItinerary], list[dict[str, Any]], str, str, int, str, str, str, str, str, int, str, int]:
    """Navigate directly to verified tfs+tfu Google Flights URL with SSR-first parsing."""
    origin = str(route["origin"]).strip().upper()
    destination = str(route["destination"]).strip().upper()
    stops_bucket = route.get("stops_bucket")
    route_currency = normalize_route_currency(route.get("currency"))
    gl_code = resolve_gl_code(route.get("pos_country"))
    locale_map = {
        "in": ("en-IN", "Asia/Kolkata", "en-IN,en;q=0.9"),
        "us": ("en-US", "America/New_York", "en-US,en;q=0.9"),
        "uk": ("en-GB", "Europe/London", "en-GB,en;q=0.9"),
        "de": ("en-GB", "Europe/Berlin", "en-GB,en;q=0.9"),
        "ae": ("en-AE", "Asia/Dubai", "en-AE,en;q=0.9"),
        "sg": ("en-SG", "Asia/Singapore", "en-SG,en;q=0.9"),
        "au": ("en-AU", "Australia/Sydney", "en-AU,en;q=0.9"),
        "ca": ("en-CA", "America/Toronto", "en-CA,en;q=0.9"),
    }
    ctx_locale, ctx_tz, ctx_accept_lang = locale_map.get(
        gl_code, ("en-US", "UTC", "en-US,en;q=0.9")
    )

    tfs_url = build_canonical_tfs_url(route)
    context: BrowserContext | None = None
    page: Page | None = None
    final_url = tfs_url
    title = ""
    li_count = 0
    body_snippet = ""
    screenshot_path = ""
    via = "tfs_dom"
    ui_step = "init"
    price_hits = "none"
    html_len = 0
    ds1_len = 0
    rpc_entries: list[str] = []

    def _on_response(response: Any) -> None:
        if len(rpc_entries) >= 6:
            return
        try:
            resp_url = str(response.url or "")
            if "GetShoppingResults" in resp_url or "batchexecute" in resp_url:
                tag = "GetShoppingResults" if "GetShoppingResults" in resp_url else "batchexecute"
                status = response.status
                headers = response.headers or {}
                cl = headers.get("content-length") or headers.get("Content-Length") or "?"
                rpc_entries.append(f"{tag}:{status}:{cl}")
        except Exception:
            pass

    def _read_page_state() -> tuple[str, str, str]:
        cur_url = page.url or tfs_url if page is not None else tfs_url
        cur_title = ""
        cur_body = ""
        try:
            cur_title = page.title() or "" if page is not None else ""
        except Exception:
            cur_title = ""
        try:
            raw_body = (
                page.evaluate(
                    "() => (document.body && document.body.innerText) ? document.body.innerText : ''"
                )
                if page is not None
                else ""
            )
            cur_body = str(raw_body or "")
        except Exception:
            cur_body = ""
        return cur_url, cur_title, cur_body

    try:
        context = browser.new_context(
            locale=ctx_locale,
            timezone_id=ctx_tz,
            viewport={"width": 1366, "height": 900},
            user_agent=CHROME_USER_AGENT,
            extra_http_headers={"Accept-Language": ctx_accept_lang},
        )
        context.add_init_script(
            "Object.defineProperty(navigator, 'webdriver', {get: () => undefined})"
        )
        context.add_cookies(
            [
                {
                    "name": "SOCS",
                    "value": "CAESHAgBEhJnd3NfMjAyMzA4MTAtMF9SQzIaAmVuIAEaBgiAo_CmBg",
                    "domain": ".google.com",
                    "path": "/",
                },
            ]
        )
        page = context.new_page()
        page.on("response", _on_response)

        ui_step = "goto_tfs"
        page.goto(tfs_url, wait_until="domcontentloaded", timeout=30000)
        handle_consent_if_present(page)

        # SSR-FIRST CHECK: inspect initial HTML ds:1 payload immediately
        ui_step = "ssr_check"
        ssr_html = ""
        try:
            ssr_html = page.content() or ""
        except Exception:
            ssr_html = ""
        html_len = len(ssr_html)
        ds1_len = _extract_ds1_length(ssr_html)
        try:
            title = page.title() or ""
        except Exception:
            title = ""

        itineraries: list[ParsedItinerary] = []
        daily_flights: list[dict[str, Any]] = []
        ssr_currency_ok = route_currency == "INR" or not re.search(
            r"₹|\bindian\s+rupees?\b", ssr_html, flags=re.IGNORECASE
        )
        if (
            ssr_html
            and ssr_currency_ok
            and _page_matches_route(title, ssr_html, origin, destination)
        ):
            itineraries, daily_flights = _parse_ds1_both(
                ssr_html, stops_bucket=stops_bucket, currency=route_currency, max_flights=40
            )
            if itineraries:
                final_url = page.url or tfs_url
                via = "tfs_ssr"
                ui_step = "ok_ssr"
                rpc_log = ",".join(rpc_entries) if rpc_entries else "none"
                return (
                    itineraries,
                    daily_flights,
                    final_url,
                    title,
                    li_count,
                    body_snippet,
                    screenshot_path,
                    via,
                    ui_step,
                    price_hits,
                    html_len,
                    rpc_log,
                    ds1_len,
                )

        # DOM FALLBACK: wait for client-rendered flight results
        ui_step = "wait_results"
        wait_for_flight_results(page, timeout_ms=15000)
        page.wait_for_timeout(1200)

        ui_step = "parse_dom"
        final_url, title, body_text = _read_page_state()
        route_matched = _page_matches_route(title, body_text, origin, destination)
        if route_matched:
            itineraries, daily_flights = _extract_from_rendered_page(
                page, stops_bucket, currency=route_currency
            )

        # Skip reload retry when SerpApi Layer 3 fallback is configured
        has_serpapi = bool(os.environ.get("SERPAPI_API_KEY", "").strip())
        if not itineraries and not has_serpapi:
            ui_step = "reload_retry"
            page.reload(wait_until="domcontentloaded", timeout=25000)
            handle_consent_if_present(page)
            wait_for_flight_results(page, timeout_ms=12000)

            final_url, title, body_text = _read_page_state()
            route_matched = _page_matches_route(title, body_text, origin, destination)
            if route_matched:
                itineraries, daily_flights = _extract_from_rendered_page(
                    page, stops_bucket, currency=route_currency
                )

        if not itineraries and not route_matched:
            compact_body = re.sub(r"\s+", " ", body_text).strip()[:200]
            body_snippet = f"[route_mismatch] {compact_body}"

        if not itineraries:
            try:
                li_count = int(page.evaluate("() => document.querySelectorAll('li').length"))
            except Exception:
                li_count = 0
            try:
                latest_html = page.content() or ""
                ds1_len = _extract_ds1_length(latest_html)
            except Exception:
                latest_html = ""
            price_hits, html_len = _collect_price_diagnostics(page, body_text)
            if not html_len and latest_html:
                html_len = len(latest_html)
            if not body_snippet:
                body_snippet = re.sub(r"\s+", " ", body_text).strip()[:240]
            try:
                os.makedirs("worker", exist_ok=True)
                screenshot_path = os.path.join("worker", f"debug_{origin}_{destination}.png")
                page.screenshot(path=screenshot_path, full_page=False)
            except Exception:
                screenshot_path = ""
        else:
            via = "tfs_dom"
            ui_step = "ok_dom"

        rpc_log = ",".join(rpc_entries) if rpc_entries else "none"
        return (
            itineraries,
            daily_flights,
            final_url,
            title,
            li_count,
            body_snippet,
            screenshot_path,
            via,
            ui_step,
            price_hits,
            html_len,
            rpc_log,
            ds1_len,
        )
    except Exception as exc:
        final_url = (page.url if page is not None else tfs_url) or tfs_url
        try:
            title = (page.title() if page is not None else "") or ""
        except Exception:
            title = ""
        try:
            if page is not None:
                os.makedirs("worker", exist_ok=True)
                screenshot_path = os.path.join("worker", f"debug_{origin}_{destination}.png")
                page.screenshot(path=screenshot_path, full_page=False)
        except Exception:
            screenshot_path = ""
        body_snippet = f"[ui_error:{ui_step}] {type(exc).__name__}: {str(exc)[:180]}"
        rpc_log = ",".join(rpc_entries) if rpc_entries else "none"
        return (
            [],
            [],
            final_url,
            title,
            li_count,
            body_snippet,
            screenshot_path,
            via,
            ui_step,
            price_hits,
            html_len,
            rpc_log,
            ds1_len,
        )
    finally:
        if page is not None:
            try:
                page.close()
            except Exception:
                pass
        if context is not None:
            try:
                context.close()
            except Exception:
                pass


def poll_single_route(
    conn: psycopg.Connection[dict[str, Any]],
    get_browser: Any,
    route: dict[str, Any],
) -> None:
    """Fetch fares via curl_cffi SSR ds:1 (lazy Playwright fallback) and persist SCD-2."""
    route_id = str(route["route_id"])
    origin = str(route["origin"]).strip().upper()
    destination = str(route["destination"]).strip().upper()
    depart_val = route["depart_date"]
    depart_dt = (
        depart_val
        if isinstance(depart_val, date)
        else date.fromisoformat(str(depart_val)[:10])
    )
    depart_str = depart_dt.isoformat()
    today_utc = datetime.now(timezone.utc).date()
    days_to_depart = max(0, (depart_dt - today_utc).days)

    started = time.perf_counter()
    now_utc = datetime.now(timezone.utc)
    final_url = ""
    page_title = ""
    li_count = 0
    body_snippet = ""
    screenshot_path = ""
    source_layer = SOURCE_LAYER
    via = "cffi_ds1"
    ui_step = "init"
    price_hits = "none"
    html_len = 0
    rpc_log = "none"
    ds1_len = 0
    cffi_status = "none"
    cffi_ds1_len = 0
    cffi_ds1_head = "none"
    serpapi_err: str | None = None
    all_daily_flights: list[dict[str, Any]] = []
    price_insights: dict[str, int | None] = {
        "low_local": None,
        "high_local": None,
        "typical_local": None,
    }

    try:
        (
            itineraries,
            cffi_all_flights,
            cffi_status,
            cffi_ds1_len,
            cffi_ds1_head,
            final_url,
            page_title,
        ) = fetch_via_curl_cffi(route)
        if itineraries:
            all_daily_flights = cffi_all_flights
            source_layer = "google_flights_ssr"
            via = "cffi_ds1"
            ui_step = "ok_cffi"
        else:
            browser = get_browser()
            (
                itineraries,
                pw_all_flights,
                final_url,
                page_title,
                li_count,
                body_snippet,
                screenshot_path,
                via,
                ui_step,
                price_hits,
                html_len,
                rpc_log,
                ds1_len,
            ) = fetch_via_playwright_ui(browser, route)
            if itineraries:
                all_daily_flights = pw_all_flights
        if not itineraries:
            sp_itins, sp_all_flights, sp_insights, sp_source, sp_via, serpapi_err = (
                fetch_via_serpapi_full(route)
            )
            if sp_itins:
                itineraries = sp_itins
                all_daily_flights = sp_all_flights
                price_insights = sp_insights
                source_layer = sp_source or "serpapi_gf"
                via = sp_via or "serpapi"
                ui_step = "ok_serpapi"
        latency_ms = int(round((time.perf_counter() - started) * 1000))
    except Exception as exc:
        latency_ms = int(round((time.perf_counter() - started) * 1000))
        fails = int(route.get("consecutive_fails") or 0) + 1
        next_poll = now_utc + timedelta(hours=backoff_interval_hours(fails))
        run_id = f"poll-gha-{uuid.uuid4().hex[:16]}"
        location = format_traceback_location(exc)

        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE tracked_routes
                    SET last_checked_at = %s,
                        consecutive_fails = %s,
                        next_poll_at = %s
                    WHERE route_id = %s
                    """,
                    (now_utc, fails, next_poll, route_id),
                )
                cur.execute(
                    """
                    INSERT INTO poll_runs (
                        run_id,
                        route_id,
                        polled_at,
                        status,
                        latency_ms,
                        worker_region
                    ) VALUES (%s, %s, %s, %s, %s, %s)
                    """,
                    (run_id, route_id, now_utc, "error"[:20], latency_ms, WORKER_REGION[:24]),
                )

        print(
            f"[ERROR] {origin}->{destination} ({depart_str}) | "
            f"latency={latency_ms}ms | fails={fails} | ui_step={ui_step} | "
            f"{type(exc).__name__} at {location}: {exc}"
        )
        return

    if not itineraries:
        fails = int(route.get("consecutive_fails") or 0) + 1
        next_poll = now_utc + timedelta(hours=backoff_interval_hours(fails))
        run_id = f"poll-gha-{uuid.uuid4().hex[:16]}"

        with conn.transaction():
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE tracked_routes
                    SET last_checked_at = %s,
                        consecutive_fails = %s,
                        next_poll_at = %s
                    WHERE route_id = %s
                    """,
                    (now_utc, fails, next_poll, route_id),
                )
                cur.execute(
                    """
                    INSERT INTO poll_runs (
                        run_id,
                        route_id,
                        polled_at,
                        status,
                        latency_ms,
                        worker_region
                    ) VALUES (%s, %s, %s, %s, %s, %s)
                    """,
                    (run_id, route_id, now_utc, "empty"[:20], latency_ms, WORKER_REGION[:24]),
                )

        display_url = (final_url or "")[:260]
        clean_title = (page_title or "").replace("\n", " ").strip()[:120]
        print(
            f"[EMPTY] {origin}->{destination} ({depart_str}) | "
            f"latency={latency_ms}ms | fails={fails} | via={via} | ui_step={ui_step} | "
            f"cffi_status={cffi_status} | cffi_ds1_len={cffi_ds1_len} | "
            f"cffi_ds1_head={cffi_ds1_head!r} | serpapi_err={serpapi_err or 'none'} | "
            f"li={li_count} | html_len={html_len} | ds1_len={ds1_len} | rpc={rpc_log} | "
            f"price_hits={price_hits!r} | "
            f"screenshot={screenshot_path or 'none'} | "
            f"final_url={display_url} | title={clean_title!r} | "
            f"body={body_snippet!r}"
        )
        return

    inserted_count = 0
    unchanged_count = 0
    next_hours = 8 if days_to_depart <= 14 else 12
    next_poll = now_utc + timedelta(hours=next_hours)
    run_id = f"poll-gha-{uuid.uuid4().hex[:16]}"

    prior_active_price: int | None = None
    prior_min_price: int | None = None
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT MIN(COALESCE(price_local, price_inr)) AS min_price
            FROM price_intervals
            WHERE route_id = %s
            """,
            (route_id,),
        )
        row_min = cur.fetchone()
        if row_min and row_min.get("min_price") is not None:
            prior_min_price = int(row_min["min_price"])
        cur.execute(
            """
            SELECT COALESCE(price_local, price_inr) AS local_price
            FROM price_intervals
            WHERE route_id = %s
              AND valid_to IS NULL
            ORDER BY COALESCE(price_local, price_inr) ASC, valid_from DESC
            LIMIT 1
            """,
            (route_id,),
        )
        row_act = cur.fetchone()
        if row_act and row_act.get("local_price") is not None:
            prior_active_price = int(row_act["local_price"])

    with conn.transaction():
        with conn.cursor() as cur:
            for rank, item in enumerate(itineraries, start=1):
                cur.execute(
                    """
                    SELECT interval_id, price_inr, airline_code, stops
                    FROM price_intervals
                    WHERE route_id = %s
                      AND itinerary_rank = %s
                      AND valid_to IS NULL
                    ORDER BY valid_from DESC
                    LIMIT 1
                    """,
                    (route_id, rank),
                )
                current = cur.fetchone()

                changed = (
                    current is None
                    or int(current["price_inr"]) != item.price_inr
                    or str(current["airline_code"]).strip().upper() != item.airline_code
                    or int(current["stops"]) != item.stops
                )

                if not changed:
                    unchanged_count += 1
                    continue

                if current is not None:
                    cur.execute(
                        """
                        UPDATE price_intervals
                        SET valid_to = %s
                        WHERE interval_id = %s
                        """,
                        (now_utc, current["interval_id"]),
                    )

                interval_id = f"iv-{uuid.uuid4().hex[:20]}"
                item_currency = normalize_route_currency(item.currency or route.get("currency"))
                item_local = item.effective_local_price()
                cur.execute(
                    """
                    INSERT INTO price_intervals (
                        interval_id,
                        route_id,
                        itinerary_rank,
                        airline_code,
                        flight_numbers,
                        stops,
                        duration_min,
                        price_inr,
                        price_local,
                        currency,
                        source_layer,
                        is_verified,
                        valid_from,
                        valid_to,
                        days_to_depart
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """,
                    (
                        interval_id,
                        route_id,
                        rank,
                        item.airline_code[:8],
                        item.flight_numbers[:48],
                        item.stops,
                        item.duration_min,
                        item.price_inr,
                        item_local,
                        item_currency,
                        source_layer[:32],
                        True,
                        now_utc,
                        None,
                        days_to_depart,
                    ),
                )
                inserted_count += 1

            route_insights = price_insights or {}
            low_loc = route_insights.get("low_local")
            high_loc = route_insights.get("high_local")
            typ_loc = route_insights.get("typical_local")
            if all_daily_flights:
                cur.execute(
                    """
                    UPDATE tracked_routes
                    SET last_checked_at = %s,
                        consecutive_fails = 0,
                        next_poll_at = %s,
                        latest_flights = %s::jsonb,
                        latest_flights_updated_at = %s,
                        slot5_low_local = COALESCE(%s, slot5_low_local),
                        slot5_high_local = COALESCE(%s, slot5_high_local),
                        slot5_typical_local = COALESCE(%s, slot5_typical_local)
                    WHERE route_id = %s
                    """,
                    (
                        now_utc,
                        next_poll,
                        json.dumps(all_daily_flights),
                        now_utc,
                        low_loc,
                        high_loc,
                        typ_loc,
                        route_id,
                    ),
                )
            else:
                cur.execute(
                    """
                    UPDATE tracked_routes
                    SET last_checked_at = %s,
                        consecutive_fails = 0,
                        next_poll_at = %s,
                        slot5_low_local = COALESCE(%s, slot5_low_local),
                        slot5_high_local = COALESCE(%s, slot5_high_local),
                        slot5_typical_local = COALESCE(%s, slot5_typical_local)
                    WHERE route_id = %s
                    """,
                    (now_utc, next_poll, low_loc, high_loc, typ_loc, route_id),
                )

            cur.execute(
                """
                INSERT INTO poll_runs (
                    run_id,
                    route_id,
                    polled_at,
                    status,
                    latency_ms,
                    worker_region
                ) VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (run_id, route_id, now_utc, "ok"[:20], latency_ms, WORKER_REGION[:24]),
            )

    cheapest = itineraries[0]
    route_curr = normalize_route_currency(route.get("currency") or cheapest.currency)
    print(
        f"[OK] {origin}->{destination} ({depart_str}) | "
        f"cheapest={route_curr} {cheapest.effective_local_price():,} ({cheapest.airline_code}) | "
        f"inserted={inserted_count} unchanged={unchanged_count} | "
        f"all_flights={len(all_daily_flights)} | "
        f"via={via} | source={source_layer} | "
        f"latency={latency_ms}ms | next=+{next_hours}h"
    )
    maybe_dispatch_route_alert(
        conn,
        route,
        origin,
        destination,
        depart_str,
        cheapest,
        prior_active_price,
        prior_min_price,
        source_layer,
        all_flights=all_daily_flights,
    )


MAX_EMAILS_PER_RUN = 50
_EMAILS_SENT_THIS_RUN = 0


def ensure_alert_schema(conn: psycopg.Connection[dict[str, Any]]) -> None:
    """Idempotently ensure alert columns, logs, and subscriptions exist in Neon."""
    with conn.transaction():
        with conn.cursor() as cur:
            cur.execute(
                """
                ALTER TABLE tracked_routes
                ADD COLUMN IF NOT EXISTS target_price_inr INTEGER
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS price_alert_logs (
                    id TEXT PRIMARY KEY,
                    route_id TEXT REFERENCES tracked_routes(route_id) ON DELETE CASCADE,
                    trigger_type TEXT NOT NULL,
                    price_inr INTEGER,
                    previous_price_inr INTEGER,
                    target_price_inr INTEGER,
                    channel TEXT NOT NULL DEFAULT 'brevo_email',
                    recipient_email TEXT,
                    status TEXT NOT NULL,
                    provider_message_id TEXT,
                    error_msg TEXT,
                    sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
                """
            )
            cur.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_price_alert_logs_route_sent
                ON price_alert_logs (route_id, sent_at DESC)
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS route_alert_subscriptions (
                    id TEXT PRIMARY KEY,
                    route_id TEXT NOT NULL REFERENCES tracked_routes(route_id) ON DELETE CASCADE,
                    email TEXT NOT NULL,
                    target_price_inr INTEGER,
                    notify_on_drop BOOLEAN NOT NULL DEFAULT TRUE,
                    unsubscribe_token TEXT NOT NULL UNIQUE,
                    is_active BOOLEAN NOT NULL DEFAULT TRUE,
                    last_alerted_price_inr INTEGER,
                    last_alerted_at TIMESTAMPTZ,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                    UNIQUE (route_id, email)
                )
                """
            )
            cur.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_route_subs_active
                ON route_alert_subscriptions (route_id, is_active)
                """
            )
            cur.execute(
                """
                ALTER TABLE price_alert_logs
                ADD COLUMN IF NOT EXISTS subscription_id TEXT REFERENCES route_alert_subscriptions(id) ON DELETE SET NULL
                """
            )
            cur.execute(
                """
                ALTER TABLE route_alert_subscriptions
                  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
                  ADD COLUMN IF NOT EXISTS verification_token TEXT UNIQUE,
                  ADD COLUMN IF NOT EXISTS verification_sent_at TIMESTAMPTZ,
                  ADD COLUMN IF NOT EXISTS pending_target_price_inr INTEGER,
                  ADD COLUMN IF NOT EXISTS pending_notify_on_drop BOOLEAN
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS subscription_rate_events (
                    id TEXT PRIMARY KEY,
                    ip_hash TEXT NOT NULL,
                    email_hash TEXT NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
                """
            )
            cur.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_sub_rate_ip_created
                ON subscription_rate_events (ip_hash, created_at DESC)
                """
            )
            cur.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_sub_rate_email_created
                ON subscription_rate_events (email_hash, created_at DESC)
                """
            )
            cur.execute(
                """
                ALTER TABLE tracked_routes
                  ADD COLUMN IF NOT EXISTS latest_flights JSONB NOT NULL DEFAULT '[]'::jsonb,
                  ADD COLUMN IF NOT EXISTS latest_flights_updated_at TIMESTAMPTZ
                """
            )
            cur.execute(
                """
                ALTER TABLE route_alert_subscriptions
                  ADD COLUMN IF NOT EXISTS preferred_time_window TEXT NOT NULL DEFAULT 'ANY',
                  ADD COLUMN IF NOT EXISTS pending_time_window TEXT
                """
            )
            # Pass 27: real per-country local pricing columns + safe one-time backfills
            cur.execute(
                """
                ALTER TABLE price_intervals
                  ADD COLUMN IF NOT EXISTS price_local INTEGER,
                  ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'INR'
                """
            )
            cur.execute(
                """
                UPDATE price_intervals
                SET price_local = price_inr
                WHERE price_local IS NULL
                """
            )
            cur.execute(
                """
                ALTER TABLE tracked_routes
                  ADD COLUMN IF NOT EXISTS slot5_typical_local INTEGER,
                  ADD COLUMN IF NOT EXISTS slot5_low_local INTEGER,
                  ADD COLUMN IF NOT EXISTS slot5_high_local INTEGER
                """
            )
            cur.execute(
                """
                UPDATE tracked_routes
                SET slot5_typical_local = COALESCE(slot5_typical_local, slot5_typical_inr),
                    slot5_low_local = COALESCE(slot5_low_local, slot5_low_inr),
                    slot5_high_local = COALESCE(slot5_high_local, slot5_high_inr)
                WHERE currency = 'INR'
                  AND (
                    slot5_typical_local IS NULL
                    OR slot5_low_local IS NULL
                    OR slot5_high_local IS NULL
                  )
                """
            )
            cur.execute(
                """
                ALTER TABLE route_alert_subscriptions
                  ADD COLUMN IF NOT EXISTS target_price_local INTEGER,
                  ADD COLUMN IF NOT EXISTS pending_target_price_local INTEGER,
                  ADD COLUMN IF NOT EXISTS last_alerted_price_local INTEGER,
                  ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'INR'
                """
            )
            cur.execute(
                """
                UPDATE route_alert_subscriptions
                SET target_price_local = target_price_inr
                WHERE target_price_local IS NULL
                  AND target_price_inr IS NOT NULL
                  AND currency = 'INR'
                """
            )
            cur.execute(
                """
                UPDATE route_alert_subscriptions
                SET last_alerted_price_local = last_alerted_price_inr
                WHERE last_alerted_price_local IS NULL
                  AND last_alerted_price_inr IS NOT NULL
                  AND currency = 'INR'
                """
            )


def _format_ist_now() -> str:
    """Format current UTC timestamp as IST readable string."""
    ist_dt = datetime.now(timezone.utc) + timedelta(hours=5, minutes=30)
    return ist_dt.strftime("%d %b %Y, %I:%M %p IST")


def _mask_email_for_log(email: str) -> str:
    """Mask recipient email before printing to stdout logs."""
    if not email or "@" not in email:
        return "none"
    local, domain = email.split("@", 1)
    return f"{local[:1]}***@{domain}"


def send_brevo_email(
    subject: str,
    html_content: str,
    text_content: str,
    to_email: str | None = None,
) -> tuple[bool, str | None, str | None]:
    """Send transactional email via Brevo SMTP REST API using stdlib only."""
    api_key = os.environ.get("BREVO_API_KEY", "").strip()
    sender_email = os.environ.get("BREVO_SENDER_EMAIL", "").strip()
    reply_to_email = (
        os.getenv("BREVO_REPLY_TO_EMAIL", "support.ravadiastudios@gmail.com").strip()
        or "support.ravadiastudios@gmail.com"
    )
    recipient_email = (to_email or os.environ.get("ALERT_RECIPIENT_EMAIL", "")).strip()
    if not api_key or not sender_email or not recipient_email:
        return (False, None, "missing_brevo_env")

    def _scrub(msg: str) -> str:
        if api_key and api_key in msg:
            return msg.replace(api_key, "[REDACTED]")
        return msg

    payload = {
        "sender": {"name": "AviaLedger Alerts", "email": sender_email},
        "replyTo": {"name": "AviaLedger Support", "email": reply_to_email},
        "to": [{"email": recipient_email}],
        "subject": subject,
        "htmlContent": html_content,
        "textContent": text_content,
    }
    req = urllib.request.Request(
        "https://api.brevo.com/v3/smtp/email",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "api-key": api_key,
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            status_code = getattr(resp, "status", 200)
            body = resp.read().decode("utf-8", errors="replace")
            if status_code not in (200, 201, 202):
                return (False, None, _scrub(f"http_status:{status_code}"))
            try:
                parsed = json.loads(body) if body else {}
            except json.JSONDecodeError:
                parsed = {}
            msg_id = str(parsed.get("messageId") or "").strip() or None
            return (True, msg_id, None)
    except urllib.error.HTTPError as exc:
        return (False, None, _scrub(f"http_error:{exc.code}"))
    except urllib.error.URLError as exc:
        reason = type(exc.reason).__name__ if exc.reason else "URLError"
        return (False, None, _scrub(f"url_error:{reason}"))
    except Exception as exc:
        return (False, None, _scrub(f"req_error:{type(exc).__name__}"))


_EMAIL_CITY_NAMES: dict[str, str] = {
    "DEL": "New Delhi",
    "BOM": "Mumbai",
    "BLR": "Bengaluru",
    "MAA": "Chennai",
    "CCU": "Kolkata",
    "HYD": "Hyderabad",
    "IXR": "Ranchi",
    "PNQ": "Pune",
    "AMD": "Ahmedabad",
    "GOI": "Goa",
    "COK": "Kochi",
    "JAI": "Jaipur",
    "LKO": "Lucknow",
    "PAT": "Patna",
    "DXB": "Dubai",
    "AUH": "Abu Dhabi",
    "DOH": "Doha",
    "SHJ": "Sharjah",
    "RUH": "Riyadh",
    "JED": "Jeddah",
    "SIN": "Singapore",
    "BKK": "Bangkok",
    "KUL": "Kuala Lumpur",
    "HKG": "Hong Kong",
    "NRT": "Tokyo",
    "HND": "Tokyo",
    "SYD": "Sydney",
    "MEL": "Melbourne",
    "LHR": "London",
    "LGW": "London",
    "MAN": "Manchester",
    "EDI": "Edinburgh",
    "CDG": "Paris",
    "FRA": "Frankfurt",
    "MUC": "Munich",
    "AMS": "Amsterdam",
    "MAD": "Madrid",
    "BCN": "Barcelona",
    "FCO": "Rome",
    "ZRH": "Zurich",
    "DUB": "Dublin",
    "JFK": "New York",
    "EWR": "New York",
    "LAX": "Los Angeles",
    "SFO": "San Francisco",
    "ORD": "Chicago",
    "MIA": "Miami",
    "BOS": "Boston",
    "SEA": "Seattle",
    "YYZ": "Toronto",
    "IST": "Istanbul",
}

_EMAIL_AIRLINE_NAMES: dict[str, str] = {
    "6E": "IndiGo",
    "AI": "Air India",
    "IX": "Air India Express",
    "QP": "Akasa Air",
    "SG": "SpiceJet",
    "UK": "Vistara",
    "EK": "Emirates",
    "EY": "Etihad",
    "QR": "Qatar Airways",
    "FZ": "flydubai",
    "SQ": "Singapore Airlines",
    "BA": "British Airways",
    "VS": "Virgin Atlantic",
    "LH": "Lufthansa",
    "AF": "Air France",
    "KL": "KLM",
    "LX": "SWISS",
    "IB": "Iberia",
    "AA": "American Airlines",
    "DL": "Delta",
    "UA": "United",
    "CX": "Cathay Pacific",
    "QF": "Qantas",
    "NH": "ANA",
    "JL": "Japan Airlines",
    "TK": "Turkish Airlines",
}


def _email_city_name(code: str) -> str:
    c = str(code or "").strip().upper()
    return _EMAIL_CITY_NAMES.get(c, c)


def _email_city_with_code(code: str) -> str:
    c = str(code or "").strip().upper()
    city = _EMAIL_CITY_NAMES.get(c)
    return f"{city} ({c})" if city else c


def _format_email_date(depart_str: str) -> str:
    raw = str(depart_str or "").strip()
    try:
        dt = datetime.strptime(raw[:10], "%Y-%m-%d")
        return f"{dt.day} {dt.strftime('%b %Y')}"
    except ValueError:
        return raw


def _format_email_flight_label(airline_code: str, flight_numbers: str) -> str:
    code = str(airline_code or "").strip().upper()
    flights = str(flight_numbers or "").strip()
    airline_name = _EMAIL_AIRLINE_NAMES.get(code, "")
    if airline_name and flights:
        return f"{airline_name} {flights}"
    if airline_name:
        return airline_name
    if flights:
        return flights
    return code


def build_alert_email(
    origin: str,
    destination: str,
    depart_str: str,
    trigger_type: str,
    cheapest: ParsedItinerary,
    previous_price: int | None,
    target_price: int | None,
    source_layer: str,
    unsubscribe_url: str | None = None,
    flight_detail: dict[str, Any] | None = None,
    preferred_time_window: str = "ANY",
    currency: str | None = None,
) -> tuple[str, str, str]:
    """Build First Class Lounge HTML and plain-text fare alert email in route's native currency."""
    route_currency = normalize_route_currency(currency or cheapest.currency)
    current_price = cheapest.effective_local_price()
    logo_url = "https://avialedger.vercel.app/images/avialedger-logo.png"
    privacy_url = "https://avialedger.vercel.app/privacy"
    slug = f"{origin.lower()}-{destination.lower()}-{depart_str}"
    route_url = f"https://avialedger.vercel.app/route/{slug}"
    stops_label = (
        "Nonstop"
        if cheapest.stops == 0
        else ("1 stop" if cheapest.stops == 1 else f"{cheapest.stops} stops")
    )
    badge_map = {
        "target_hit": "TARGET HIT",
        "new_all_time_low": "LOWEST PRICE YET",
        "price_drop": "PRICE DROP",
    }
    trigger_badge = badge_map.get(trigger_type, "PRICE ALERT")

    origin_city = _email_city_name(origin)
    dest_city = _email_city_name(destination)
    origin_title = _email_city_with_code(origin)
    dest_title = _email_city_with_code(destination)
    readable_date = _format_email_date(depart_str)
    if flight_detail and flight_detail.get("airlineName"):
        raw_fn = str(flight_detail.get("flightNumbers") or cheapest.flight_numbers or "").strip()
        flight_label = (
            f"{flight_detail['airlineName']} {raw_fn}".strip()
            if raw_fn and not raw_fn.endswith("-FLT")
            else str(flight_detail["airlineName"])
        )
    else:
        flight_label = _format_email_flight_label(
            cheapest.airline_code, cheapest.flight_numbers
        )

    time_range_str = ""
    if flight_detail and flight_detail.get("departureTime"):
        dep_t = str(flight_detail["departureTime"])
        arr_t = str(flight_detail.get("arrivalTime") or "")
        offset = int(flight_detail.get("arrivalDayOffset") or 0)
        suffix = f" (+{offset}d)" if offset > 0 else ""
        time_range_str = f"{dep_t} -> {arr_t}{suffix}" if arr_t else dep_t

    pref_window = normalize_time_window(preferred_time_window)
    window_note = (
        f"Preferred time: {TIME_WINDOW_LABELS[pref_window]}"
        if pref_window != "ANY"
        else ""
    )
    ist_str = _format_ist_now()
    price_text = format_native_price(current_price, route_currency)

    savings = 0
    pct_rounded = 0
    if previous_price and previous_price > current_price:
        savings = previous_price - current_price
        pct_rounded = round((savings / previous_price) * 100.0)
        delta_line = (
            f"Down {format_native_price(savings, route_currency)} "
            f"({pct_rounded}% off) from {format_native_price(previous_price, route_currency)}"
        )
    elif target_price:
        delta_line = f"At or below your target price of {format_native_price(target_price, route_currency)}"
    else:
        delta_line = "Tracked automatically on AviaLedger"

    if trigger_type == "new_all_time_low":
        subject = f"Lowest price yet: {origin_city} to {dest_city} at {price_text}"
    elif savings > 0 and pct_rounded > 0:
        subject = f"Price drop: {origin_city} to {dest_city} is now {price_text} ({pct_rounded}% off)"
    elif trigger_type == "target_hit":
        subject = f"Target hit: {origin_city} to {dest_city} is now {price_text}"
    else:
        subject = f"Price drop: {origin_city} to {dest_city} is now {price_text}"

    safe_origin_title = html.escape(origin_title, quote=True)
    safe_dest_title = html.escape(dest_title, quote=True)
    safe_date = html.escape(readable_date, quote=True)
    safe_trigger = html.escape(trigger_badge, quote=True)
    safe_flight = html.escape(flight_label, quote=True)
    safe_stops = html.escape(stops_label, quote=True)
    safe_delta = html.escape(delta_line, quote=True)
    safe_price_html = html.escape(price_text, quote=True)
    safe_ist = html.escape(str(ist_str), quote=True)
    safe_route_url = html.escape(route_url, quote=True)
    safe_logo_url = html.escape(logo_url, quote=True)
    safe_privacy_url = html.escape(privacy_url, quote=True)
    meta_parts = [safe_date, safe_flight, safe_stops]
    if time_range_str:
        meta_parts.append(html.escape(time_range_str, quote=True))
    meta_html = " &middot; ".join(meta_parts)
    window_html = (
        f'<div style="font-size:11px;color:#E6C999;margin-top:4px;">{html.escape(window_note, quote=True)}</div>'
        if window_note
        else ""
    )

    manage_url = unsubscribe_url if unsubscribe_url else route_url
    manage_label = "Unsubscribe" if unsubscribe_url else "Manage alerts"
    safe_manage_url = html.escape(manage_url, quote=True)

    plain_meta = " | ".join(
        [p for p in [readable_date, flight_label, stops_label, time_range_str] if p]
    )
    text_content = (
        f"{trigger_badge}\n"
        f"{origin_title} to {dest_title}\n"
        f"{plain_meta}\n"
        + (f"{window_note}\n" if window_note else "")
        + f"Current lowest price: {price_text}\n"
        f"{delta_line}\n"
        f"Checked on {ist_str}\n"
        f"View Price History: {route_url}\n\n"
        f"You are getting this email because you set a price alert on AviaLedger.\n"
        f"{manage_label}: {manage_url}\n"
        f"Privacy Policy: {privacy_url}\n"
    )
    html_content = f"""
    <div style="background:#0D0A08;color:#F6F1E9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:28px;border-radius:16px;border:1px solid rgba(232,214,179,0.16);max-width:520px;">
      <div style="display:inline-flex;align-items:center;gap:8px;margin-bottom:16px;">
        <img src="{safe_logo_url}" alt="AviaLedger" width="26" height="26" style="display:block;object-fit:contain;" />
        <span style="font-size:11px;text-transform:uppercase;letter-spacing:0.14em;color:#E6C999;font-weight:600;">AviaLedger</span>
      </div>
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:#E6C999;font-weight:600;">{safe_trigger}</div>
      <h2 style="margin:6px 0 4px 0;font-size:21px;line-height:1.3;color:#F6F1E9;">{safe_origin_title} &rarr; {safe_dest_title}</h2>
      <div style="font-size:12px;color:#A89C8E;margin-bottom:16px;">{meta_html}</div>
      <div style="background:#15100C;border:1px solid rgba(232,214,179,0.16);border-radius:12px;padding:16px;margin-bottom:18px;">
        <div style="font-size:11px;color:#A89C8E;">Current lowest price</div>
        <div style="font-size:28px;font-weight:700;color:#34D399;margin-top:2px;">{safe_price_html}</div>
        <div style="font-size:12px;color:#E6C999;margin-top:6px;">{safe_delta}</div>
        {window_html}
      </div>
      <div style="font-size:11px;color:#74685C;margin-bottom:18px;">Checked on {safe_ist}</div>
      <a href="{safe_route_url}" style="display:inline-block;background:linear-gradient(135deg,#F3E1BF 0%,#D4AE6A 100%);color:#140F0A;text-decoration:none;font-weight:600;font-size:13px;padding:11px 22px;border-radius:9999px;">View Price History</a>
      <div style="margin-top:22px;padding-top:14px;border-top:1px solid rgba(232,214,179,0.12);font-size:11px;line-height:1.5;color:#74685C;">
        You are getting this email because you set a price alert on AviaLedger.<br />
        <a href="{safe_manage_url}" style="color:#A89C8E;text-decoration:underline;">{manage_label}</a>
        &nbsp;&middot;&nbsp;
        <a href="{safe_privacy_url}" style="color:#A89C8E;text-decoration:underline;">Privacy Policy</a>
      </div>
    </div>
    """.strip()
    return (subject, html_content, text_content)


def _record_alert_log(
    conn: psycopg.Connection[dict[str, Any]],
    route_id: str | None,
    trigger_type: str,
    price_inr: int | None,
    previous_price_inr: int | None,
    target_price_inr: int | None,
    recipient_email: str | None,
    status: str,
    provider_message_id: str | None,
    error_msg: str | None,
    subscription_id: str | None = None,
) -> None:
    log_id = f"alrt-{uuid.uuid4().hex[:20]}"
    with conn.transaction():
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO price_alert_logs (
                    id,
                    route_id,
                    subscription_id,
                    trigger_type,
                    price_inr,
                    previous_price_inr,
                    target_price_inr,
                    channel,
                    recipient_email,
                    status,
                    provider_message_id,
                    error_msg,
                    sent_at
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, 'brevo_email', %s, %s, %s, %s, NOW())
                """,
                (
                    log_id,
                    route_id,
                    subscription_id,
                    trigger_type,
                    price_inr,
                    previous_price_inr,
                    target_price_inr,
                    recipient_email,
                    status,
                    provider_message_id,
                    error_msg[:240] if error_msg else None,
                ),
            )


def _evaluate_trigger(
    cheapest_price: int,
    target_price: int | None,
    notify_on_drop: bool,
    prior_active_price: int | None,
    prior_min_price: int | None,
    currency: str = "INR",
) -> str | None:
    if target_price is not None and cheapest_price <= target_price:
        return "target_hit"
    if not notify_on_drop:
        return None
    if prior_min_price is not None and cheapest_price < prior_min_price:
        return "new_all_time_low"
    min_drop = get_min_drop_for_currency(currency)
    if (
        prior_active_price is not None
        and (prior_active_price - cheapest_price) >= min_drop
        and ((prior_active_price - cheapest_price) / prior_active_price) >= 0.10
    ):
        return "price_drop"
    return None


def pick_candidate_for_window(
    cheapest: ParsedItinerary,
    all_flights: list[dict[str, Any]] | None,
    preferred_time_window: str,
) -> tuple[ParsedItinerary | None, dict[str, Any] | None]:
    """Select cheapest flight matching preferred_time_window; returns (None, None) if none exist."""
    window = normalize_time_window(preferred_time_window)
    flights = all_flights or []
    if window == "ANY":
        return (cheapest, flights[0] if flights else None)

    matching = [f for f in flights if str(f.get("timeSlot") or "").upper() == window]
    if not matching:
        return (None, None)
    matching.sort(
        key=lambda f: (
            int(f.get("priceLocal") or f.get("priceInr") or 0),
            int(f.get("stops") or 0),
            int(f.get("durationMin") or 0),
        )
    )
    best = matching[0]
    best_currency = normalize_route_currency(best.get("currency") or cheapest.currency)
    best_local = int(best.get("priceLocal") or best.get("priceInr") or cheapest.effective_local_price())
    best_inr = int(best.get("priceInr") or convert_local_to_inr(best_local, best_currency))
    itin = ParsedItinerary(
        airline_code=str(best.get("airlineCode") or cheapest.airline_code)[:8],
        flight_numbers=str(best.get("flightNumbers") or cheapest.flight_numbers)[:48],
        stops=int(best.get("stops") or 0),
        duration_min=int(best.get("durationMin") or 0),
        price_inr=best_inr,
        price_local=best_local,
        currency=best_currency,
    )
    return (itin, best)


def maybe_dispatch_route_alert(
    conn: psycopg.Connection[dict[str, Any]],
    route: dict[str, Any],
    origin: str,
    destination: str,
    depart_str: str,
    cheapest: ParsedItinerary,
    prior_active_price: int | None,
    prior_min_price: int | None,
    source_layer: str,
    all_flights: list[dict[str, Any]] | None = None,
) -> None:
    """Dispatch individual Brevo alerts to active subscribers plus owner fallback."""
    global _EMAILS_SENT_THIS_RUN
    route_id = str(route["route_id"])
    route_currency = normalize_route_currency(route.get("currency") or cheapest.currency)
    api_key = os.environ.get("BREVO_API_KEY", "").strip()
    sender_email = os.environ.get("BREVO_SENDER_EMAIL", "").strip()
    owner_email = os.environ.get("ALERT_RECIPIENT_EMAIL", "").strip()
    owner_email_lower = owner_email.lower()
    now_utc = datetime.now(timezone.utc)

    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT id, email,
                   target_price_inr, target_price_local,
                   currency,
                   notify_on_drop,
                   preferred_time_window,
                   unsubscribe_token,
                   last_alerted_price_inr, last_alerted_price_local,
                   last_alerted_at
            FROM route_alert_subscriptions
            WHERE route_id = %s
              AND is_active = TRUE
            ORDER BY created_at ASC
            """,
            (route_id,),
        )
        subscribers = list(cur.fetchall())

    active_sub_emails = {
        str(sub["email"]).strip().lower() for sub in subscribers if sub.get("email")
    }

    for sub in subscribers:
        if _EMAILS_SENT_THIS_RUN >= MAX_EMAILS_PER_RUN:
            print(f"[ALERT] Run email cap ({MAX_EMAILS_PER_RUN}) reached; skipping remaining subscribers.")
            return

        sub_id = str(sub["id"])
        sub_email = str(sub["email"]).strip().lower()
        sub_currency = normalize_route_currency(sub.get("currency") or route_currency)
        if sub.get("target_price_local") is not None:
            sub_target: int | None = int(sub["target_price_local"])
        elif sub_currency == "INR" and sub.get("target_price_inr") is not None:
            sub_target = int(sub["target_price_inr"])
        else:
            sub_target = None
        sub_notify_drop = bool(sub.get("notify_on_drop", True))
        sub_window = normalize_time_window(sub.get("preferred_time_window"))
        sub_token = str(sub.get("unsubscribe_token") or "").strip()

        candidate, candidate_detail = pick_candidate_for_window(
            cheapest, all_flights, sub_window
        )
        if candidate is None:
            continue

        candidate_local = candidate.effective_local_price()
        trigger_type = _evaluate_trigger(
            candidate_local,
            sub_target,
            sub_notify_drop,
            prior_active_price,
            prior_min_price,
            currency=route_currency,
        )
        if not trigger_type:
            continue

        last_at = sub.get("last_alerted_at")
        last_price = (
            sub.get("last_alerted_price_local")
            if sub.get("last_alerted_price_local") is not None
            else (sub.get("last_alerted_price_inr") if sub_currency == "INR" else None)
        )
        if last_at is not None and last_price is not None:
            if isinstance(last_at, datetime):
                last_at_utc = last_at if last_at.tzinfo else last_at.replace(tzinfo=timezone.utc)
            else:
                try:
                    last_at_utc = datetime.fromisoformat(str(last_at).replace("Z", "+00:00"))
                except ValueError:
                    last_at_utc = None
            if (
                last_at_utc is not None
                and (now_utc - last_at_utc) < timedelta(hours=24)
                and int(last_price) <= candidate_local
            ):
                continue

        if not api_key or not sender_email:
            _record_alert_log(
                conn,
                route_id,
                trigger_type,
                candidate.price_inr,
                convert_local_to_inr(prior_active_price, route_currency) if prior_active_price is not None else None,
                convert_local_to_inr(sub_target, route_currency) if sub_target is not None else None,
                sub_email,
                "skipped_no_key",
                None,
                "missing_brevo_env",
                subscription_id=sub_id,
            )
            continue

        unsub_url = (
            f"https://avialedger.vercel.app/api/subscriptions/unsubscribe?token={urllib.parse.quote(sub_token, safe='')}"
            if sub_token
            else None
        )
        subject, html_content, text_content = build_alert_email(
            origin,
            destination,
            depart_str,
            trigger_type,
            candidate,
            prior_active_price,
            sub_target,
            source_layer,
            unsubscribe_url=unsub_url,
            flight_detail=candidate_detail,
            preferred_time_window=sub_window,
            currency=route_currency,
        )
        ok, msg_id, err_msg = send_brevo_email(
            subject, html_content, text_content, to_email=sub_email
        )
        if ok:
            _EMAILS_SENT_THIS_RUN += 1
            with conn.transaction():
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        UPDATE route_alert_subscriptions
                        SET last_alerted_price_inr = %s,
                            last_alerted_price_local = %s,
                            last_alerted_at = NOW(),
                            updated_at = NOW()
                        WHERE id = %s
                        """,
                        (candidate.price_inr, candidate_local, sub_id),
                    )
        _record_alert_log(
            conn,
            route_id,
            trigger_type,
            candidate.price_inr,
            convert_local_to_inr(prior_active_price, route_currency) if prior_active_price is not None else None,
            convert_local_to_inr(sub_target, route_currency) if sub_target is not None else None,
            sub_email,
            "sent" if ok else "error",
            msg_id,
            err_msg,
            subscription_id=sub_id,
        )
        print(
            f"[ALERT] {origin}->{destination} ({trigger_type}, sub, window={sub_window}) | "
            f"price={route_currency} {candidate_local:,} | status={'sent' if ok else 'error'} | "
            f"to={_mask_email_for_log(sub_email)} | err={err_msg or 'none'}"
        )

    # Preserve existing owner-level fallback ONLY if owner is not already subscribed
    if owner_email_lower and owner_email_lower in active_sub_emails:
        return
    if _EMAILS_SENT_THIS_RUN >= MAX_EMAILS_PER_RUN:
        return

    raw_target = route.get("target_price_inr") if route_currency == "INR" else None
    target_price = int(raw_target) if raw_target is not None else None
    cheapest_local = cheapest.effective_local_price()
    trigger_type = _evaluate_trigger(
        cheapest_local,
        target_price,
        True,
        prior_active_price,
        prior_min_price,
        currency=route_currency,
    )
    if not trigger_type:
        return

    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT 1
            FROM price_alert_logs
            WHERE route_id = %s
              AND subscription_id IS NULL
              AND status = 'sent'
              AND sent_at >= NOW() - INTERVAL '24 hours'
              AND price_inr <= %s
            LIMIT 1
            """,
            (route_id, cheapest.price_inr),
        )
        if cur.fetchone():
            return

    if not api_key or not sender_email or not owner_email:
        _record_alert_log(
            conn,
            route_id,
            trigger_type,
            cheapest.price_inr,
            convert_local_to_inr(prior_active_price, route_currency) if prior_active_price is not None else None,
            convert_local_to_inr(target_price, route_currency) if target_price is not None else None,
            owner_email or None,
            "skipped_no_key",
            None,
            "missing_brevo_env",
        )
        return

    subject, html_content, text_content = build_alert_email(
        origin,
        destination,
        depart_str,
        trigger_type,
        cheapest,
        prior_active_price,
        target_price,
        source_layer,
        currency=route_currency,
    )
    ok, msg_id, err_msg = send_brevo_email(
        subject, html_content, text_content, to_email=owner_email
    )
    if ok:
        _EMAILS_SENT_THIS_RUN += 1
    _record_alert_log(
        conn,
        route_id,
        trigger_type,
        cheapest.price_inr,
        convert_local_to_inr(prior_active_price, route_currency) if prior_active_price is not None else None,
        convert_local_to_inr(target_price, route_currency) if target_price is not None else None,
        owner_email,
        "sent" if ok else "error",
        msg_id,
        err_msg,
    )
    print(
        f"[ALERT] {origin}->{destination} ({trigger_type}, owner) | "
        f"price={route_currency} {cheapest_local:,} | status={'sent' if ok else 'error'} | "
        f"to={_mask_email_for_log(owner_email)} | err={err_msg or 'none'}"
    )


def maybe_send_setup_test_alert(
    conn: psycopg.Connection[dict[str, Any]],
    force_test: bool,
) -> None:
    """Send one-time setup_test verification email (or when --test-alert is passed)."""
    api_key = os.environ.get("BREVO_API_KEY", "").strip()
    sender_email = os.environ.get("BREVO_SENDER_EMAIL", "").strip()
    recipient_email = os.environ.get("ALERT_RECIPIENT_EMAIL", "").strip()
    if not api_key or not sender_email or not recipient_email:
        return

    if not force_test:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT 1
                FROM price_alert_logs
                WHERE trigger_type = 'setup_test'
                  AND status = 'sent'
                LIMIT 1
                """
            )
            if cur.fetchone():
                return

    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT DISTINCT ON (tr.route_id)
                tr.origin,
                tr.destination,
                tr.depart_date,
                pi.price_inr,
                pi.source_layer
            FROM tracked_routes tr
            LEFT JOIN price_intervals pi
              ON pi.route_id = tr.route_id
             AND pi.valid_to IS NULL
            WHERE tr.subscriber_count > 0
              AND tr.depart_date >= (NOW() AT TIME ZONE 'Asia/Kolkata')::date
            ORDER BY tr.route_id, pi.price_inr ASC NULLS LAST
            """
        )
        active_rows = list(cur.fetchall())

    logo_url = "https://avialedger.vercel.app/images/avialedger-logo.png"
    safe_logo_url = html.escape(logo_url, quote=True)
    ist_str = _format_ist_now()
    safe_ist = html.escape(ist_str, quote=True)
    text_lines = [
        "AviaLedger Brevo Alerts Connected",
        f"Verified at: {ist_str}",
        "",
        "Active tracked corridors:",
    ]
    html_items = []
    for row in active_rows:
        orig = str(row["origin"]).strip().upper()
        dest = str(row["destination"]).strip().upper()
        dep = str(row["depart_date"])[:10]
        price = row.get("price_inr")
        src = str(row.get("source_layer") or "—")
        price_txt = f"INR {int(price):,}" if price is not None else "No active fare"
        text_lines.append(f"- {orig} -> {dest} ({dep}): {price_txt} [{src}]")
        html_items.append(
            f'<li style="margin:7px 0;color:#F6F1E9;"><strong>{html.escape(orig, quote=True)} &rarr; {html.escape(dest, quote=True)}</strong> '
            f'<span style="color:#A89C8E;">({html.escape(dep, quote=True)})</span>: '
            f'<span style="color:#34D399;font-weight:600;">{html.escape(price_txt, quote=True)}</span> '
            f'<span style="color:#E6C999;font-size:11px;">[{html.escape(src, quote=True)}]</span></li>'
        )

    subject = "AviaLedger Brevo Alerts Connected"
    text_content = "\n".join(text_lines) + "\n\nhttps://avialedger.vercel.app\n"
    html_content = f"""
    <div style="background:#0D0A08;color:#F6F1E9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:28px;border-radius:16px;border:1px solid rgba(232,214,179,0.16);max-width:520px;">
      <div style="display:inline-flex;align-items:center;gap:8px;margin-bottom:14px;">
        <img src="{safe_logo_url}" alt="AviaLedger" width="28" height="28" style="display:block;object-fit:contain;" />
        <span style="font-size:11px;text-transform:uppercase;letter-spacing:0.14em;color:#E6C999;font-weight:600;">AVIALEDGER</span>
      </div>
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:#E6C999;font-weight:600;">Setup Verification</div>
      <h2 style="margin:6px 0 6px 0;font-size:20px;color:#F6F1E9;">AviaLedger Brevo Alerts Connected</h2>
      <p style="margin:0 0 14px 0;font-size:12px;color:#A89C8E;">Verified {safe_ist}. Price-drop, all-time-low, and target-fare alerts are now active.</p>
      <ul style="padding-left:18px;margin:0 0 18px 0;font-size:13px;background:#15100C;border:1px solid rgba(232,214,179,0.12);border-radius:12px;padding-top:12px;padding-bottom:12px;padding-right:16px;">
        {''.join(html_items) or '<li style="color:#A89C8E;">No active routes yet.</li>'}
      </ul>
      <a href="https://avialedger.vercel.app" style="display:inline-block;background:linear-gradient(135deg,#F3E1BF 0%,#D4AE6A 100%);color:#140F0A;text-decoration:none;font-weight:600;font-size:13px;padding:11px 22px;border-radius:9999px;">Open AviaLedger Dashboard</a>
    </div>
    """.strip()

    ok, msg_id, err_msg = send_brevo_email(subject, html_content, text_content)
    _record_alert_log(
        conn,
        None,
        "setup_test",
        None,
        None,
        None,
        recipient_email,
        "sent" if ok else "error",
        msg_id,
        err_msg,
    )
    print(
        f"[ALERT] setup_test | status={'sent' if ok else 'error'} | "
        f"to={_mask_email_for_log(recipient_email)} | msg_id={msg_id or 'none'} | "
        f"err={err_msg or 'none'}"
    )


def fetch_due_routes(
    conn: psycopg.Connection[dict[str, Any]],
    force: bool,
    limit: int,
) -> list[dict[str, Any]]:
    """Query active future routes due for polling."""
    with conn.cursor() as cur:
        if force:
            cur.execute(
                """
                SELECT *
                FROM tracked_routes
                WHERE subscriber_count > 0
                  AND depart_date >= (NOW() AT TIME ZONE 'Asia/Kolkata')::date
                ORDER BY next_poll_at ASC
                LIMIT %s
                """,
                (limit,),
            )
        else:
            cur.execute(
                """
                SELECT *
                FROM tracked_routes
                WHERE subscriber_count > 0
                  AND depart_date >= (NOW() AT TIME ZONE 'Asia/Kolkata')::date
                  AND next_poll_at <= NOW()
                ORDER BY next_poll_at ASC
                LIMIT %s
                """,
                (limit,),
            )
        return list(cur.fetchall())


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="AviaLedger SCD Type 2 flight price poller"
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Poll all active future routes regardless of next_poll_at",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=15,
        help="Maximum number of routes to poll in this run (default: 15)",
    )
    parser.add_argument(
        "--test-alert",
        action="store_true",
        help="Send a setup_test Brevo alert email at the end of the run",
    )
    return parser.parse_args()


def main() -> int:
    global _EMAILS_SENT_THIS_RUN
    _EMAILS_SENT_THIS_RUN = 0
    database_url = os.environ.get("DATABASE_URL", "").strip()
    if not database_url:
        print("ERROR: DATABASE_URL environment variable is missing.", file=sys.stderr)
        return 1

    args = parse_args()
    limit = max(1, int(args.limit))

    with psycopg.connect(database_url, row_factory=dict_row) as conn:
        ensure_alert_schema(conn)
        routes = fetch_due_routes(conn, force=bool(args.force), limit=limit)
        print(
            f"AviaLedger Poller starting: {len(routes)} route(s) queued "
            f"(force={bool(args.force)}, limit={limit}, region={WORKER_REGION}, primary=cffi_ds1, fallback=playwright_gf)"
        )

        if not routes:
            maybe_send_setup_test_alert(conn, force_test=bool(args.test_alert))
            print("AviaLedger Poller completed (no routes due).")
            return 0

        pw_state: dict[str, Any] = {"playwright": None, "browser": None}

        def get_browser() -> Browser:
            if pw_state["browser"] is None:
                pw_state["playwright"] = sync_playwright().start()
                pw_state["browser"] = pw_state["playwright"].chromium.launch(
                    headless=True,
                    args=[
                        "--disable-blink-features=AutomationControlled",
                        "--no-sandbox",
                        "--disable-dev-shm-usage",
                    ],
                )
            return pw_state["browser"]

        try:
            for idx, route in enumerate(routes):
                if idx > 0:
                    delay = random.uniform(JITTER_MIN_SEC, JITTER_MAX_SEC)
                    time.sleep(delay)
                poll_single_route(conn, get_browser, route)
        finally:
            if pw_state["browser"] is not None:
                try:
                    pw_state["browser"].close()
                except Exception:
                    pass
            if pw_state["playwright"] is not None:
                try:
                    pw_state["playwright"].stop()
                except Exception:
                    pass

        maybe_send_setup_test_alert(conn, force_test=bool(args.test_alert))

    print("AviaLedger Poller completed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
