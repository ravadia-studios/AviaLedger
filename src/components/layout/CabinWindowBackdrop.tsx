"use client";

import React from "react";

/**
 * Pure SVG + CSS golden-hour twilight aircraft cabin window silhouette.
 * Zero external image URLs — instant render and crisp at every DPI.
 */
export function CabinWindowBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute -top-12 -right-8 lg:-right-16 w-[520px] sm:w-[680px] h-[520px] sm:h-[600px] overflow-hidden opacity-90"
      style={{
        maskImage:
          "radial-gradient(ellipse 72% 70% at 62% 42%, black 32%, transparent 78%)",
        WebkitMaskImage:
          "radial-gradient(ellipse 72% 70% at 62% 42%, black 32%, transparent 78%)",
      }}
    >
      <svg
        viewBox="0 0 640 580"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        <defs>
          <clipPath id="cabinWindowClip">
            <rect x="196" y="42" width="336" height="456" rx="142" />
          </clipPath>
          <linearGradient id="skyTwilight" x1="364" y1="42" x2="364" y2="498" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1B1514" />
            <stop offset="32%" stopColor="#3B261C" />
            <stop offset="58%" stopColor="#8F5129" />
            <stop offset="76%" stopColor="#D89246" />
            <stop offset="88%" stopColor="#F2B463" />
            <stop offset="100%" stopColor="#4A2E1E" />
          </linearGradient>
          <radialGradient id="sunGlow" cx="56%" cy="74%" r="48%">
            <stop offset="0%" stopColor="#FFF0CA" stopOpacity="0.88" />
            <stop offset="35%" stopColor="#F2B463" stopOpacity="0.52" />
            <stop offset="72%" stopColor="#B86A35" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#2E2019" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="outerBevel" x1="170" y1="20" x2="555" y2="520" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3A2D22" />
            <stop offset="45%" stopColor="#1B140F" />
            <stop offset="100%" stopColor="#120D0A" />
          </linearGradient>
          <linearGradient id="innerRim" x1="196" y1="42" x2="532" y2="498" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E6C999" stopOpacity="0.48" />
            <stop offset="38%" stopColor="#B86A35" stopOpacity="0.2" />
            <stop offset="78%" stopColor="#F2B463" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#3A2A1E" stopOpacity="0.15" />
          </linearGradient>
          <linearGradient id="bottomFade" x1="0" y1="340" x2="0" y2="580" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0D0A08" stopOpacity="0" />
            <stop offset="100%" stopColor="#0D0A08" stopOpacity="0.96" />
          </linearGradient>
        </defs>

        {/* Outer sculpted bronze cabin wall bezel */}
        <rect
          x="164"
          y="12"
          width="400"
          height="516"
          rx="168"
          fill="url(#outerBevel)"
          stroke="#E8D6B3"
          strokeOpacity="0.14"
          strokeWidth="1.5"
        />

        {/* Twilight horizon inside clipped jet window */}
        <g clipPath="url(#cabinWindowClip)">
          <rect x="196" y="42" width="336" height="456" fill="url(#skyTwilight)" />
          <rect x="196" y="42" width="336" height="456" fill="url(#sunGlow)" />

          {/* Faint dusk cloud strata */}
          <path
            d="M180 356 Q268 332 356 352 T548 342 L548 418 L180 418 Z"
            fill="#2E2019"
            fillOpacity="0.46"
          />
          <path
            d="M180 390 Q282 368 386 386 T552 372 L552 460 L180 460 Z"
            fill="#231812"
            fillOpacity="0.62"
          />
          <path
            d="M180 426 Q312 406 430 424 T552 414 L552 512 L180 512 Z"
            fill="#140E0B"
            fillOpacity="0.82"
          />

          {/* Subtle golden horizon rim */}
          <ellipse
            cx="374"
            cy="354"
            rx="168"
            ry="10"
            fill="#FFE2A8"
            fillOpacity="0.22"
          />

          {/* Delicate diagonal cabin glass sheen */}
          <path
            d="M205 60 L330 42 L262 490 L196 490 Z"
            fill="#FFF2D6"
            fillOpacity="0.045"
          />
        </g>

        {/* Inner window bevel highlight */}
        <rect
          x="196"
          y="42"
          width="336"
          height="456"
          rx="142"
          stroke="url(#innerRim)"
          strokeWidth="2.5"
        />
        <rect
          x="182"
          y="28"
          width="364"
          height="484"
          rx="154"
          stroke="#E8D6B3"
          strokeOpacity="0.07"
          strokeWidth="1"
        />

        {/* Bottom espresso fade for seamless blend */}
        <rect x="0" y="340" width="640" height="240" fill="url(#bottomFade)" />
      </svg>
    </div>
  );
}
