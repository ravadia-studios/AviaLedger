"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, X } from "lucide-react";

const STORAGE_KEY = "al_guide_seen";
const OPEN_EVENT = "avialedger:open-guide";

interface TourStep {
  target: string;
  title: string;
  body: string;
}

const TOUR_STEPS: readonly TourStep[] = [
  {
    target: "hero-search",
    title: "Search by city, not airport codes",
    body: "Type any city or airport like Ranchi, Bengaluru, or London, pick an optional date, and jump straight to live fares.",
  },
  {
    target: "route-cards",
    title: "Real price history, not guesses",
    body: "Open any route card to see past highs and lows, step-by-step price charts, and whether today's fare is a good deal.",
  },
  {
    target: "region-switcher",
    title: "Local currency and time zone",
    body: "Switch regions anytime to view fares in INR, USD, GBP, and more with routes tailored to your area.",
  },
  {
    target: "track-flight",
    title: "Instant email price drop alerts",
    body: "Not seeing your flight yet? Add any route and date here to get emailed the moment the price drops. No account needed.",
  },
];

interface SpotRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function findVisibleTarget(targetName: string): HTMLElement | null {
  const nodes = document.querySelectorAll<HTMLElement>(
    `[data-tour="${targetName}"]`
  );
  for (const el of nodes) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

export function FirstVisitGuide() {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [spot, setSpot] = useState<SpotRect | null>(null);
  const [viewport, setViewport] = useState({ width: 1280, height: 800 });
  const [reducedMotion, setReducedMotion] = useState(false);

  const previewModeRef = useRef(false);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    setMounted(true);
    setViewport({ width: window.innerWidth, height: window.innerHeight });
    setReducedMotion(
      Boolean(
        window.matchMedia &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches
      )
    );
  }, []);

  const closeGuide = useCallback(() => {
    setOpen(false);
    if (!previewModeRef.current) {
      try {
        window.localStorage.setItem(STORAGE_KEY, "1");
      } catch {
        // Ignore storage restrictions
      }
    } else {
      // Clean ?guide=1 cleanly from URL after preview closes
      try {
        const url = new URL(window.location.href);
        if (url.searchParams.has("guide")) {
          url.searchParams.delete("guide");
          const next = url.pathname + url.search + url.hash;
          window.history.replaceState({}, "", next);
        }
      } catch {
        // Ignore history restrictions
      }
    }
    window.dispatchEvent(new CustomEvent("avialedger:guide-closed"));
  }, []);

  const startGuide = useCallback((isPreview: boolean) => {
    previewModeRef.current = isPreview;
    setStepIdx(0);
    setOpen(true);
  }, []);

  // Auto-trigger on first-ever visit to "/", coordinating cleanly with IntroSplash
  useEffect(() => {
    if (!mounted) return;
    if (window.location.pathname !== "/") return;

    const params = new URLSearchParams(window.location.search);
    const forceGuide = params.get("guide") === "1";

    if (forceGuide) {
      const id = window.setTimeout(() => startGuide(true), 120);
      return () => window.clearTimeout(id);
    }

    let alreadySeen = false;
    try {
      alreadySeen = window.localStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      alreadySeen = false;
    }
    if (alreadySeen) return;

    let openTimer: number | null = null;
    let safetyTimer: number | null = null;
    let observer: MutationObserver | null = null;
    let triggered = false;

    const scheduleOpen = (delayMs: number) => {
      if (triggered) return;
      triggered = true;
      observer?.disconnect();
      if (safetyTimer !== null) window.clearTimeout(safetyTimer);
      openTimer = window.setTimeout(() => {
        startGuide(false);
      }, delayMs);
    };

    const root = document.documentElement;
    if (root.dataset.intro === "active") {
      observer = new MutationObserver(() => {
        if (root.dataset.intro !== "active") {
          scheduleOpen(350);
        }
      });
      observer.observe(root, {
        attributes: true,
        attributeFilter: ["data-intro"],
      });
      safetyTimer = window.setTimeout(() => scheduleOpen(100), 4500);
    } else {
      scheduleOpen(420);
    }

    return () => {
      observer?.disconnect();
      if (openTimer !== null) window.clearTimeout(openTimer);
      if (safetyTimer !== null) window.clearTimeout(safetyTimer);
    };
  }, [mounted, startGuide]);

  // Listen for footer "Quick Guide" manual replay event
  useEffect(() => {
    if (!mounted) return;
    const onOpenEvent = () => startGuide(true);
    window.addEventListener(OPEN_EVENT, onOpenEvent);
    return () => window.removeEventListener(OPEN_EVENT, onOpenEvent);
  }, [mounted, startGuide]);

  // Scroll target into view when step changes & measure spotlight rect smoothly
  const measureCurrentStep = useCallback(() => {
    const step = TOUR_STEPS[stepIdx];
    if (!step) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setViewport({ width: vw, height: vh });

    const el = findVisibleTarget(step.target);
    if (!el) {
      setSpot(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setSpot({
      top: r.top,
      left: r.left,
      width: r.width,
      height: r.height,
    });
  }, [stepIdx]);

  useEffect(() => {
    if (!open) return;
    const step = TOUR_STEPS[stepIdx];
    const el = step ? findVisibleTarget(step.target) : null;

    if (el) {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const isMobile = window.innerWidth < 640;
      const bottomBuffer = isMobile ? 250 : 90;
      const topBuffer = 84;
      if (r.top < topBuffer || r.bottom > vh - bottomBuffer) {
        el.scrollIntoView({
          behavior: reducedMotion ? "auto" : "smooth",
          block: "center",
        });
      }
    }

    measureCurrentStep();
    const settleId = window.setTimeout(measureCurrentStep, 260);
    const settleId2 = window.setTimeout(measureCurrentStep, 520);

    const scheduleMeasure = () => {
      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        measureCurrentStep();
      });
    };

    window.addEventListener("scroll", scheduleMeasure, true);
    window.addEventListener("resize", scheduleMeasure);
    return () => {
      window.clearTimeout(settleId);
      window.clearTimeout(settleId2);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      window.removeEventListener("scroll", scheduleMeasure, true);
      window.removeEventListener("resize", scheduleMeasure);
    };
  }, [open, stepIdx, measureCurrentStep, reducedMotion]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeGuide();
      } else if (e.key === "ArrowRight" || e.key === "Enter") {
        e.preventDefault();
        if (stepIdx < TOUR_STEPS.length - 1) {
          setStepIdx((i) => i + 1);
        } else {
          closeGuide();
        }
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (stepIdx > 0) setStepIdx((i) => i - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, stepIdx, closeGuide]);

  if (!mounted || !open) return null;

  const step = TOUR_STEPS[stepIdx];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TOUR_STEPS.length - 1;
  const isMobile = viewport.width < 640;

  // Spotlight cutout box with 8px padding
  const pad = 8;
  const cutout = spot
    ? {
        top: Math.max(4, spot.top - pad),
        left: Math.max(4, spot.left - pad),
        width: Math.min(viewport.width - 8, spot.width + pad * 2),
        height: spot.height + pad * 2,
      }
    : null;

  // Desktop smart card positioning (above or below spotlight, clamped cleanly inside viewport)
  const cardWidth = Math.min(340, viewport.width - 32);
  const estCardHeight = 228;
  let desktopStyle: React.CSSProperties = {
    top: Math.max(16, (viewport.height - estCardHeight) / 2),
    left: Math.max(16, (viewport.width - cardWidth) / 2),
    width: `${cardWidth}px`,
  };

  if (!isMobile && cutout) {
    const gap = 14;
    const spaceBelow = viewport.height - (cutout.top + cutout.height);
    const placeBelow = spaceBelow >= estCardHeight + gap + 16 || cutout.top < estCardHeight + gap + 16;

    let top = placeBelow
      ? cutout.top + cutout.height + gap
      : cutout.top - estCardHeight - gap;
    top = Math.max(16, Math.min(top, viewport.height - estCardHeight - 16));

    // Align nicely with target left edge, or right edge if near right side
    let left =
      cutout.left + cutout.width > viewport.width - cardWidth * 0.5
        ? cutout.left + cutout.width - cardWidth
        : cutout.left;
    left = Math.max(16, Math.min(left, viewport.width - cardWidth - 16));

    desktopStyle = { top: `${top}px`, left: `${left}px`, width: `${cardWidth}px` };
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick guide"
      className="fixed inset-0 z-[90] overflow-hidden"
    >
      {/* Clickable backdrop layer (closes guide on tap outside) */}
      <div
        onClick={closeGuide}
        aria-hidden="true"
        className={`absolute inset-0 ${cutout ? "bg-transparent" : "bg-[#090705]/76"}`}
      />

      {/* Rounded spotlight cutout using GPU box-shadow dim (zero WebGL) */}
      {cutout && (
        <div
          aria-hidden="true"
          style={{
            position: "fixed",
            top: `${cutout.top}px`,
            left: `${cutout.left}px`,
            width: `${cutout.width}px`,
            height: `${cutout.height}px`,
            borderRadius: "16px",
            border: "1.5px solid rgba(230, 201, 153, 0.65)",
            boxShadow:
              "0 0 0 9999px rgba(9, 7, 5, 0.76), 0 0 28px rgba(230, 201, 153, 0.22)",
            pointerEvents: "none",
            transition: reducedMotion
              ? "none"
              : "top 240ms cubic-bezier(0.22,1,0.36,1), left 240ms cubic-bezier(0.22,1,0.36,1), width 240ms cubic-bezier(0.22,1,0.36,1), height 240ms cubic-bezier(0.22,1,0.36,1)",
          }}
        />
      )}

      {/* First Class Lounge Guide Card */}
      <div
        ref={cardRef}
        style={isMobile ? undefined : { position: "fixed", ...desktopStyle }}
        className={`${
          isMobile
            ? "fixed inset-x-4 bottom-4"
            : ""
        } rounded-2xl border border-[#E6C999]/25 bg-[#15100C] p-5 shadow-[0_28px_72px_rgba(0,0,0,0.9)] ${
          reducedMotion
            ? ""
            : "transition-[top,left] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
        }`}
      >
        {/* Top Row: Step pill + Close button */}
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-full border border-[#E6C999]/30 bg-[#E6C999]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#E6C999] tabular-nums">
            Step {stepIdx + 1} of {TOUR_STEPS.length}
          </span>
          <button
            type="button"
            onClick={closeGuide}
            aria-label="Close guide"
            className="rounded-lg p-1 text-[#A89C8E] hover:bg-[#221B15] hover:text-[#F6F1E9] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6C999]/40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Copy */}
        <div className="mt-3.5 space-y-1.5">
          <h3 className="font-editorial text-lg font-semibold leading-snug text-[#F6F1E9]">
            {step.title}
          </h3>
          <p className="text-xs sm:text-[13px] leading-relaxed text-[#A89C8E]">
            {step.body}
          </p>
        </div>

        {/* Progress Dots */}
        <div className="mt-4 flex items-center gap-1.5" aria-hidden="true">
          {TOUR_STEPS.map((s, idx) => (
            <span
              key={s.target}
              className={`h-1.5 rounded-full transition-all ${
                idx === stepIdx
                  ? "w-6 bg-[#E6C999]"
                  : "w-1.5 bg-[#E6C999]/25"
              }`}
            />
          ))}
        </div>

        {/* Footer Actions */}
        <div className="mt-4 pt-3 border-t border-[#E6C999]/[0.10] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={closeGuide}
            className="text-xs font-medium text-[#A89C8E] hover:text-[#F6F1E9] transition-colors focus-visible:outline-none focus-visible:underline"
          >
            Skip
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="inline-flex h-9 items-center gap-1 rounded-full border border-[#E6C999]/[0.16] bg-[#1E1712] px-3.5 text-xs font-medium text-[#F6F1E9] hover:border-[#E6C999]/35 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6C999]/30"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  closeGuide();
                } else {
                  setStepIdx((i) => i + 1);
                }
              }}
              className="btn-champagne inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6C999]/50"
            >
              <span>{isLast ? "Get Started" : "Next"}</span>
              {!isLast && <ArrowRight className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
