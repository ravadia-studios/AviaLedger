"use client";

import React, { useEffect, useState } from "react";
import { Bell, CheckCircle2, Loader2 } from "lucide-react";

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
        setError("Target price must be between ₹500 and ₹5,00,000.");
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
        setError(json.error ?? "Unable to set up alert right now.");
        return;
      }

      setConfirmation(
        `Check your inbox to confirm (${json.emailMasked ?? "your email"}). Every alert email includes a one-click unsubscribe link.`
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
    <section className="rounded-2xl bg-[#0A0E15] border border-white/[0.08] p-5 flex flex-col justify-between gap-4 h-full">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#00B8EE]/30 bg-[#00B8EE]/10 text-[#00B8EE] shrink-0">
              <Bell className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                Price Drop Alerts
              </h2>
              <p className="text-[11px] text-zinc-400">
                {origin} → {destination}
              </p>
            </div>
          </div>

          <span className="rounded-full border border-white/[0.1] bg-white/[0.04] px-2.5 py-0.5 text-[11px] tabular-nums text-zinc-300 shrink-0">
            {subCount} watching
          </span>
        </div>

        <p className="text-xs leading-relaxed text-zinc-400">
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
              className="block text-xs font-medium text-zinc-200 mb-1.5"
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
            <label
              htmlFor="sub-target"
              className="block text-xs font-medium text-zinc-200 mb-1.5"
            >
              Target price in INR{" "}
              <span className="font-normal text-zinc-500">(optional)</span>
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
              className="glass-input h-10 w-full rounded-xl px-3.5 font-mono text-xs tabular-nums"
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-zinc-400 cursor-pointer select-none pt-0.5">
            <input
              type="checkbox"
              checked={notifyOnDrop}
              onChange={(e) => setNotifyOnDrop(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-white/[0.2] bg-[#070A10] accent-[#00B8EE] shrink-0"
            />
            <span>Notify on big drops &amp; new lows</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 h-10 rounded-full bg-[#00B8EE] hover:bg-[#19C7FA] text-[#041016] font-semibold text-xs shadow-[0_0_24px_rgba(0,184,238,0.2)] disabled:opacity-60 transition-colors"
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
        </form>

        {error && (
          <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}

        {confirmation && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{confirmation}</span>
          </div>
        )}
      </div>

      <p className="text-[11px] text-zinc-500 pt-2 border-t border-white/[0.06]">
        One-click unsubscribe in every alert. No spam.
      </p>
    </section>
  );
}
