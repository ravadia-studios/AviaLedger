"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PlaneTakeoff, X } from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";
import { addRouteSchema } from "@/lib/validation/routeSchema";
import { normalizeRouteKey } from "@/lib/format";
import type { StopsBucket } from "@/lib/types";

const DEFAULT_DEPART_DATE = "2027-01-24";

export function AddRouteModal() {
  const router = useRouter();
  const { isAddModalOpen, addModalPrefill, closeAddModal, addRoute } = useRoutes();

  const [origin, setOrigin] = useState("DEL");
  const [destination, setDestination] = useState("GOI");
  const [departDate, setDepartDate] = useState(DEFAULT_DEPART_DATE);
  const [stopsBucket, setStopsBucket] = useState<StopsBucket>("NONSTOP");
  const [targetPriceInr, setTargetPriceInr] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isAddModalOpen || !addModalPrefill) return;
    if (addModalPrefill.origin) {
      setOrigin(addModalPrefill.origin.trim().toUpperCase().slice(0, 3));
    }
    if (addModalPrefill.destination) {
      setDestination(
        addModalPrefill.destination.trim().toUpperCase().slice(0, 3)
      );
    }
    setErrors({});
  }, [isAddModalOpen, addModalPrefill]);

  useEffect(() => {
    if (!isAddModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeAddModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isAddModalOpen, closeAddModal]);

  const previewRouteKey = useMemo(() => {
    const o = origin.trim().toUpperCase() || "XXX";
    const d = destination.trim().toUpperCase() || "YYY";
    return normalizeRouteKey(o, d, departDate || "YYYY-MM-DD", stopsBucket);
  }, [origin, destination, departDate, stopsBucket]);

  if (!isAddModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const parsed = addRouteSchema.safeParse({
      origin,
      destination,
      departDate,
      stopsBucket,
      targetPriceInr: targetPriceInr.trim() === "" ? undefined : targetPriceInr,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);
    try {
      const created = await addRoute({
        origin: parsed.data.origin,
        destination: parsed.data.destination,
        departDate: parsed.data.departDate,
        stopsBucket: parsed.data.stopsBucket,
        targetPriceInr: parsed.data.targetPriceInr,
      });
      closeAddModal();
      router.push(`/route/${created.slug}`);
    } catch {
      setErrors({ form: "Unable to save route. Please try again." });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="track-route-title"
    >
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={closeAddModal}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-md rounded-2xl border border-white/[0.12] bg-[#12141A]/95 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_24px_64px_rgba(0,0,0,0.65)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#00B8EE]/35 bg-[#00B8EE]/10 text-[#00B8EE]">
              <PlaneTakeoff className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="track-route-title"
                className="text-sm font-semibold text-zinc-100"
              >
                Track New Corridor
              </h2>
              <p className="text-[11px] text-zinc-400">
                Pinned to POS India (IN) · Raw INR fare
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeAddModal}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100 transition-colors"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="route-origin"
                className="block text-[11px] font-medium text-zinc-400 mb-1.5"
              >
                Origin IATA
              </label>
              <input
                id="route-origin"
                type="text"
                maxLength={3}
                value={origin}
                onChange={(e) => setOrigin(e.target.value.toUpperCase())}
                placeholder="DEL"
                className="glass-input w-full h-10 rounded-lg px-3 font-mono text-sm uppercase tracking-wider"
              />
              {errors.origin && (
                <p className="mt-1 text-[11px] text-[#EF4444]">
                  {errors.origin}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="route-destination"
                className="block text-[11px] font-medium text-zinc-400 mb-1.5"
              >
                Destination IATA
              </label>
              <input
                id="route-destination"
                type="text"
                maxLength={3}
                value={destination}
                onChange={(e) => setDestination(e.target.value.toUpperCase())}
                placeholder="BOM"
                className="glass-input w-full h-10 rounded-lg px-3 font-mono text-sm uppercase tracking-wider"
              />
              {errors.destination && (
                <p className="mt-1 text-[11px] text-[#EF4444]">
                  {errors.destination}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="route-date"
                className="block text-[11px] font-medium text-zinc-400 mb-1.5"
              >
                Departure Date
              </label>
              <input
                id="route-date"
                type="date"
                value={departDate}
                onChange={(e) => setDepartDate(e.target.value)}
                className="glass-input w-full h-10 rounded-lg px-3 font-mono text-xs"
              />
              {errors.departDate && (
                <p className="mt-1 text-[11px] text-[#EF4444]">
                  {errors.departDate}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="route-stops"
                className="block text-[11px] font-medium text-zinc-400 mb-1.5"
              >
                Stops Filter
              </label>
              <select
                id="route-stops"
                value={stopsBucket}
                onChange={(e) => setStopsBucket(e.target.value as StopsBucket)}
                className="glass-input w-full h-10 rounded-lg px-3 text-xs bg-[#0C0E13]"
              >
                <option value="NONSTOP">Nonstop</option>
                <option value="ONE_STOP">1-Stop</option>
                <option value="ANY">Any Stops</option>
              </select>
              {errors.stopsBucket && (
                <p className="mt-1 text-[11px] text-[#EF4444]">
                  {errors.stopsBucket}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="route-target"
              className="block text-[11px] font-medium text-zinc-400 mb-1.5"
            >
              Target Alert Fare (INR, Optional)
            </label>
            <input
              id="route-target"
              type="number"
              min={500}
              max={500000}
              step={50}
              value={targetPriceInr}
              onChange={(e) => setTargetPriceInr(e.target.value)}
              placeholder="e.g., 4500"
              className="glass-input w-full h-10 rounded-lg px-3 font-mono text-sm tabular-nums"
            />
            {errors.targetPriceInr && (
              <p className="mt-1 text-[11px] text-[#EF4444]">
                {errors.targetPriceInr}
              </p>
            )}
          </div>

          {/* Canonical Route Key Preview */}
          <div className="rounded-lg border border-white/[0.07] bg-[#08090C]/80 px-3 py-2.5">
            <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
              Canonical route_key
            </div>
            <div className="mt-1 font-mono text-[11px] text-[#00B8EE] break-all">
              {previewRouteKey}
            </div>
          </div>

          {/* Actions */}
          {errors.form && (
            <p className="text-[11px] text-[#EF4444]">{errors.form}</p>
          )}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={closeAddModal}
              disabled={isSubmitting}
              className="h-9 rounded-lg border border-white/[0.1] bg-transparent px-4 text-xs font-medium text-zinc-300 hover:bg-white/[0.05] disabled:opacity-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-9 rounded-lg border border-[#00B8EE]/50 bg-[#00B8EE]/15 px-4 text-xs font-medium text-[#38BDF8] hover:bg-[#00B8EE]/25 disabled:opacity-60 transition-colors shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
            >
              {isSubmitting ? "Saving…" : "Add & Open Telemetry"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
