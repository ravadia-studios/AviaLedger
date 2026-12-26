"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Info, X } from "lucide-react";

const STORAGE_KEY = "al_checkout_notice_seen";
const GUIDE_STORAGE_KEY = "al_guide_seen";
const GUIDE_CLOSED_EVENT = "avialedger:guide-closed";

function isAllowedRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  if (
    pathname === "/privacy" ||
    pathname.startsWith("/privacy/") ||
    pathname === "/terms" ||
    pathname.startsWith("/terms/") ||
    pathname === "/status" ||
    pathname.startsWith("/status/") ||
    pathname === "/disclaimer" ||
    pathname.startsWith("/disclaimer/")
  ) {
    return false;
  }
  return (
    pathname === "/" ||
    pathname.startsWith("/route/") ||
    pathname === "/drops" ||
    pathname.startsWith("/drops/") ||
    pathname === "/events" ||
    pathname.startsWith("/events/") ||
    pathname === "/lookup" ||
    pathname.startsWith("/lookup/")
  );
}

export function CheckoutPriceNotice() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const previewModeRef = useRef(false);

  useEffect(() => {
    setMounted(true);
    setReducedMotion(
      Boolean(
        window.matchMedia &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches
      )
    );
  }, []);

  const dismiss = useCallback(() => {
    setVisible(false);
    setOpen(false);
    if (!previewModeRef.current) {
      try {
        window.localStorage.setItem(STORAGE_KEY, "1");
      } catch {
        // Ignore storage restrictions
      }
    } else {
      try {
        const url = new URL(window.location.href);
        if (url.searchParams.has("checkoutNotice")) {
          url.searchParams.delete("checkoutNotice");
          const next = url.pathname + url.search + url.hash;
          window.history.replaceState({}, "", next);
        }
      } catch {
        // Ignore history restrictions
      }
    }
  }, []);

  useEffect(() => {
    if (!mounted) return;
    if (!isAllowedRoute(pathname)) {
      setVisible(false);
      setOpen(false);
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const forcePreview = params.get("checkoutNotice") === "1";

    if (forcePreview) {
      previewModeRef.current = true;
      setOpen(true);
      const id = window.requestAnimationFrame(() => setVisible(true));
      return () => window.cancelAnimationFrame(id);
    }

    let alreadySeen = false;
    try {
      alreadySeen = window.localStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      alreadySeen = false;
    }
    if (alreadySeen) return;

    let guideSeen = false;
    try {
      guideSeen = window.localStorage.getItem(GUIDE_STORAGE_KEY) === "1";
    } catch {
      guideSeen = false;
    }

    let showTimer: number | null = null;
    let safetyTimer: number | null = null;
    let observer: MutationObserver | null = null;
    let shown = false;

    const triggerShow = (delayMs: number) => {
      if (shown) return;
      shown = true;
      observer?.disconnect();
      if (safetyTimer !== null) window.clearTimeout(safetyTimer);
      window.removeEventListener(GUIDE_CLOSED_EVENT, onGuideClosed);
      showTimer = window.setTimeout(() => {
        previewModeRef.current = false;
        setOpen(true);
        window.requestAnimationFrame(() => setVisible(true));
      }, delayMs);
    };

    const onGuideClosed = () => {
      triggerShow(400);
    };

    const beginAfterSplash = () => {
      if (pathname === "/" && !guideSeen) {
        window.addEventListener(GUIDE_CLOSED_EVENT, onGuideClosed);
        return;
      }
      triggerShow(600);
    };

    const root = document.documentElement;
    if (root.dataset.intro === "active") {
      observer = new MutationObserver(() => {
        if (root.dataset.intro !== "active") {
          observer?.disconnect();
          if (safetyTimer !== null) window.clearTimeout(safetyTimer);
          beginAfterSplash();
        }
      });
      observer.observe(root, {
        attributes: true,
        attributeFilter: ["data-intro"],
      });
      safetyTimer = window.setTimeout(() => {
        observer?.disconnect();
        beginAfterSplash();
      }, 4500);
    } else {
      beginAfterSplash();
    }

    return () => {
      observer?.disconnect();
      if (showTimer !== null) window.clearTimeout(showTimer);
      if (safetyTimer !== null) window.clearTimeout(safetyTimer);
      window.removeEventListener(GUIDE_CLOSED_EVENT, onGuideClosed);
    };
  }, [mounted, pathname]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        dismiss();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, dismiss]);

  if (!mounted || !open || !isAllowedRoute(pathname)) return null;

  return (
    <aside
      role="status"
      aria-live="polite"
      aria-label="Checkout price notice"
      className={`fixed inset-x-4 bottom-4 sm:left-auto sm:right-4 sm:w-[360px] max-w-[calc(100vw-2rem)] z-[85] rounded-2xl border border-[#E6C999]/30 bg-[#15100C] p-4 sm:p-5 shadow-[0_24px_64px_rgba(0,0,0,0.82)] ${
        reducedMotion
          ? ""
          : "transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
      } ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"}`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Info className="h-4 w-4 text-[#E6C999] shrink-0" />
          <h3 className="text-sm font-semibold text-[#F6F1E9] leading-snug">
            Why checkout can cost more
          </h3>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close checkout price notice"
          className="rounded-lg p-1 -mr-1 -mt-1 text-[#A89C8E] hover:bg-[#221B15] hover:text-[#F6F1E9] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6C999]/40"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-[#A89C8E]">
        Prices here include the base fare and main flight taxes. Booking sites
        can still add convenience fees, seat or bag extras, or raise the price
        if cheap seats sell out.
      </p>

      <div className="mt-4 pt-3 border-t border-[#E6C999]/[0.12] flex items-center justify-between gap-3">
        <Link
          href="/terms"
          onClick={dismiss}
          className="text-xs font-medium text-[#A89C8E] hover:text-[#E6C999] transition-colors focus-visible:outline-none focus-visible:underline"
        >
          Fare details
        </Link>
        <button
          type="button"
          onClick={dismiss}
          className="btn-champagne inline-flex h-8 items-center justify-center rounded-full px-4 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6C999]/50"
        >
          Got it
        </button>
      </div>
    </aside>
  );
}
