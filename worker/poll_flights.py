"""Cloud-hosted SCD Type 2 flight fare poller for AviaLedger (Ravadia Studios).

Fetches live INR fares via `fast-flights>=3.1.0` and writes compressed SCD Type 2
intervals into Neon PostgreSQL without ever polluting `price_intervals` on failed
or empty polls.
"""

from __future__ import annotations

import argparse
import os
import random
import re
import sys
import time
import uuid
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from typing import Any

import psycopg
from fast_flights import FlightQuery, Passengers, create_query, get_flights
from psycopg.rows import dict_row

WORKER_REGION = "github-actions"
SOURCE_LAYER = "fast_flights_v3"
MAX_RANK = 3
JITTER_MIN_SEC = 3.0
JITTER_MAX_SEC = 5.5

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


@dataclass(frozen=True)
class ParsedItinerary:
    airline_code: str
    flight_numbers: str
    stops: int
    duration_min: int
    price_inr: int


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


def extract_itineraries(raw_result: Any) -> list[ParsedItinerary]:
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

    parsed.sort(key=lambda it: (it.price_inr, it.stops, it.duration_min))
    return parsed[:MAX_RANK]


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
    """Exponential backoff capped at 24h for failing/empty routes."""
    return min(24, 2 ** min(consecutive_fails, 4))


def build_flight_query(route: dict[str, Any]) -> Any:
    """Construct a fast-flights v3 query object for a tracked_routes row."""
    origin = str(route["origin"]).strip().upper()
    destination = str(route["destination"]).strip().upper()
    depart_date_val = route["depart_date"]
    depart_str = (
        depart_date_val.isoformat()
        if isinstance(depart_date_val, date)
        else str(depart_date_val)[:10]
    )

    return_date_val = route.get("return_date")
    return_str = (
        return_date_val.isoformat()
        if isinstance(return_date_val, date)
        else (str(return_date_val)[:10] if return_date_val else None)
    )

    cabin_key = str(route.get("cabin") or "ECONOMY").strip().upper()
    seat = CABIN_MAP.get(cabin_key, "economy")
    currency = str(route.get("currency") or "INR").strip().upper()
    max_stops = resolve_max_stops(route.get("stops_bucket"))

    outbound_kwargs: dict[str, Any] = {
        "date": depart_str,
        "from_airport": origin,
        "to_airport": destination,
    }
    if max_stops is not None:
        outbound_kwargs["max_stops"] = max_stops

    flights = [FlightQuery(**outbound_kwargs)]
    trip = "one-way"

    if return_str:
        return_kwargs: dict[str, Any] = {
            "date": return_str,
            "from_airport": destination,
            "to_airport": origin,
        }
        if max_stops is not None:
            return_kwargs["max_stops"] = max_stops
        flights.append(FlightQuery(**return_kwargs))
        trip = "round-trip"

    query_kwargs: dict[str, Any] = {
        "flights": flights,
        "trip": trip,
        "passengers": Passengers(adults=1),
        "seat": seat,
        "currency": currency,
    }

    try:
        return create_query(**query_kwargs)
    except TypeError:
        query_kwargs.pop("currency", None)
        return create_query(**query_kwargs)


def poll_single_route(
    conn: psycopg.Connection[dict[str, Any]],
    route: dict[str, Any],
) -> None:
    """Fetch fares for one route and persist SCD Type 2 changes atomically."""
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

    try:
        query = build_flight_query(route)
        raw_result = get_flights(query)
        itineraries = extract_itineraries(raw_result)
        latency_ms = int(round((time.perf_counter() - started) * 1000))
    except Exception as exc:
        latency_ms = int(round((time.perf_counter() - started) * 1000))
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
                    (run_id, route_id, now_utc, "error"[:20], latency_ms, WORKER_REGION[:24]),
                )

        print(
            f"[ERROR] {origin}->{destination} ({depart_str}) | "
            f"latency={latency_ms}ms | fails={fails} | {type(exc).__name__}: {exc}"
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

        print(
            f"[EMPTY] {origin}->{destination} ({depart_str}) | "
            f"latency={latency_ms}ms | fails={fails} | no valid itineraries"
        )
        return

    inserted_count = 0
    unchanged_count = 0
    next_hours = next_poll_interval_hours(route.get("poll_tier"))
    next_poll = now_utc + timedelta(hours=next_hours)
    run_id = f"poll-gha-{uuid.uuid4().hex[:16]}"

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
                        source_layer,
                        is_verified,
                        valid_from,
                        valid_to,
                        days_to_depart
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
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
                        SOURCE_LAYER[:16],
                        True,
                        now_utc,
                        None,
                        days_to_depart,
                    ),
                )
                inserted_count += 1

            cur.execute(
                """
                UPDATE tracked_routes
                SET last_checked_at = %s,
                    consecutive_fails = 0,
                    next_poll_at = %s
                WHERE route_id = %s
                """,
                (now_utc, next_poll, route_id),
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
    print(
        f"[OK] {origin}->{destination} ({depart_str}) | "
        f"cheapest=INR {cheapest.price_inr:,} ({cheapest.airline_code}) | "
        f"inserted={inserted_count} unchanged={unchanged_count} | "
        f"latency={latency_ms}ms | next=+{next_hours}h"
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
                  AND depart_date >= CURRENT_DATE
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
                  AND depart_date >= CURRENT_DATE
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
    return parser.parse_args()


def main() -> int:
    database_url = os.environ.get("DATABASE_URL", "").strip()
    if not database_url:
        print("ERROR: DATABASE_URL environment variable is missing.", file=sys.stderr)
        return 1

    args = parse_args()
    limit = max(1, int(args.limit))

    with psycopg.connect(database_url, row_factory=dict_row) as conn:
        routes = fetch_due_routes(conn, force=bool(args.force), limit=limit)
        print(
            f"AviaLedger Poller starting: {len(routes)} route(s) queued "
            f"(force={bool(args.force)}, limit={limit}, region={WORKER_REGION})"
        )

        for idx, route in enumerate(routes):
            if idx > 0:
                delay = random.uniform(JITTER_MIN_SEC, JITTER_MAX_SEC)
                time.sleep(delay)
            poll_single_route(conn, route)

    print("AviaLedger Poller completed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
