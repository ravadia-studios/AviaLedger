"use client";

import React, { useEffect, useRef } from "react";
import * as echarts from "echarts";
import type { AnomalyEvent, PriceInterval, TrackedRoute } from "@/lib/types";
import { formatCompactInr, formatIstDateTime } from "@/lib/format";

interface PriceStepChartProps {
  route: TrackedRoute;
  intervals: PriceInterval[];
  anomalies: AnomalyEvent[];
  referenceNowIso: string;
}

export function PriceStepChart({
  route,
  intervals,
  anomalies,
  referenceNowIso,
}: PriceStepChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || intervals.length === 0) return;

    const chart = echarts.init(el, undefined, { renderer: "canvas" });

    const sorted = [...intervals].sort(
      (a, b) =>
        new Date(a.validFrom).getTime() - new Date(b.validFrom).getTime()
    );

    const anomalyByIntervalId = new Map<string, AnomalyEvent>();
    for (const evt of anomalies) {
      anomalyByIntervalId.set(evt.intervalId, evt);
    }

    const xLabels = sorted.map((iv) => formatIstDateTime(iv.validFrom));
    const stepValues = sorted.map((iv) => iv.priceInr);

    // Extend final active interval to referenceNowIso so step-end flatline renders cleanly
    const lastIv = sorted[sorted.length - 1];
    xLabels.push(`${formatIstDateTime(referenceNowIso)}`);
    stepValues.push(lastIv.priceInr);

    const lowBand = xLabels.map(() => route.slot5LowInr);
    const bandSpan = xLabels.map(
      () => Math.max(0, route.slot5HighInr - route.slot5LowInr)
    );

    const dropPoints: Array<{
      name: string;
      coord: [number, number];
      value: number;
      itemStyle: { color: string; borderColor: string; borderWidth: number };
    }> = [];

    const surgePoints: Array<{
      name: string;
      coord: [number, number];
      value: number;
      itemStyle: { color: string; borderColor: string; borderWidth: number };
    }> = [];

    const fenceLines: Array<{
      xAxis: number;
      name: string;
      lineStyle: { color: string; type: "dashed"; width: number; opacity: number };
      label: {
        formatter: string;
        color: string;
        fontSize: number;
        fontFamily: string;
        backgroundColor: string;
        borderColor: string;
        borderWidth: number;
        borderRadius: number;
        padding: number[];
      };
    }> = [];

    const seenFences = new Set<number>();
    const fenceTargets = [21, 14, 7];

    for (let i = 0; i < sorted.length; i += 1) {
      const iv = sorted[i];
      const evt = anomalyByIntervalId.get(iv.intervalId);

      if (evt) {
        if (evt.type === "ERROR_FARE" || evt.type === "GENUINE_DROP") {
          dropPoints.push({
            name: evt.type === "ERROR_FARE" ? "Error Fare" : "Verified Drop",
            coord: [i, iv.priceInr],
            value: iv.priceInr,
            itemStyle: {
              color: "#10B981",
              borderColor: "#08090C",
              borderWidth: 1.5,
            },
          });
        } else if (evt.type === "PEAK_SURGE") {
          surgePoints.push({
            name: "Peak Surge",
            coord: [i, iv.priceInr],
            value: iv.priceInr,
            itemStyle: {
              color: "#EF4444",
              borderColor: "#08090C",
              borderWidth: 1.5,
            },
          });
        }
      }

      if (i > 0) {
        const prevDays = sorted[i - 1].daysToDepart;
        for (const fence of fenceTargets) {
          if (
            !seenFences.has(fence) &&
            prevDays > fence &&
            iv.daysToDepart <= fence
          ) {
            seenFences.add(fence);
            fenceLines.push({
              xAxis: i,
              name: `${fence}d fence`,
              lineStyle: {
                color: "#F59E0B",
                type: "dashed",
                width: 1,
                opacity: 0.75,
              },
              label: {
                formatter: `${fence}d out`,
                color: "#F59E0B",
                fontSize: 10,
                fontFamily: "JetBrains Mono, ui-monospace, monospace",
                backgroundColor: "rgba(18,20,26,0.92)",
                borderColor: "rgba(245,158,11,0.35)",
                borderWidth: 1,
                borderRadius: 4,
                padding: [2, 5],
              },
            });
          }
        }
      }
    }

    const minVal = Math.min(...stepValues, route.slot5LowInr);
    const maxVal = Math.max(...stepValues, route.slot5HighInr);
    const yPad = Math.round((maxVal - minVal) * 0.14);

    const option: echarts.EChartsOption = {
      animation: true,
      animationDuration: 450,
      backgroundColor: "transparent",
      grid: {
        top: 38,
        right: 22,
        bottom: 72,
        left: 68,
      },
      tooltip: {
        trigger: "axis",
        backgroundColor: "rgba(14, 16, 22, 0.96)",
        borderColor: "rgba(255, 255, 255, 0.14)",
        borderWidth: 1,
        padding: [10, 12],
        textStyle: {
          color: "#F4F5F7",
          fontFamily: "Inter, system-ui, sans-serif",
          fontSize: 12,
        },
        axisPointer: {
          type: "cross",
          lineStyle: {
            color: "#00B8EE",
            width: 1,
            type: "dashed",
            opacity: 0.7,
          },
          crossStyle: {
            color: "rgba(0,184,238,0.45)",
          },
          label: {
            backgroundColor: "#12141A",
            borderColor: "rgba(255,255,255,0.16)",
            borderWidth: 1,
            color: "#E4E4E7",
            fontFamily: "JetBrains Mono, ui-monospace, monospace",
            fontSize: 10,
          },
        },
        formatter: (params: unknown) => {
          const arr = Array.isArray(params) ? params : [];
          const first = arr[0] as { dataIndex?: number } | undefined;
          const idx = first?.dataIndex ?? 0;
          const clampedIdx = Math.min(idx, sorted.length - 1);
          const iv = sorted[clampedIdx];
          const evt = anomalyByIntervalId.get(iv.intervalId);
          const pctVsTypical =
            route.slot5TypicalInr > 0
              ? ((iv.priceInr - route.slot5TypicalInr) / route.slot5TypicalInr) *
                100
              : 0;
          const pctColor =
            pctVsTypical <= -10
              ? "#10B981"
              : pctVsTypical >= 10
                ? "#EF4444"
                : "#A1A1AA";
          const pctSign = pctVsTypical > 0 ? "+" : "";

          const evtLine = evt
            ? `<div style="margin-top:6px;padding-top:6px;border-top:1px solid rgba(255,255,255,0.08);font-size:11px;color:${
                evt.type === "PEAK_SURGE"
                  ? "#EF4444"
                  : evt.type === "ADVANCE_ESCALATION"
                    ? "#F59E0B"
                    : "#10B981"
              };font-family:JetBrains Mono,ui-monospace,monospace;">
                ${evt.type.replace("_", " ")} · M=${evt.modifiedZScore.toFixed(2)}
              </div>`
            : "";

          return `
            <div style="min-width:190px">
              <div style="font-size:10px;color:#A1A1AA;font-family:JetBrains Mono,ui-monospace,monospace;">
                ${formatIstDateTime(iv.validFrom)}
              </div>
              <div style="margin-top:4px;display:flex;align-items:baseline;justify-content:space-between;gap:12px;">
                <span style="font-size:16px;font-weight:600;color:#F4F5F7;font-family:JetBrains Mono,ui-monospace,monospace;">
                  ${formatCompactInr(iv.priceInr)}
                </span>
                <span style="font-size:11px;font-weight:500;color:${pctColor};font-family:JetBrains Mono,ui-monospace,monospace;">
                  ${pctSign}${pctVsTypical.toFixed(1)}% vs typ
                </span>
              </div>
              <div style="margin-top:4px;font-size:11px;color:#D4D4D8;">
                ${iv.airlineName} <span style="font-family:JetBrains Mono,ui-monospace,monospace;color:#A1A1AA;">${iv.flightNumbers}</span>
              </div>
              <div style="margin-top:2px;font-size:10px;color:#71717A;font-family:JetBrains Mono,ui-monospace,monospace;">
                D-${iv.daysToDepart} · ${iv.sourceLayer}
              </div>
              ${evtLine}
            </div>
          `;
        },
      },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: xLabels,
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.1)" } },
        axisTick: { show: false },
        axisLabel: {
          color: "#71717A",
          fontSize: 10,
          fontFamily: "JetBrains Mono, ui-monospace, monospace",
          hideOverlap: true,
          formatter: (val: string) => val.replace(" IST", ""),
        },
      },
      yAxis: {
        type: "value",
        min: Math.max(0, Math.floor((minVal - yPad) / 100) * 100),
        max: Math.ceil((maxVal + yPad) / 100) * 100,
        splitLine: {
          lineStyle: {
            color: "rgba(255,255,255,0.06)",
            type: "dashed",
          },
        },
        axisLabel: {
          color: "#71717A",
          fontSize: 10,
          fontFamily: "JetBrains Mono, ui-monospace, monospace",
          formatter: (val: number) => `₹${val.toLocaleString("en-IN")}`,
        },
      },
      dataZoom: [
        {
          type: "inside",
          start: 0,
          end: 100,
        },
        {
          type: "slider",
          height: 22,
          bottom: 14,
          borderColor: "rgba(255,255,255,0.08)",
          backgroundColor: "rgba(8,9,12,0.8)",
          fillerColor: "rgba(0,184,238,0.14)",
          handleStyle: {
            color: "#00B8EE",
            borderColor: "#08090C",
          },
          moveHandleStyle: {
            color: "rgba(255,255,255,0.22)",
          },
          dataBackground: {
            lineStyle: { color: "rgba(255,255,255,0.18)" },
            areaStyle: { color: "rgba(255,255,255,0.05)" },
          },
          selectedDataBackground: {
            lineStyle: { color: "#00B8EE" },
            areaStyle: { color: "rgba(0,184,238,0.12)" },
          },
          textStyle: {
            color: "#71717A",
            fontSize: 10,
            fontFamily: "JetBrains Mono, ui-monospace, monospace",
          },
        },
      ],
      series: [
        {
          name: "Slot-5 Low Base",
          type: "line",
          stack: "slot5-band",
          data: lowBand,
          symbol: "none",
          silent: true,
          lineStyle: { opacity: 0 },
          areaStyle: { opacity: 0 },
          tooltip: { show: false },
          z: 1,
        },
        {
          name: "Slot-5 Typical Band",
          type: "line",
          stack: "slot5-band",
          data: bandSpan,
          symbol: "none",
          silent: true,
          lineStyle: { opacity: 0 },
          areaStyle: {
            color: "rgba(161, 161, 170, 0.08)",
          },
          tooltip: { show: false },
          z: 1,
        },
        {
          name: "Best Fare (INR)",
          type: "line",
          step: "end",
          data: stepValues,
          showSymbol: false,
          symbol: "circle",
          symbolSize: 5,
          itemStyle: { color: "#00B8EE" },
          lineStyle: {
            color: "#00B8EE",
            width: 2,
          },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "rgba(0,184,238,0.14)" },
              { offset: 1, color: "rgba(0,184,238,0.0)" },
            ]),
          },
          z: 4,
          markPoint: {
            symbol: "circle",
            symbolSize: 9,
            label: { show: false },
            data: [...dropPoints, ...surgePoints],
          },
          markLine: {
            symbol: ["none", "none"],
            silent: true,
            data: fenceLines,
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
  }, [route, intervals, anomalies, referenceNowIso]);

  return (
    <div
      ref={containerRef}
      className="w-full h-[340px] sm:h-[380px]"
      aria-label={`Intraday fare step-line chart for ${route.origin} to ${route.destination}`}
    />
  );
}
