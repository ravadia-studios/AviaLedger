"use client";

import React, { useState } from "react";
import { CheckCircle2, Loader2, Mail, Trash2 } from "lucide-react";
import { usePersonalization } from "@/components/providers/PersonalizationProvider";

export function PrivacyDataControls() {
  const { clearAllLocalData } = usePersonalization();

  const [confirmClear, setConfirmClear] = useState(false);
  const [clearedMsg, setClearedMsg] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteMessage, setDeleteMessage] = useState<string | null>(null);

  const handleConfirmClear = () => {
    clearAllLocalData();
    setConfirmClear(false);
    setClearedMsg("Cleared. All saved data on this browser has been removed.");
  };

  const handleDeleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);
    setDeleteMessage(null);

    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setDeleteError("Please enter a valid email address.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/privacy/delete-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmed,
          website,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setDeleteError(
          json.error ?? "Could not send a deletion link right now."
        );
        return;
      }
      setDeleteMessage(
        json.message ??
          "If this email has saved alerts with us, we have sent a confirmation link to permanently delete them. Check your inbox."
      );
      setEmail("");
      setWebsite("");
    } catch {
      setDeleteError("Network error while sending your request. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Card 1: Clear This Device */}
      <div className="rounded-2xl border border-[#E8D6B3]/[0.14] bg-[#120D0A] p-5 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E6C999]/20 bg-[#1B1510] text-[#E6C999] shrink-0">
              <Trash2 className="h-4 w-4" />
            </span>
            <h3 className="font-editorial text-lg font-semibold text-[#F6F1E9] leading-tight">
              Clear This Device
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-[#A89C8E]">
            Removes your saved watchlist, target prices, region choice, and
            popup settings from this browser.
          </p>
        </div>

        <div className="space-y-3">
          {!confirmClear ? (
            <button
              type="button"
              onClick={() => {
                setClearedMsg(null);
                setConfirmClear(true);
              }}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[#E6C999]/30 bg-[#1E1712] hover:border-[#E6C999]/55 px-5 text-xs font-medium text-[#E6C999] transition-colors w-full sm:w-auto"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear browser data</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleConfirmClear}
                className="btn-champagne inline-flex h-9 items-center justify-center rounded-full px-4 text-xs font-semibold"
              >
                Confirm clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="inline-flex h-9 items-center justify-center rounded-full border border-[#E8D6B3]/[0.16] bg-transparent hover:bg-[#1E1712] px-4 text-xs font-medium text-[#A89C8E] hover:text-[#F6F1E9] transition-colors"
              >
                Cancel
              </button>
            </div>
          )}

          {clearedMsg && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-[#34D399]/25 bg-[#34D399]/12 px-3 py-2.5 text-xs text-[#34D399]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{clearedMsg}</span>
            </div>
          )}
        </div>
      </div>

      {/* Card 2: Delete My Email Alerts & History */}
      <div className="rounded-2xl border border-[#E8D6B3]/[0.14] bg-[#120D0A] p-5 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E6C999]/20 bg-[#1B1510] text-[#E6C999] shrink-0">
              <Mail className="h-4 w-4" />
            </span>
            <h3 className="font-editorial text-lg font-semibold text-[#F6F1E9] leading-tight">
              Delete My Email Alerts &amp; History
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-[#A89C8E]">
            Enter your email to get a one-time link that permanently deletes
            your price alerts and email history from our servers.
          </p>
        </div>

        <form onSubmit={handleDeleteSubmit} className="relative space-y-3">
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

          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            aria-label="Email address for alert deletion"
            className="glass-input h-10 w-full rounded-xl px-3.5 text-xs"
          />

          <button
            type="submit"
            disabled={submitting}
            className="btn-champagne inline-flex h-10 w-full sm:w-auto items-center justify-center gap-2 rounded-full px-5 text-xs font-semibold disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Sending link...</span>
              </>
            ) : (
              <span>Send deletion link</span>
            )}
          </button>

          {deleteError && (
            <div className="rounded-xl border border-[#F07167]/25 bg-[#F07167]/12 px-3 py-2.5 text-xs text-[#F07167]">
              {deleteError}
            </div>
          )}

          {deleteMessage && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-[#34D399]/25 bg-[#34D399]/12 px-3 py-2.5 text-xs text-[#34D399]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{deleteMessage}</span>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
