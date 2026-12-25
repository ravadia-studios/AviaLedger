"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { MapPin, X } from "lucide-react";
import {
  getAirportByCode,
  resolveAirportCode,
  searchAirports,
  type AirportEntry,
} from "@/lib/airports";

interface AirportComboboxProps {
  id?: string;
  label?: string;
  value: string;
  onChange: (code: string) => void;
  placeholder?: string;
  region?: string;
  error?: string;
  compact?: boolean;
  className?: string;
}

function formatSelected(code: string): string {
  const clean = code.trim().toUpperCase();
  if (!clean) return "";
  const airport = getAirportByCode(clean);
  return airport ? `${airport.city} (${airport.code})` : clean;
}

export function AirportCombobox({
  id,
  label,
  value,
  onChange,
  placeholder = "City or airport (e.g. Ranchi)",
  region,
  error,
  compact = false,
  className = "",
}: AirportComboboxProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const listId = `${inputId}-listbox`;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [open, setOpen] = useState(false);
  const [typing, setTyping] = useState(false);
  const [inputValue, setInputValue] = useState(() => formatSelected(value));
  const [activeIdx, setActiveIdx] = useState(0);

  // Sync display text when parent changes value (e.g. swap button, prefill, region change)
  useEffect(() => {
    if (!typing) {
      setInputValue(formatSelected(value));
    }
  }, [value, typing]);

  const queryForSearch = typing ? inputValue : "";
  const results = useMemo<AirportEntry[]>(
    () => searchAirports(queryForSearch, region, 7),
    [queryForSearch, region]
  );

  useEffect(() => {
    setActiveIdx(0);
  }, [queryForSearch]);

  const commitBestMatch = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      onChange("");
      setInputValue("");
      setTyping(false);
      return;
    }
    const resolved = resolveAirportCode(trimmed, region);
    if (resolved) {
      onChange(resolved.code);
      setInputValue(`${resolved.city} (${resolved.code})`);
    } else if (value) {
      setInputValue(formatSelected(value));
    }
    setTyping(false);
  };

  const selectAirport = (airport: AirportEntry) => {
    onChange(airport.code);
    setInputValue(`${airport.city} (${airport.code})`);
    setTyping(false);
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        if (typing) {
          commitBestMatch(inputValue);
        }
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  });

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setActiveIdx((prev) =>
        results.length ? (prev + 1) % results.length : 0
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setActiveIdx((prev) =>
        results.length ? (prev - 1 + results.length) % results.length : 0
      );
    } else if (e.key === "Enter") {
      if (open && results[activeIdx]) {
        e.preventDefault();
        selectAirport(results[activeIdx]);
      } else if (typing && inputValue.trim()) {
        e.preventDefault();
        commitBestMatch(inputValue);
        setOpen(false);
      }
    } else if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        setOpen(false);
        setTyping(false);
        setInputValue(formatSelected(value));
      }
    } else if (e.key === "Tab" && typing) {
      commitBestMatch(inputValue);
      setOpen(false);
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    onChange("");
    setInputValue("");
    setTyping(true);
    setOpen(true);
    inputRef.current?.focus();
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-[11px] font-medium text-[#A89C8E] mb-1.5 leading-none"
        >
          {label}
        </label>
      )}

      <div className="relative">
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          value={inputValue}
          onFocus={() => {
            setOpen(true);
            if (value && !typing) {
              inputRef.current?.select();
            }
          }}
          onChange={(e) => {
            setTyping(true);
            setInputValue(e.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={`w-full rounded-xl border border-[#E6C999]/[0.18] bg-[#15100C] text-[#F6F1E9] placeholder:text-[#74685C] focus:border-[#E6C999]/55 focus:outline-none focus:ring-2 focus:ring-[#E6C999]/18 transition-colors ${
            compact
              ? "h-11 pl-3 pr-8 text-xs sm:text-[13px] font-medium"
              : "h-11 pl-3.5 pr-9 text-sm font-medium"
          }`}
        />

        {(inputValue || value) && (
          <button
            type="button"
            onClick={handleClear}
            aria-label={`Clear ${label ?? "airport"}`}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#74685C] hover:bg-[#221B15] hover:text-[#F6F1E9] transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-[70] mt-2 min-w-[260px] rounded-2xl border border-[#E6C999]/22 bg-[#15100C] shadow-[0_24px_64px_rgba(0,0,0,0.88)] overflow-hidden"
        >
          {!typing && (
            <div className="px-3.5 pt-2.5 pb-1 text-[10px] font-medium uppercase tracking-[0.08em] text-[#74685C]">
              Popular Airports
            </div>
          )}

          {results.length === 0 ? (
            <div className="px-4 py-5 text-center text-xs text-[#A89C8E]">
              No matching airports found. Try a nearby major city.
            </div>
          ) : (
            <div className="max-h-[280px] overflow-y-auto p-1.5 space-y-0.5">
              {results.map((airport, idx) => {
                const isActive = idx === activeIdx;
                const isSelected = airport.code === value;
                return (
                  <button
                    key={airport.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      selectAirport(airport);
                    }}
                    className={`w-full min-h-[46px] flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                      isActive
                        ? "bg-[#2B221A] border border-[#E6C999]/22"
                        : "border border-transparent hover:bg-[#221B15]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <MapPin className="h-3.5 w-3.5 text-[#E6C999]/80 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs sm:text-[13px] font-semibold text-[#F6F1E9] truncate">
                          {airport.city}, {airport.country}
                        </div>
                        <div className="text-[11px] text-[#A89C8E] truncate">
                          {airport.name}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md border border-[#E6C999]/30 bg-[#E6C999]/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#E6C999]">
                      {airport.code}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {error && (
        <p className="mt-1 text-[11px] text-[#F07167]">{error}</p>
      )}
    </div>
  );
}
