"use client";

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";

interface DateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function parseYmd(value: string): DateParts | null {
  const m = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  // Verify valid calendar date in local time (zero UTC shifts)
  const check = new Date(year, month - 1, day);
  if (
    check.getFullYear() !== year ||
    check.getMonth() !== month - 1 ||
    check.getDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

function formatYmd(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function getLocalToday(): DateParts {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  };
}

function addLocalDays(base: DateParts, days: number): DateParts {
  const d = new Date(base.year, base.month - 1, base.day + days);
  return {
    year: d.getFullYear(),
    month: d.getMonth() + 1,
    day: d.getDate(),
  };
}

function formatReadableDate(ymd: string): string {
  const parts = parseYmd(ymd);
  if (!parts) return "";
  return `${parts.day} ${SHORT_MONTHS[parts.month - 1]} ${parts.year}`;
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function firstWeekdayOfMonth(year: number, month: number): number {
  return new Date(year, month - 1, 1).getDay();
}

export interface DatePickerProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  minDate?: string;
  optional?: boolean;
  highlightedDates?: string[];
  align?: "left" | "right";
  id?: string;
  error?: string;
}

export function DatePicker({
  value,
  onChange,
  label,
  placeholder,
  minDate,
  optional = false,
  highlightedDates = [],
  align = "left",
  id,
  error,
}: DatePickerProps) {
  const generatedId = useId();
  const triggerId = id ?? generatedId;

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 296,
  });

  const todayParts = useMemo(() => getLocalToday(), []);
  const todayYmd = formatYmd(todayParts.year, todayParts.month, todayParts.day);
  const effectiveMinYmd = minDate && parseYmd(minDate) ? minDate : todayYmd;
  const minParts = useMemo(
    () => parseYmd(effectiveMinYmd) ?? todayParts,
    [effectiveMinYmd, todayParts]
  );

  const [viewYear, setViewYear] = useState(todayParts.year);
  const [viewMonth, setViewMonth] = useState(todayParts.month);

  const highlightSet = useMemo(() => {
    const s = new Set<string>();
    for (const d of highlightedDates) {
      const clean = d.trim().slice(0, 10);
      if (parseYmd(clean)) s.add(clean);
    }
    return s;
  }, [highlightedDates]);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Re-sync visible month when opening popover
  const openPopover = () => {
    const target =
      parseYmd(value) ??
      (highlightedDates.length > 0 ? parseYmd(highlightedDates[0]) : null) ??
      minParts;
    setViewYear(target.year);
    setViewMonth(target.month);
    setOpen(true);
  };

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const popWidth = Math.min(296, vw - 32);
    const estHeight = 356;

    let left = align === "right" ? rect.right - popWidth : rect.left;
    left = Math.max(16, Math.min(left, vw - popWidth - 16));

    const spaceBelow = vh - rect.bottom;
    const openUp = spaceBelow < estHeight && rect.top > estHeight * 0.7;
    let top = openUp ? rect.top - estHeight - 8 : rect.bottom + 8;
    top = Math.max(16, Math.min(top, vh - estHeight - 16));

    setPos({ top, left, width: popWidth });
  }, [align]);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const onResize = () => updatePosition();
    const onScroll = () => updatePosition();
    const onPointerDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t)) return;
      if (popoverRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, true);
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll, true);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open, updatePosition]);

  const canGoPrev =
    viewYear > minParts.year ||
    (viewYear === minParts.year && viewMonth > minParts.month);

  const goPrevMonth = () => {
    if (!canGoPrev) return;
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const totalDays = daysInMonth(viewYear, viewMonth);
  const startOffset = firstWeekdayOfMonth(viewYear, viewMonth);
  const monthPrefix = `${viewYear}-${pad2(viewMonth)}-`;

  const hasHighlightInView = useMemo(() => {
    for (const d of highlightSet) {
      if (d.startsWith(monthPrefix)) return true;
    }
    return false;
  }, [highlightSet, monthPrefix]);

  const todayDisabled = todayYmd < effectiveMinYmd;
  const quickPickParts = todayDisabled ? addLocalDays(minParts, 7) : todayParts;
  const quickPickYmd = formatYmd(
    quickPickParts.year,
    quickPickParts.month,
    quickPickParts.day
  );
  const quickPickLabel = todayDisabled ? "Next week" : "Today";

  const readable = formatReadableDate(value);
  const emptyText = placeholder ?? (optional ? "Any date" : "Select date");

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange("");
    setOpen(false);
  };

  return (
    <div className="relative w-full">
      {label && (
        <label
          htmlFor={triggerId}
          className="block text-[11px] font-medium text-[#A89C8E] mb-1.5 leading-none"
        >
          {label}
        </label>
      )}

      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : openPopover())}
        className={`w-full min-h-[46px] h-[46px] flex items-center justify-between gap-2 rounded-xl border bg-[#15100C] px-3.5 text-left transition-colors focus-visible:outline-none focus-visible:border-[#E6C999]/60 focus-visible:ring-2 focus-visible:ring-[#E6C999]/20 ${
          open
            ? "border-[#E6C999]/55 ring-2 ring-[#E6C999]/18"
            : "border-[#E6C999]/[0.18] hover:border-[#E6C999]/35"
        }`}
      >
        <span
          className={`truncate text-xs sm:text-[13px] font-medium tabular-nums ${
            readable ? "text-[#F6F1E9]" : "text-[#A89C8E]"
          }`}
        >
          {readable || emptyText}
        </span>

        <span className="flex items-center gap-1.5 shrink-0">
          {optional && value && (
            <span
              role="button"
              tabIndex={-1}
              aria-label="Clear date"
              onClick={handleClear}
              className="rounded-full p-0.5 text-[#74685C] hover:bg-[#221B15] hover:text-[#F6F1E9] transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <Calendar className="h-4 w-4 text-[#E6C999]" />
        </span>
      </button>

      {error && <p className="mt-1 text-[11px] text-[#F07167]">{error}</p>}

      {mounted &&
        open &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Choose departure date"
            style={{
              position: "fixed",
              top: `${pos.top}px`,
              left: `${pos.left}px`,
              width: `${pos.width}px`,
            }}
            className="z-[80] max-w-[calc(100vw-2rem)] rounded-2xl border border-[#E6C999]/20 bg-[#140F0B] p-4 shadow-[0_28px_72px_rgba(0,0,0,0.88)] select-none"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 pb-3">
              <button
                type="button"
                onClick={goPrevMonth}
                disabled={!canGoPrev}
                aria-label="Previous month"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E6C999]/[0.14] bg-[#1A1410] text-[#F6F1E9] hover:border-[#E6C999]/40 hover:bg-[#261E18] disabled:opacity-30 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:border-[#E6C999]/60"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div className="text-sm font-semibold text-[#F6F1E9]">
                {MONTH_NAMES[viewMonth - 1]} {viewYear}
              </div>

              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Next month"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E6C999]/[0.14] bg-[#1A1410] text-[#F6F1E9] hover:border-[#E6C999]/40 hover:bg-[#261E18] transition-colors focus-visible:outline-none focus-visible:border-[#E6C999]/60"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Weekdays */}
            <div className="grid grid-cols-7 gap-1 pb-1.5">
              {WEEKDAYS.map((wd) => (
                <div
                  key={wd}
                  className="text-center text-[11px] font-medium uppercase text-[#A89C8E]"
                >
                  {wd}
                </div>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: startOffset }).map((_, i) => (
                <div key={`pad-${i}`} className="h-9" />
              ))}

              {Array.from({ length: totalDays }).map((_, i) => {
                const day = i + 1;
                const ymd = formatYmd(viewYear, viewMonth, day);
                const disabled = ymd < effectiveMinYmd;
                const isToday = ymd === todayYmd;
                const isSelected = ymd === value;
                const isHighlighted = highlightSet.has(ymd);

                return (
                  <button
                    key={ymd}
                    type="button"
                    disabled={disabled}
                    aria-label={`${day} ${MONTH_NAMES[viewMonth - 1]} ${viewYear}${isHighlighted ? ", tracked" : ""}`}
                    aria-pressed={isSelected}
                    onClick={() => {
                      onChange(ymd);
                      setOpen(false);
                    }}
                    className={`relative flex h-9 w-full flex-col items-center justify-center rounded-lg text-xs tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6C999]/40 ${
                      disabled
                        ? "opacity-25 cursor-not-allowed text-[#A89C8E]"
                        : isSelected
                          ? "bg-[#E6C999] text-[#0D0A08] font-semibold"
                          : isToday
                            ? "border border-[#E6C999]/40 text-[#F6F1E9] hover:bg-[#E6C999]/15"
                            : "text-[#F6F1E9] hover:bg-[#E6C999]/15 hover:text-[#F6F1E9]"
                    }`}
                  >
                    <span className="leading-none">{day}</span>
                    {isHighlighted && (
                      <span
                        className={`mt-0.5 h-1 w-1 rounded-full ${
                          isSelected ? "bg-[#0D0A08]" : "bg-emerald-400"
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Subtle legend shown only when tracked dates exist in visible month */}
            {hasHighlightInView && (
              <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[#A89C8E]">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span>Tracked</span>
              </div>
            )}

            {/* Footer */}
            <div className="mt-3 pt-2.5 border-t border-[#E6C999]/[0.10] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  onChange(quickPickYmd);
                  setOpen(false);
                }}
                className="text-xs font-medium text-[#E6C999] hover:text-[#F6F1E9] transition-colors focus-visible:outline-none focus-visible:underline"
              >
                {quickPickLabel}
              </button>

              {optional && (
                <button
                  type="button"
                  onClick={() => {
                    onChange("");
                    setOpen(false);
                  }}
                  className="text-xs font-medium text-[#A89C8E] hover:text-[#F6F1E9] transition-colors focus-visible:outline-none focus-visible:underline"
                >
                  Clear
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
