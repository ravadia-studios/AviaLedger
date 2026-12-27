"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCircle2, Loader2 } from "lucide-react";
import { usePersonalization } from "@/components/providers/PersonalizationProvider";
import {
  TIME_WINDOW_META,
  VALID_TIME_WINDOWS,
  type TimeWindow,
} from "@/lib/flights";

import {
  formatNativePrice,
  getTargetBoundsForCurrency,
} from "@/lib/regions";

interface RouteAlertSubscribeCardProps {
  routeId: string;
  routeSlug?: string;
  origin: string;
  destination: string;
  routeCurrency?: string;
  selectedTimeWindow?: { window: TimeWindow; seq: number } | null;
}

interface SubscribeResponse {
  ok?: boolean;
  error?: string;
  emailMasked?: string;
}

export function RouteAlertSubscribeCard({
  routeId,
  routeSlug,
  origin,
  destination,
  routeCurrency = "INR",
  selectedTimeWindow,
}: RouteAlertSubscribeCardProps) {
  const {
    currency: activeCurrency,
    formatRouteFare,
    addWatched,
    setPersonalTarget,
    getPersonalTarget,
  } = usePersonalization();
  const nativeCurrency = String(routeCurrency || "INR").trim().toUpperCase() || "INR";
  const targetBounds = getTargetBoundsForCurrency(nativeCurrency);
  const isCrossCurrency = nativeCurrency !== activeCurrency;

  const [email, setEmail] = useState("");
  const [targetInput, setTargetInput] = useState("");
  const [preferredTimeWindow, setPreferredTimeWindow] =
    useState<TimeWindow>("ANY");
  const [notifyOnDrop, setNotifyOnDrop] = useState(true);
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);

  useEffect(() => {
    if (selectedTimeWindow?.window) {
      setPreferredTimeWindow(selectedTimeWindow.window);
    }
  }, [selectedTimeWindow]);

  useEffect(() => {
    if (!routeSlug) return;
    const saved = getPersonalTarget(routeSlug);
    if (saved && targetInput === "") {
      setTargetInput(String(saved));
    }
    // Only prefill on route change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeSlug]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setConfirmation(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    let parsedTarget: number | null = null;
    const trimmedTarget = targetInput.trim();
    if (trimmedTarget !== "") {
      const n = Number(trimmedTarget);
      if (!Number.isInteger(n) || n < targetBounds.min || n > targetBounds.max) {
        setError(
          `Target price must be between ${formatNativePrice(targetBounds.min, nativeCurrency)} and ${formatNativePrice(targetBounds.max, nativeCurrency)}.`
        );
        return;
      }
      parsedTarget = n;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          routeId,
          email: trimmedEmail,
          targetPriceLocal: parsedTarget,
          targetPriceInr: nativeCurrency === "INR" ? parsedTarget : null,
          currency: nativeCurrency,
          notifyOnDrop,
          preferredTimeWindow,
          website,
        }),
      });
      const json = (await res.json()) as SubscribeResponse;
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Unable to set up alert right now.");
        return;
      }

      if (routeSlug) {
        addWatched(routeSlug);
        if (parsedTarget !== null) {
          setPersonalTarget(routeSlug, parsedTarget, nativeCurrency);
        }
      }

      setConfirmation(
        `Check your inbox to confirm (${json.emailMasked ?? "your email"}). Added to your personal watchlist with one-click unsubscribe.`
      );
      setEmail("");
      setTargetInput("");
      setWebsite("");
    } catch {
      setError("Network error while subscribing. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="price-alert-card"
      className="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4 h-full scroll-mt-24"
    >
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E8D6B3]/18 bg-[#221B15] text-[#E6C999] shrink-0">
              <Bell className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-editorial text-lg font-semibold text-[#F6F1E9] leading-tight">
                Price Drop Alerts
              </h2>
              <p className="text-[11px] text-[#A89C8E]">
                {origin} → {destination}
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-[#A89C8E]">
          Get emailed if this flight drops 10%+, hits a new low, or reaches your
          target.
        </p>

        <form onSubmit={handleSubmit} className="relative space-y-3.5">
          {/* Hidden honeypot field */}
          <input
            type="text"
            name="website"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="absolute -left-[9999px] h-0 w-0 opacity-0 pointer-events-none"
          />

          <div>
            <label
              htmlFor="sub-email"
              className="block text-xs font-medium text-[#F6F1E9] mb-1.5"
            >
              Email address
            </label>
            <input
              id="sub-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="glass-input h-10 w-full rounded-xl px-3.5 text-xs"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="sub-target"
                className="block text-xs font-medium text-[#F6F1E9]"
              >
                Target price in {nativeCurrency}{" "}
                <span className="font-normal text-[#74685C]">(optional)</span>
              </label>
              {isCrossCurrency &&
                targetInput.trim() !== "" &&
                Number.isFinite(Number(targetInput)) &&
                Number(targetInput) >= targetBounds.min && (
                  <span className="text-[11px] font-medium tabular-nums text-[#E6C999]">
                    ≈ {formatRouteFare(Number(targetInput), nativeCurrency)}
                  </span>
                )}
            </div>
            <input
              id="sub-target"
              type="number"
              min={targetBounds.min}
              max={targetBounds.max}
              step={1}
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              placeholder={targetBounds.placeholder}
              className="glass-input h-10 w-full rounded-xl px-3.5 text-xs tabular-nums"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-[#F6F1E9] mb-1.5">
              Preferred departure time
            </span>
            <div
              role="radiogroup"
              aria-label="Preferred departure time"
              className="flex flex-wrap gap-1.5"
            >
              {VALID_TIME_WINDOWS.map((win) => {
                const active = preferredTimeWindow === win;
                return (
                  <button
                    key={win}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setPreferredTimeWindow(win)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      active
                        ? "border-[#E6C999] bg-[#E6C999] text-[#0D0A08]"
                        : "border-[#E8D6B3]/[0.14] bg-[#15100C] text-[#A89C8E] hover:border-[#E6C999]/35 hover:text-[#F6F1E9]"
                    }`}
                  >
                    {TIME_WINDOW_META[win].label}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[10px] text-[#74685C]">
              {TIME_WINDOW_META[preferredTimeWindow].fullRange}
            </p>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[#A89C8E] cursor-pointer select-none pt-0.5">
            <input
              type="checkbox"
              checked={notifyOnDrop}
              onChange={(e) => setNotifyOnDrop(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[#E8D6B3]/25 bg-[#120D0A] accent-[#D4AE6A] shrink-0"
            />
            <span>Notify on big drops &amp; new lows</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="btn-champagne w-full inline-flex items-center justify-center gap-2 h-10 rounded-full font-semibold text-xs disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Sending link…
              </>
            ) : (
              "Notify Me"
            )}
          </button>

          <p className="text-[10px] leading-relaxed text-[#74685C] text-center">
            We use your email solely to confirm and send fare-drop alerts for
            this route. Unsubscribe in 1 click anytime ·{" "}
            <Link href="/privacy" className="text-[#A89C8E] hover:text-[#E6C999] underline underline-offset-2">
              Privacy Policy
            </Link>{" "}
            ·{" "}
            <Link href="/terms" className="text-[#A89C8E] hover:text-[#E6C999] underline underline-offset-2">
              Terms
            </Link>
          </p>
        </form>

        {error && (
          <div className="rounded-xl border border-[#F07167]/25 bg-[#F07167]/12 px-3 py-2.5 text-xs text-[#F07167]">
            {error}
          </div>
        )}

        {confirmation && (
          <div className="flex items-start gap-2 rounded-xl border border-[#34D399]/25 bg-[#34D399]/12 px-3 py-2.5 text-xs text-[#34D399]">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{confirmation}</span>
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-[#E8D6B3]/[0.08] space-y-2.5">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg border border-[#E8D6B3]/[0.08] bg-[#120D0A] px-2 py-2">
            <div className="text-[10px] font-semibold text-[#E6C999]">Target</div>
            <div className="text-[10px] text-[#74685C] mt-0.5">Hits cap</div>
          </div>
          <div className="rounded-lg border border-[#E8D6B3]/[0.08] bg-[#120D0A] px-2 py-2">
            <div className="text-[10px] font-semibold text-[#34D399]">-10%+</div>
            <div className="text-[10px] text-[#74685C] mt-0.5">Big drop</div>
          </div>
          <div className="rounded-lg border border-[#E8D6B3]/[0.08] bg-[#120D0A] px-2 py-2">
            <div className="text-[10px] font-semibold text-[#F6F1E9]">All-Time</div>
            <div className="text-[10px] text-[#74685C] mt-0.5">New low</div>
          </div>
        </div>
        <p className="text-[11px] text-[#74685C] text-center">
          Double opt-in verified · One-click unsubscribe
        </p>
      </div>
    </section>
  );
}
