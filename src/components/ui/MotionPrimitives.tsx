"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePersonalization } from "@/components/providers/PersonalizationProvider";

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

/**
 * Scroll-triggered compositor-only fade-up reveal (runs once via IntersectionObserver).
 */
export function RevealOnScroll({
  children,
  className = "",
  delayMs = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (reduced) {
      setVisible(true);
      return;
    }
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [reduced]);

  return (
    <div
      ref={ref}
      style={
        reduced
          ? undefined
          : {
              transitionProperty: "opacity, transform",
              transitionDuration: "380ms",
              transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
              transitionDelay: `${delayMs}ms`,
              opacity: visible ? 1 : 0,
              transform: visible
                ? "translate3d(0, 0, 0)"
                : "translate3d(0, 14px, 0)",
            }
      }
      className={className}
    >
      {children}
    </div>
  );
}

/**
 * Restrained 3D pointer tilt (max ~3.25deg) updated directly via DOM ref + rAF.
 * Zero React re-renders on pointermove.
 */
export function TiltGlassCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const glareRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reduced) return;
    if (window.matchMedia("(pointer: coarse)").matches) return;
    const el = cardRef.current;
    if (!el) return;
    const clientX = e.clientX;
    const clientY = e.clientY;
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      const rect = el.getBoundingClientRect();
      const px = (clientX - rect.left) / Math.max(1, rect.width);
      const py = (clientY - rect.top) / Math.max(1, rect.height);
      const rotateY = (px - 0.5) * 6.5;
      const rotateX = (0.5 - py) * 6.5;
      el.style.transition = "transform 110ms ease-out";
      el.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`;
      const glare = glareRef.current;
      if (glare) {
        glare.style.opacity = "1";
        glare.style.background = `radial-gradient(360px circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(230,201,153,0.12), transparent 55%)`;
      }
      rafRef.current = null;
    });
  };

  const handleLeave = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const el = cardRef.current;
    if (el) {
      el.style.transition = "transform 380ms cubic-bezier(0.22, 1, 0.36, 1)";
      el.style.transform = "perspective(1000px) rotateX(0deg) rotateY(0deg)";
    }
    if (glareRef.current) {
      glareRef.current.style.opacity = "0";
    }
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={`relative overflow-hidden ${className}`}
    >
      <div
        ref={glareRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-200"
        style={{ opacity: 0 }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

/**
 * Smoked-espresso card with cursor-following champagne radial spotlight via DOM ref + rAF.
 * Zero React re-renders on pointermove.
 */
export function SpotlightCard({
  children,
  className = "",
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const spotRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const clientX = e.clientX;
    const clientY = e.clientY;
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      const rect = el.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const spot = spotRef.current;
      if (spot) {
        spot.style.opacity = "1";
        spot.style.background = `radial-gradient(240px circle at ${x.toFixed(0)}px ${y.toFixed(0)}px, rgba(230,201,153,0.11), transparent 65%)`;
      }
      rafRef.current = null;
    });
  };

  const handleLeave = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (spotRef.current) {
      spotRef.current.style.opacity = "0";
    }
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      onClick={onClick}
      className={`relative overflow-hidden ${className}`}
    >
      <div
        ref={spotRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-200"
        style={{ opacity: 0 }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

/**
 * Snappy 380ms ease-out count-up animation formatted in the active display currency (tabular-nums).
 */
export function AnimatedCurrency({
  value,
  sourceCurrency = "INR",
  className = "",
}: {
  value: number;
  sourceCurrency?: string;
  className?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const { formatRouteFare } = usePersonalization();
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(0);

  useEffect(() => {
    if (reduced || !Number.isFinite(value)) {
      setDisplay(value);
      prevRef.current = value;
      return;
    }
    const startVal = prevRef.current || Math.max(0, value * 0.72);
    const startTs = performance.now();
    const duration = 380;
    let rafId = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTs) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = startVal + (value - startVal) * eased;
      setDisplay(Math.round(current));
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = value;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, reduced]);

  return (
    <span className={`tabular-nums ${className}`}>
      {formatRouteFare(Math.round(display), sourceCurrency)}
    </span>
  );
}

/**
 * Snappy 380ms integer count-up animation for telemetry stats.
 */
export function AnimatedCounter({
  value,
  className = "",
}: {
  value: number;
  className?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (reduced || !Number.isFinite(value)) {
      setDisplay(value);
      return;
    }
    const startTs = performance.now();
    const duration = 380;
    let rafId = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTs) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(value * eased));
      if (t < 1) rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, reduced]);

  return <span className={`tabular-nums ${className}`}>{display}</span>;
}

/**
 * Thin 1.5px brushed champagne-gold scroll progress bar pinned under TopNavbar.
 * Pure DOM ref + rAF + transform: scaleX(...) — ZERO React re-renders on scroll.
 */
export function ScrollProgressBar() {
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let rafId: number | null = null;

    const applyProgress = () => {
      const el = barRef.current;
      if (el) {
        const max =
          document.documentElement.scrollHeight - window.innerHeight;
        const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
        el.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }
      rafId = null;
    };

    const schedule = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(applyProgress);
      }
    };

    applyProgress();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="absolute bottom-0 left-0 right-0 z-40 h-[1.5px] pointer-events-none bg-transparent"
    >
      <div
        ref={barRef}
        className="h-full w-full origin-left"
        style={{
          transform: "scaleX(0)",
          background: "linear-gradient(90deg, #D4AE6A 0%, #F3E1BF 100%)",
          boxShadow: "0 0 6px rgba(230,201,153,0.45)",
          willChange: "transform",
        }}
      />
    </div>
  );
}
