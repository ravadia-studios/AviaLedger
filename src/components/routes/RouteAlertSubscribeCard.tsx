"use client";

import React, { useEffect, useState } from "react";
import { BellPlus, CheckCircle2, Loader2 } from "lucide-react";

interface RouteAlertSubscribeCardProps {
  routeId: string;
  origin: string;
  destination: string;
  initialSubscriberCount: number;
}

interface SubscribeResponse {
  ok?: boolean;
  error?: string;
  emailMasked?: string;
  targetPriceInr?: number | null;
  notifyOnDrop?: boolean;
}

export function RouteAlertSubscribeCard({
  routeId,
  origin,
  destination,
  initialSubscriberCount,
}: RouteAlertSubscribeCardProps) {
  const [email, setEmail] = useState("");
  const [targetInput, setTargetInput] = useState("");
  const [notifyOnDrop, setNotifyOnDrop] = useState(true);
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [subCount, setSubCount] = useState<number>(initialSubscriberCount);

  useEffect(() => {
    setSubCount(initialSubscriberCount);
  }, [initialSubscriberCount, routeId]);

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
      if (!Number.isInteger(n) || n < 500 || n > 500000) {
        setError("Target fare must be an integer between ₹500 and ₹5,00,000.");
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
          targetPriceInr: parsedTarget,
          notifyOnDrop,
          website,
        }),
      });
      const json = (await res.json()) as SubscribeResponse;
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Unable to save alert subscription.");
        return;
      }

      setConfirmation(
        `Confirmation link sent to ${json.emailMasked ?? "your email"}. Click it (check Spam once if needed) to activate alerts.`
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
    <section className="glass-panel rounded-xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BellPlus className="h-4 w-4 text-[#00B8EE]" />
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Subscribe to {origin} → {destination} Fare Alerts
            </h2>
            <p className="text-[11px] text-zinc-400">
              Get an individual email whenever this route drops 10%+, hits a new all-time low, or crosses your target fare.
            </p>
          </div>
        </div>

        <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] tabular-nums text-zinc-300">
          {subCount} {subCount === 1 ? "subscriber" : "subscribers"}
        </span>
      </div>

      <form
        onSubmit={handleSubmit}
        className="relative grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end"
      >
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
        <div className="md:col-span-5">
          <label
            htmlFor="sub-email"
            className="block text-[10px] font-medium uppercase tracking-wider text-zinc-500 mb-1"
          >
            Email Address
          </label>
          <input
            id="sub-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="glass-input h-9 w-full rounded-lg px-3 text-xs"
          />
        </div>

        <div className="md:col-span-3">
          <label
            htmlFor="sub-target"
            className="block text-[10px] font-medium uppercase tracking-wider text-zinc-500 mb-1"
          >
            Target Fare (INR, Optional)
          </label>
          <input
            id="sub-target"
            type="number"
            min={500}
            max={500000}
            step={1}
            value={targetInput}
            onChange={(e) => setTargetInput(e.target.value)}
            placeholder="e.g. 5500"
            className="glass-input h-9 w-full rounded-lg px-3 font-mono text-xs tabular-nums"
          />
        </div>

        <div className="md:col-span-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
          <label className="inline-flex items-center gap-2 text-[11px] text-zinc-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={notifyOnDrop}
              onChange={(e) => setNotifyOnDrop(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-white/[0.2] bg-[#0C0E13] accent-[#00B8EE]"
            />
            <span>Notify on 10%+ drops &amp; new lows</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-1.5 h-9 rounded-lg border border-[#00B8EE]/45 bg-[#00B8EE]/12 px-4 text-xs font-medium text-[#38BDF8] hover:bg-[#00B8EE]/20 disabled:opacity-60 transition-colors shrink-0"
          >
            {submitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Saving…
              </>
            ) : (
              "Subscribe"
            )}
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}

      {confirmation && (
        <div className="flex items-start gap-2 rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-2 text-xs text-[#6EE7B7]">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          <span>{confirmation}</span>
        </div>
      )}
    </section>
  );
}
