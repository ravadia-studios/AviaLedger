"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PlaneTakeoff, X } from "lucide-react";
import { useRoutes } from "@/components/providers/RoutesProvider";
import { usePersonalization } from "@/components/providers/PersonalizationProvider";
import { getSuggestedRouteForCountry } from "@/lib/geo";
import {
  getDefaultTrackingDateIso,
  getTargetBoundsForCurrency,
} from "@/lib/regions";
import { AirportCombobox } from "@/components/ui/AirportCombobox";
import { DatePicker } from "@/components/ui/DatePicker";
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
  const { routes, isAddModalOpen, addModalPrefill, closeAddModal, addRoute } =
    useRoutes();
  const {
    country,
    countryName,
    currency,
    regionKey,
    addWatched,
    setPersonalTarget,
  } = usePersonalization();

  const [origin, setOrigin] = useState("DEL");
  const [destination, setDestination] = useState("GOI");
  const [departDate, setDepartDate] = useState(DEFAULT_DEPART_DATE);
  const [stopsBucket, setStopsBucket] = useState<StopsBucket>("NONSTOP");
  const [targetPriceLocal, setTargetPriceLocal] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const targetBounds = getTargetBoundsForCurrency(currency);

  useEffect(() => {
    if (!isAddModalOpen) return;
    const suggested = getSuggestedRouteForCountry(country);
    const nextOrigin = addModalPrefill?.origin ?? prefillOrigin ?? suggested.origin;
    const nextDest =
      addModalPrefill?.destination ?? prefillDestination ?? suggested.destination;
    setOrigin(nextOrigin.trim().toUpperCase().slice(0, 3));
    setDestination(nextDest.trim().toUpperCase().slice(0, 3));
    setDepartDate(
      addModalPrefill?.departDate?.trim() || getDefaultTrackingDateIso(35)
    );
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
      posCountry: country,
      currency,
      targetPriceLocal:
        targetPriceLocal.trim() === "" ? undefined : targetPriceLocal,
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
        posCountry: parsed.data.posCountry,
        currency: parsed.data.currency,
        targetPriceLocal: parsed.data.targetPriceLocal,
      });
      addWatched(created.slug);
      if (parsed.data.targetPriceLocal) {
        setPersonalTarget(
          created.slug,
          parsed.data.targetPriceLocal,
          parsed.data.currency
        );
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

      <div className="relative w-full max-w-md rounded-2xl border border-[#E8D6B3]/20 bg-[#15100C]/95 backdrop-blur-md shadow-[0_24px_64px_rgba(0,0,0,0.75)] overflow-visible">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 rounded-t-2xl border-b border-[#E8D6B3]/[0.10]">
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
              <p className="text-[11px] text-[#E6C999]/90">
                Tracking real local prices for {countryName} ({currency})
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <AirportCombobox
              id="route-origin"
              label="From"
              value={origin}
              onChange={(code) => setOrigin(code)}
              placeholder="City or airport (e.g. Ranchi)"
              region={regionKey}
              error={errors.origin}
              compact
            />

            <AirportCombobox
              id="route-destination"
              label="To"
              value={destination}
              onChange={(code) => setDestination(code)}
              placeholder="City or airport (e.g. Mumbai)"
              region={regionKey}
              error={errors.destination}
              compact
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <DatePicker
              id="route-date"
              label="Departure Date"
              value={departDate}
              onChange={(val) => setDepartDate(val)}
              placeholder="Select date"
              highlightedDates={routes
                .filter(
                  (r) =>
                    r.origin === origin.trim().toUpperCase() &&
                    r.destination === destination.trim().toUpperCase()
                )
                .map((r) => r.departDate.slice(0, 10))}
              error={errors.departDate}
            />

            <div className="space-y-1.5">
              <span className="block text-[11px] font-medium text-[#A89C8E] leading-none">
                Stops Filter
              </span>
              <div
                role="radiogroup"
                aria-label="Stops Filter"
                className="grid grid-cols-3 gap-1 h-[46px] rounded-xl border border-[#E6C999]/[0.18] bg-[#120D0A] p-1"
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
                Target Alert Fare ({currency}, Optional)
              </label>
            </div>
            <input
              id="route-target"
              type="number"
              min={targetBounds.min}
              max={targetBounds.max}
              step={targetBounds.step}
              value={targetPriceLocal}
              onChange={(e) => setTargetPriceLocal(e.target.value)}
              placeholder={targetBounds.placeholder}
              className="glass-input w-full h-10 rounded-lg px-3 font-mono text-sm tabular-nums"
            />
            {(errors.targetPriceLocal || errors.targetPriceInr) && (
              <p className="mt-1 text-[11px] text-[#F07167]">
                {errors.targetPriceLocal || errors.targetPriceInr}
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
