"use client";

import React, { useEffect, useState } from "react";
import { Bell, Check, Loader2, X } from "lucide-react";
import { formatCompactInr } from "@/lib/format";

interface TargetPriceControlProps {
  routeId: string;
  initialTargetPriceInr: number | null | undefined;
  currentPriceInr: number;
}

export function TargetPriceControl({
  routeId,
  initialTargetPriceInr,
  currentPriceInr,
}: TargetPriceControlProps) {
  const [savedTarget, setSavedTarget] = useState<number | null>(
    initialTargetPriceInr ?? null
  );
  const [inputValue, setInputValue] = useState(
    initialTargetPriceInr ? String(initialTargetPriceInr) : ""
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSavedTarget(initialTargetPriceInr ?? null);
    setInputValue(initialTargetPriceInr ? String(initialTargetPriceInr) : "");
  }, [initialTargetPriceInr, routeId]);

  const submitTarget = async (nextValue: number | null) => {
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/routes/${encodeURIComponent(routeId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetPriceInr: nextValue }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        targetPriceInr?: number | null;
      };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Failed to update target fare.");
        return;
      }
      const updated = json.targetPriceInr ?? null;
      setSavedTarget(updated);
      setInputValue(updated !== null ? String(updated) : "");
      setFeedback(updated !== null ? "Saved" : "Cleared");
    } catch {
      setError("Network error while saving target fare.");
    } finally {
      setSaving(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed) {
      void submitTarget(null);
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isInteger(parsed) || parsed < 500 || parsed > 500000) {
      setError("Enter an integer between ₹500 and ₹5,00,000.");
      return;
    }
    void submitTarget(parsed);
  };

  const belowTarget =
    savedTarget !== null && currentPriceInr > 0 && currentPriceInr <= savedTarget;

  return (
    <div className="glass-panel rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Bell className="h-3.5 w-3.5 text-[#00B8EE]" />
        <span className="text-xs font-medium text-zinc-200">
          Email Alert Target (INR)
        </span>
        {savedTarget !== null && (
          <span className="rounded border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] tabular-nums text-zinc-300">
            Active: {formatCompactInr(savedTarget)}
          </span>
        )}
        {belowTarget && (
          <span className="rounded border border-[#10B981]/35 bg-[#10B981]/12 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#34D399]">
            Below Target
          </span>
        )}
      </div>

      <form
        onSubmit={handleSave}
        className="flex flex-wrap items-center gap-2"
      >
        <input
          type="number"
          min={500}
          max={500000}
          step={1}
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            setFeedback(null);
            setError(null);
          }}
          placeholder="e.g. 5500"
          aria-label="Target fare in INR"
          className="glass-input h-8 w-32 rounded-lg px-2.5 font-mono text-xs tabular-nums"
        />
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1 h-8 rounded-lg border border-[#00B8EE]/45 bg-[#00B8EE]/12 px-3 text-xs font-medium text-[#38BDF8] hover:bg-[#00B8EE]/20 disabled:opacity-60 transition-colors"
        >
          {saving ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Check className="h-3 w-3" />
          )}
          Save
        </button>
        {savedTarget !== null && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void submitTarget(null)}
            className="inline-flex items-center gap-1 h-8 rounded-lg border border-white/[0.1] bg-white/[0.03] px-2.5 text-xs text-zinc-400 hover:bg-white/[0.07] hover:text-zinc-200 disabled:opacity-60 transition-colors"
          >
            <X className="h-3 w-3" />
            Clear
          </button>
        )}
        {feedback && (
          <span className="text-[11px] text-[#34D399] font-medium">
            {feedback}
          </span>
        )}
        {error && (
          <span className="text-[11px] text-[#FCA5A5]">{error}</span>
        )}
      </form>
    </div>
  );
}
