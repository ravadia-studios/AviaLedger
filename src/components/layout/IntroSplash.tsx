"use client";

import React, { useEffect, useRef, useState } from "react";

/**
 * Pixel-exact traced contours of public/images/avialedger-logo.png (256x256 ARGB),
 * simplified with Ramer-Douglas-Peucker so strokes animate cleanly without jitter.
 * Loop 0: outer swept Split-Wing "A" (warm ivory #F6F1E9).
 * Loop 1: inner stepped price-chart detail (champagne gold #E6C999).
 */
const OUTER_WING_PATH =
  "M 130.8 45.0 L 140.1 45.0 L 171.3 106.0 L 138.0 112.2 L 128.0 93.7 L 109.5 129.0 L 110.0 129.9 L 135.0 121.7 L 158.6 117.0 L 123.0 136.8 L 90.0 158.8 L 61.0 181.7 L 32.0 209.0 L 31.6 208.0 L 107.8 60.0 L 112.0 54.5 L 118.0 49.6 L 124.0 46.6 Z";

const INNER_STEPPED_PATH =
  "M 175.0 117.0 L 177.4 117.0 L 224.2 208.0 L 224.0 210.4 L 188.1 210.0 L 172.0 180.5 L 129.0 180.5 L 127.9 182.0 L 127.9 195.0 L 106.3 196.0 L 105.9 210.0 L 65.7 210.0 L 84.0 180.9 L 105.0 180.8 L 106.1 180.0 L 106.3 166.0 L 127.0 165.6 L 127.8 165.0 L 127.7 152.0 L 129.0 150.8 L 149.0 150.8 L 150.0 133.3 Z";

export function IntroSplash() {
  const [playing, setPlaying] = useState(false);
  const [done, setDone] = useState(false);
  const finishedRef = useRef(false);

  // Arm play state inside a double requestAnimationFrame so strokes always start from 0% on a painted frame.
  useEffect(() => {
    const root = document.documentElement;
    if (root.dataset.intro !== "active") {
      finishedRef.current = true;
      setDone(true);
      return;
    }

    const forcePreview =
      new URLSearchParams(window.location.search).get("intro") === "1";

    if (!forcePreview) {
      // Browser session cookie (no Expires / Max-Age -> resets when browser closes)
      document.cookie = "al_intro_seen=1; path=/; SameSite=Lax";
      try {
        window.sessionStorage.setItem("al_intro_seen", "1");
      } catch {
        // Ignore storage restrictions
      }
    }

    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        if (!finishedRef.current) {
          setPlaying(true);
        }
      });
    });

    // Hard safety fallback (3900ms) in case the tab loads in the background and throttles rAF.
    const safetyTimer = window.setTimeout(() => {
      finishedRef.current = true;
      delete root.dataset.intro;
      setDone(true);
    }, 3900);

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(safetyTimer);
      // Do NOT clear data-intro here so React StrictMode double-mount never aborts the splash.
    };
  }, []);

  // Schedule clean finish relative to when data-play="1" actually begins painting.
  useEffect(() => {
    if (!playing || finishedRef.current) return;
    const root = document.documentElement;
    const exitTimer = window.setTimeout(() => {
      finishedRef.current = true;
      delete root.dataset.intro;
      setDone(true);
    }, 2920);

    return () => {
      window.clearTimeout(exitTimer);
    };
  }, [playing]);

  if (done) return null;

  return (
    <div
      id="al-intro-splash"
      data-play={playing ? "1" : undefined}
      aria-hidden="true"
      className="fixed inset-0 z-[100] flex-col items-center justify-center bg-[#0D0A08] select-none"
    >
      {/* Subtle breathing radial champagne glow */}
      <div
        className="al-splash-glow pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 48%, rgba(230, 201, 153, 0.14) 0%, rgba(13, 10, 8, 0) 54%)",
        }}
      />

      <div className="relative flex flex-col items-center">
        {/* Larger hero logo stage: 112x112 mobile / 144x144 desktop */}
        <div className="al-splash-stage relative h-28 w-28 sm:h-36 sm:w-36">
          <svg
            viewBox="0 0 256 256"
            className="al-splash-svg absolute inset-0 h-full w-full"
            fill="none"
          >
            <path
              d={OUTER_WING_PATH}
              pathLength={100}
              stroke="#F6F1E9"
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="al-splash-stroke-outer"
            />
            <path
              d={INNER_STEPPED_PATH}
              pathLength={100}
              stroke="#E6C999"
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="al-splash-stroke-inner"
            />
          </svg>

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/avialedger-logo.png"
            alt=""
            loading="eager"
            decoding="sync"
            className="al-splash-logo absolute inset-0 h-full w-full object-contain"
          />

          {/* Subtle angled champagne specular glint masked cleanly to the logo silhouette */}
          <div
            className="al-splash-sheen pointer-events-none absolute inset-0"
            style={{
              WebkitMaskImage: "url(/images/avialedger-logo.png)",
              WebkitMaskSize: "contain",
              WebkitMaskRepeat: "no-repeat",
              WebkitMaskPosition: "center",
              maskImage: "url(/images/avialedger-logo.png)",
              maskSize: "contain",
              maskRepeat: "no-repeat",
              maskPosition: "center",
            }}
          />
        </div>

        {/* Crisp 1px champagne-gold hairline divider */}
        <div className="al-splash-divider mt-6 mb-5 h-px w-14 bg-[#E6C999]/50" />

        {/* Wordmark settling from 0.42em -> 0.30em tracking */}
        <div className="al-splash-wordmark font-sans text-[17px] sm:text-[22px] font-medium uppercase text-[#F6F1E9] pl-[0.30em]">
          AVIALEDGER
        </div>

        {/* Subtle studio sub-label */}
        <div className="al-splash-sublabel mt-2.5 font-sans text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.26em] text-[#A89C8E] pl-[0.26em]">
          BY RAVADIA STUDIOS
        </div>
      </div>
    </div>
  );
}
