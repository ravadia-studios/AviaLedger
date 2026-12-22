"use client";

import React, { useEffect, useRef } from "react";
import * as echarts from "echarts";
import type { HeatmapCell } from "@/lib/types";
import { formatCompactInr } from "@/lib/format";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HOURS = Array.from({ length: 24 }, (_, h) =>
  `${String(h).padStart(2, "0")}:00`
);

export function VolatilityHeatmap({ cells }: { cells: HeatmapCell[] }) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = echarts.init(el, undefined, { renderer: "canvas" });

    const data: Array<[number, number, number | string]> = cells.map((cell) => [
      cell.hourIst,
      cell.dayIndex,
      cell.pctDeviation === null ? "-" : cell.pctDeviation,
    ]);

    const lookup = new Map<string, HeatmapCell>();
    for (const c of cells) {
      lookup.set(`${c.hourIst}-${c.dayIndex}`, c);
    }

    const option: echarts.EChartsOption = {
      animation: false,
      backgroundColor: "transparent",
      grid: {
        top: 12,
        right: 14,
        bottom: 52,
        left: 42,
      },
      tooltip: {
        position: "top",
        backgroundColor: "rgba(14, 16, 22, 0.96)",
        borderColor: "rgba(255, 255, 255, 0.14)",
        borderWidth: 1,
        padding: [8, 10],
        textStyle: {
          color: "#F4F5F7",
          fontSize: 11,
          fontFamily: "Inter, system-ui, sans-serif",
        },
        formatter: (params: unknown) => {
          const item = params as { value?: [number, number, number | string] };
          const val = item?.value;
          if (!val) return "";
          const hour = val[0];
          const day = val[1];
          const cell = lookup.get(`${hour}-${day}`);
          if (!cell || cell.pctDeviation === null || cell.avgPriceInr === null) {
            return `<div style="font-family:JetBrains Mono,ui-monospace,monospace;font-size:10px;color:#A1A1AA;">
              ${DAYS[day]} ${HOURS[hour]} IST<br/>No poll intervals
            </div>`;
          }
          const sign = cell.pctDeviation > 0 ? "+" : "";
          const color =
            cell.pctDeviation <= -5
              ? "#10B981"
              : cell.pctDeviation >= 5
                ? "#EF4444"
                : "#E4E4E7";
          return `
            <div style="font-family:JetBrains Mono,ui-monospace,monospace;font-size:11px;">
              <div style="color:#A1A1AA;font-size:10px;">${DAYS[day]} · ${HOURS[hour]} IST</div>
              <div style="margin-top:3px;color:${color};font-weight:600;">
                ${sign}${cell.pctDeviation.toFixed(1)}% vs median
              </div>
              <div style="margin-top:2px;color:#D4D4D8;font-size:10px;">
                Avg ${formatCompactInr(cell.avgPriceInr)} · n=${cell.sampleCount}
              </div>
            </div>
          `;
        },
      },
      xAxis: {
        type: "category",
        data: HOURS,
        splitArea: { show: false },
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.08)" } },
        axisTick: { show: false },
        axisLabel: {
          color: "#71717A",
          fontSize: 9,
          interval: 3,
          fontFamily: "JetBrains Mono, ui-monospace, monospace",
        },
      },
      yAxis: {
        type: "category",
        data: DAYS,
        inverse: true,
        splitArea: { show: false },
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.08)" } },
        axisTick: { show: false },
        axisLabel: {
          color: "#A1A1AA",
          fontSize: 10,
          fontFamily: "JetBrains Mono, ui-monospace, monospace",
        },
      },
      visualMap: {
        min: -35,
        max: 35,
        orient: "horizontal",
        left: "center",
        bottom: 6,
        itemWidth: 10,
        itemHeight: 130,
        text: ["+35%", "-35%"],
        textStyle: {
          color: "#71717A",
          fontSize: 10,
          fontFamily: "JetBrains Mono, ui-monospace, monospace",
        },
        inRange: {
          color: [
            "#10B981",
            "#134E4A",
            "#1C202A",
            "#78350F",
            "#EF4444",
          ],
        },
      },
      series: [
        {
          name: "Volatility %",
          type: "heatmap",
          data,
          itemStyle: {
            borderColor: "#08090C",
            borderWidth: 2,
            borderRadius: 2,
          },
          emphasis: {
            itemStyle: {
              borderColor: "#00B8EE",
              borderWidth: 1.5,
            },
          },
        },
      ],
    };

    chart.setOption(option);

    const observer = new ResizeObserver(() => {
      chart.resize();
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      chart.dispose();
    };
  }, [cells]);

  return (
    <div
      ref={containerRef}
      className="w-full h-[270px]"
      aria-label="24 by 7 volatility heatmap in IST"
    />
  );
}
