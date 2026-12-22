"use client";

import React from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  AlertTriangle,
  Clock,
  Minus,
} from "lucide-react";
import type { AnomalyType, PollStatus, StopsBucket } from "@/lib/types";
import { formatSignedPct, formatStopsLabel } from "@/lib/format";

export function SignalBadge({ type }: { type: AnomalyType }) {
  switch (type) {
    case "ERROR_FARE":
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#10B981]/35 bg-[#10B981]/15 px-2 py-0.5 text-[11px] font-medium text-[#34D399] whitespace-nowrap">
          <ArrowDownRight className="h-3 w-3 shrink-0" />
          Error Fare
        </span>
      );
    case "GENUINE_DROP":
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#10B981]/30 bg-[#10B981]/10 px-2 py-0.5 text-[11px] font-medium text-[#10B981] whitespace-nowrap">
          <ArrowDownRight className="h-3 w-3 shrink-0" />
          Verified Drop
        </span>
      );
    case "PEAK_SURGE":
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#EF4444]/30 bg-[#EF4444]/10 px-2 py-0.5 text-[11px] font-medium text-[#EF4444] whitespace-nowrap">
          <ArrowUpRight className="h-3 w-3 shrink-0" />
          Peak Surge
        </span>
      );
    case "ADVANCE_ESCALATION":
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-2 py-0.5 text-[11px] font-medium text-[#F59E0B] whitespace-nowrap">
          <AlertTriangle className="h-3 w-3 shrink-0" />
          Fence Step-Up
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[11px] font-medium text-zinc-400 whitespace-nowrap">
          <Minus className="h-3 w-3 shrink-0" />
          Normal Band
        </span>
      );
  }
}

export function DeviationPill({ pct }: { pct: number }) {
  if (pct <= -10) {
    return (
      <span className="inline-flex items-center rounded-md border border-[#10B981]/30 bg-[#10B981]/10 px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[#10B981] whitespace-nowrap">
        {formatSignedPct(pct)}
      </span>
    );
  }
  if (pct >= 10) {
    return (
      <span className="inline-flex items-center rounded-md border border-[#EF4444]/30 bg-[#EF4444]/10 px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[#EF4444] whitespace-nowrap">
        {formatSignedPct(pct)}
      </span>
    );
  }
  if (pct > 3) {
    return (
      <span className="inline-flex items-center rounded-md border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[#F59E0B] whitespace-nowrap">
        {formatSignedPct(pct)}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-zinc-300 whitespace-nowrap">
      {formatSignedPct(pct)}
    </span>
  );
}

export function StopsBadge({ stopsBucket }: { stopsBucket: StopsBucket }) {
  return (
    <span className="inline-flex items-center rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[11px] font-medium text-zinc-300 whitespace-nowrap">
      {formatStopsLabel(stopsBucket)}
    </span>
  );
}

export function StatusBadge({ status }: { status: PollStatus }) {
  switch (status) {
    case "OK":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-[#10B981]/30 bg-[#10B981]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[#10B981] whitespace-nowrap">
          <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
          OK
        </span>
      );
    case "HTTP_429":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[#F59E0B] whitespace-nowrap">
          <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
          HTTP_429
        </span>
      );
    case "TIMEOUT":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-[#EF4444]/30 bg-[#EF4444]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[#EF4444] whitespace-nowrap">
          <Clock className="h-3 w-3" />
          TIMEOUT
        </span>
      );
    case "GRPC_13":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-[#EF4444]/30 bg-[#EF4444]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[#EF4444] whitespace-nowrap">
          <span className="h-1.5 w-1.5 rounded-full bg-[#EF4444]" />
          GRPC_13
        </span>
      );
    case "EMPTY_PARSE":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.12] bg-white/[0.05] px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-300 whitespace-nowrap">
          <span className="h-1.5 w-1.5 rounded-full bg-zinc-400" />
          EMPTY_PARSE
        </span>
      );
  }
}

export function KpiCard({
  label,
  value,
  subtext,
  accentColor,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  subtext?: React.ReactNode;
  accentColor?: "cyan" | "emerald" | "amber" | "red" | "neutral";
  icon?: React.ReactNode;
}) {
  const accentMap = {
    cyan: "text-[#00B8EE]",
    emerald: "text-[#10B981]",
    amber: "text-[#F59E0B]",
    red: "text-[#EF4444]",
    neutral: "text-zinc-100",
  };
  const valueClass = accentColor ? accentMap[accentColor] : accentMap.neutral;

  return (
    <div className="glass-panel rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-2 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-zinc-400 truncate">
          {label}
        </span>
        {icon ? <span className="text-zinc-500 shrink-0">{icon}</span> : null}
      </div>
      <div className={`font-mono text-2xl font-semibold tabular-nums tracking-tight ${valueClass}`}>
        {value}
      </div>
      {subtext ? (
        <div className="text-xs text-zinc-400 truncate">{subtext}</div>
      ) : null}
    </div>
  );
}

/**
 * Lightweight inline SVG mini-sparkline rendered without extra chart overhead.
 */
export function Sparkline({
  data,
  width = 108,
  height = 28,
  positive = false,
}: {
  data: number[];
  width?: number;
  height?: number;
  positive?: boolean;
}) {
  if (!data || data.length < 2) {
    return (
      <div
        style={{ width, height }}
        className="flex items-center justify-center text-[10px] text-zinc-600 font-mono"
      >
        —
      </div>
    );
  }

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = Math.max(1, max - min);
  const padX = 2;
  const padY = 3;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const coords = data.map((val, idx) => {
    const x = padX + (idx / (data.length - 1)) * innerW;
    const y = padY + (1 - (val - min) / range) * innerH;
    return { x, y };
  });

  // Build step-line path matching SCD-2 fare step changes
  const pathParts: string[] = [`M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`];
  for (let i = 1; i < coords.length; i += 1) {
    pathParts.push(`H ${coords[i].x.toFixed(1)} V ${coords[i].y.toFixed(1)}`);
  }
  const strokePath = pathParts.join(" ");
  const strokeColor = positive ? "#10B981" : "#00B8EE";
  const last = coords[coords.length - 1];

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="overflow-visible shrink-0"
      aria-hidden="true"
    >
      <path
        d={strokePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={0.9}
      />
      <circle cx={last.x} cy={last.y} r={2.2} fill={strokeColor} />
    </svg>
  );
}
