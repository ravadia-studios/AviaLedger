"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, PlaneTakeoff, X } from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";
import { usePersonalization } from "@/components/providers/PersonalizationProvider";
import { getSuggestedRouteForCountry } from "@/lib/geo";
import { getDefaultTrackingDateIso } from "@/lib/regions";
import { addRouteSchema } from "@/lib/validation/routeSchema";
import type { StopsBucket } from "@/lib/types";

const DEFAULT_DEPART_DATE = "2027-01-24";

export function AddRouteModal({
  prefillOrigin,
  prefillDestination,
}: {
  prefillOrigin?: string;
  prefillDestination?: string;
} = {}) {
  const router = useRouter();
  const { isAddModalOpen, addModalPrefill, closeAddModal, addRoute } = useRoutes();
  const { country, isConvertedCurrency, formatFare, addWatched, setPersonalTarget } =
    usePersonalization();

  const [origin, setOrigin] = useState("DEL");
  const [destination, setDestination] = useState("GOI");
  const [departDate, setDepartDate] = useState(DEFAULT_DEPART_DATE);
  const [stopsBucket, setStopsBucket] = useState<StopsBucket>("NONSTOP");
  const [targetPriceInr, setTargetPriceInr] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isAddModalOpen) return;
    const suggested = getSuggestedRouteForCountry(country);
    const nextOrigin = addModalPrefill?.origin ?? prefillOrigin ?? suggested.origin;
    const nextDest =
      addModalPrefill?.destination ?? prefillDestination ?? suggested.destination;
    setOrigin(nextOrigin.trim().toUpperCase().slice(0, 3));
    setDestination(nextDest.trim().toUpperCase().slice(0, 3));
    setDepartDate(getDefaultTrackingDateIso(35));
    setErrors({});
  }, [isAddModalOpen, addModalPrefill, prefillOrigin, prefillDestination, country]);

  useEffect(() => {
    if (!isAddModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeAddModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isAddModalOpen, closeAddModal]);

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
      addWatched(created.slug);
      if (parsed.data.targetPriceInr) {
        setPersonalTarget(created.slug, parsed.data.targetPriceInr);
      }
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

      <div className="relative w-full max-w-md rounded-2xl border border-[#E8D6B3]/20 bg-[#15100C]/95 backdrop-blur-md shadow-[0_24px_64px_rgba(0,0,0,0.75)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E8D6B3]/[0.10]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E8D6B3]/20 bg-[#221B15] text-[#E6C999]">
              <PlaneTakeoff className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="track-route-title"
                className="font-editorial text-lg font-semibold text-[#F6F1E9] leading-tight"
              >
                Track a Flight Route
              </h2>
              <p className="text-[11px] text-[#A89C8E]">
                Monitor fares automatically in INR
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeAddModal}
            className="rounded-lg p-1.5 text-[#A89C8E] hover:bg-[#221B15] hover:text-[#F6F1E9] transition-colors"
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
                className="block text-[11px] font-medium text-[#A89C8E] mb-1.5"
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
                <p className="mt-1 text-[11px] text-[#F07167]">
                  {errors.origin}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="route-destination"
                className="block text-[11px] font-medium text-[#A89C8E] mb-1.5"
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
                <p className="mt-1 text-[11px] text-[#F07167]">
                  {errors.destination}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <div className="space-y-1.5">
              <label
                htmlFor="route-date"
                className="block text-[11px] font-medium text-[#A89C8E] leading-none"
              >
                Departure Date
              </label>
              <div className="relative">
                <input
                  id="route-date"
                  type="date"
                  value={departDate}
                  onChange={(e) => setDepartDate(e.target.value)}
                  className="glass-input block w-full h-10 rounded-lg pl-3 pr-10 font-mono text-xs leading-normal"
                />
                <Calendar className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#E6C999]/85" />
              </div>
              {errors.departDate && (
                <p className="text-[11px] text-[#F07167]">
                  {errors.departDate}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <span className="block text-[11px] font-medium text-[#A89C8E] leading-none">
                Stops Filter
              </span>
              <div
                role="radiogroup"
                aria-label="Stops Filter"
                className="grid grid-cols-3 gap-1 h-10 rounded-lg border border-[#E8D6B3]/[0.13] bg-[#120D0A] p-1"
              >
                {(
                  [
                    { value: "NONSTOP", label: "Nonstop" },
                    { value: "ONE_STOP", label: "1-Stop" },
                    { value: "ANY", label: "Any" },
                  ] as const
                ).map((opt) => {
                  const active = stopsBucket === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setStopsBucket(opt.value)}
                      className={`rounded-md text-[11px] font-medium transition-colors ${
                        active
                          ? "bg-[#2B221A] text-[#F6F1E9] border border-[#E8D6B3]/[0.18]"
                          : "text-[#A89C8E] border border-transparent hover:text-[#F6F1E9]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              {errors.stopsBucket && (
                <p className="text-[11px] text-[#F07167]">
                  {errors.stopsBucket}
                </p>
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="route-target"
                className="block text-[11px] font-medium text-[#A89C8E]"
              >
                Target Alert Fare (INR, Optional)
              </label>
              {isConvertedCurrency &&
                targetPriceInr.trim() !== "" &&
                Number.isFinite(Number(targetPriceInr)) &&
                Number(targetPriceInr) > 0 && (
                  <span className="text-[10px] font-medium tabular-nums text-[#E6C999]">
                    ≈ {formatFare(Number(targetPriceInr))}
                  </span>
                )}
            </div>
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
              <p className="mt-1 text-[11px] text-[#F07167]">
                {errors.targetPriceInr}
              </p>
            )}
          </div>

          {/* Actions */}
          {errors.form && (
            <p className="text-[11px] text-[#F07167]">{errors.form}</p>
          )}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={closeAddModal}
              disabled={isSubmitting}
              className="h-9 rounded-full border border-[#E8D6B3]/[0.14] bg-transparent px-4 text-xs font-medium text-[#A89C8E] hover:bg-[#221B15] hover:text-[#F6F1E9] disabled:opacity-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-champagne h-9 rounded-full px-5 text-xs font-semibold disabled:opacity-60"
            >
              {isSubmitting ? "Saving…" : "Start Tracking"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
