"use client";

import React, { useState } from "react";

/**
 * Full-bleed hero backdrop layering AI-generated twilight jet cabin window photography
 * with slow Ken Burns drift and warm espresso vignette masks (with SVG fallback).
 */
export function CabinWindowBackdrop() {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute -top-10 -left-4 -right-4 sm:-left-6 sm:-right-6 lg:-left-8 lg:-right-8 -bottom-10 overflow-hidden"
      style={{
        maskImage:
          "linear-gradient(to bottom, transparent 0%, black 12%, black 72%, transparent 100%)",
        WebkitMaskImage:
          "linear-gradient(to bottom, transparent 0%, black 12%, black 72%, transparent 100%)",
      }}
    >
      {!imgFailed ? (
        <img
          src="/images/hero-cabin-window.jpg"
          alt=""
          loading="eager"
          decoding="async"
          fetchPriority="high"
          onError={() => setImgFailed(true)}
          className="anim-kenburns absolute inset-0 w-full h-full object-cover object-right opacity-55"
        />
      ) : (
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 60% 70% at 78% 45%, rgba(242,180,99,0.28), rgba(143,81,41,0.14) 45%, transparent 72%)",
          }}
        />
      )}

      {/* Smooth warm espresso vignette masks blending left & edges seamlessly */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, #0D0A08 0%, rgba(13,10,8,0.88) 38%, rgba(13,10,8,0.38) 72%, rgba(13,10,8,0.65) 100%)",
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(13,10,8,0.65) 0%, transparent 22%, transparent 70%, #0D0A08 100%)",
        }}
      />
    </div>
  );
}
