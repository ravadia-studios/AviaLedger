"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as echarts from "echarts";
import type { AnomalyEvent, PriceInterval, TrackedRoute } from "@/lib/types";
import { usePersonalization } from "@/components/providers/PersonalizationProvider";
import { convertCurrency, formatNativePrice } from "@/lib/regions";

type TimeframeKey = "7D" | "14D" | "30D" | "ALL";

const TIMEFRAME_OPTIONS: Array<{
  key: TimeframeKey;
  label: string;
  days: number | null;
}> = [
  { key: "7D", label: "7D", days: 7 },
  { key: "14D", label: "14D", days: 14 },
  { key: "30D", label: "30D", days: 30 },
  { key: "ALL", label: "All", days: null },
];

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
  const { currency, rates, timezoneShort, formatRouteFare, formatDateTime } =
    usePersonalization();
  const routeCurrency = String(route.currency || "INR").trim().toUpperCase() || "INR";
  const typLow = route.slot5LowLocal ?? route.slot5LowInr;
  const typHigh = route.slot5HighLocal ?? route.slot5HighInr;
  const typMid = route.slot5TypicalLocal ?? route.slot5TypicalInr;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [timeframe, setTimeframe] = useState<TimeframeKey>("ALL");

  const filteredSorted = useMemo(() => {
    const sorted = [...intervals].sort(
      (a, b) =>
        new Date(a.validFrom).getTime() - new Date(b.validFrom).getTime()
    );
    const opt = TIMEFRAME_OPTIONS.find((t) => t.key === timeframe);
    if (!opt || opt.days === null || sorted.length === 0) return sorted;

    const latestMs = new Date(
      sorted[sorted.length - 1].validFrom
    ).getTime();
    const cutoffMs = latestMs - opt.days * 86400000;
    const within = sorted.filter(
      (iv) => new Date(iv.validFrom).getTime() >= cutoffMs
    );
    return within.length >= 2 ? within : sorted;
  }, [intervals, timeframe]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || filteredSorted.length === 0) return;

    const chart = echarts.init(el, undefined, { renderer: "canvas" });

    const anomalyByIntervalId = new Map<string, AnomalyEvent>();
    for (const evt of anomalies) {
      anomalyByIntervalId.set(evt.intervalId, evt);
    }

    const isNarrow = el.clientWidth < 460;
    const stripTz = (val: string) =>
      timezoneShort ? val.replace(` ${timezoneShort}`, "") : val;

    const xLabels = filteredSorted.map((iv) => {
      const full = stripTz(formatDateTime(iv.validFrom));
      return isNarrow ? full.split(",")[0] : full;
    });
    const stepValues = filteredSorted.map((iv) => iv.priceLocal ?? iv.priceInr);

    const lastIv = filteredSorted[filteredSorted.length - 1];
    const nowLabelFull = stripTz(formatDateTime(referenceNowIso));
    xLabels.push(isNarrow ? nowLabelFull.split(",")[0] : nowLabelFull);
    stepValues.push(lastIv.priceLocal ?? lastIv.priceInr);

    const lowBand = xLabels.map(() => typLow);
    const bandSpan = xLabels.map(() => Math.max(0, typHigh - typLow));

    const dropPoints: Array<{
      name: string;
      coord: [number, number];
      value: number;
      itemStyle: { color: string; borderColor: string; borderWidth: number };
    }> = [];

    const spikePoints: Array<{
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
        padding: number[];
      };
    }> = [];

    const seenFences = new Set<number>();
    for (let i = 0; i < filteredSorted.length; i += 1) {
      const iv = filteredSorted[i];
      const evt = anomalyByIntervalId.get(iv.intervalId);

      if (evt) {
        if (evt.type === "ERROR_FARE" || evt.type === "GENUINE_DROP") {
          dropPoints.push({
            name: "Price Drop",
            coord: [i, iv.priceLocal ?? iv.priceInr],
            value: iv.priceLocal ?? iv.priceInr,
            itemStyle: {
              color: "#34D399",
              borderColor: "#15100C",
              borderWidth: 1.5,
            },
          });
        } else if (evt.type === "PEAK_SURGE") {
          spikePoints.push({
            name: "Price Spike",
            coord: [i, iv.priceLocal ?? iv.priceInr],
            value: iv.priceLocal ?? iv.priceInr,
            itemStyle: {
              color: "#F07167",
              borderColor: "#15100C",
              borderWidth: 1.5,
            },
          });
        }
      }

      if (i > 0) {
        const prevDays = filteredSorted[i - 1].daysToDepart;
        for (const fence of [21, 14, 7]) {
          if (
            !seenFences.has(fence) &&
            prevDays > fence &&
            iv.daysToDepart <= fence
          ) {
            seenFences.add(fence);
            fenceLines.push({
              xAxis: i,
              name: `${fence}d out`,
              lineStyle: {
                color: "rgba(232,214,179,0.18)",
                type: "dashed",
                width: 1,
                opacity: 1,
              },
              label: {
                formatter: `${fence}d out`,
                color: "#A89C8E",
                fontSize: 10,
                fontFamily: "Plus Jakarta Sans, system-ui, sans-serif",
                padding: [2, 4],
              },
            });
          }
        }
      }
    }

    const rawMin = Math.min(...stepValues, typLow);
    const rawMax = Math.max(...stepValues, typHigh);
    const minSpread = routeCurrency === "INR" || routeCurrency === "JPY" ? 1000 : 20;
    const spread = Math.max(minSpread, rawMax - rawMin);
    const roughStep = spread / 4.5;
    const stepSize =
      roughStep > 6000
        ? 8000
        : roughStep > 3500
          ? 5000
          : roughStep > 2000
            ? 2500
            : roughStep > 1200
              ? 2000
              : roughStep > 700
                ? 1000
                : roughStep > 350
                  ? 500
                  : roughStep > 150
                    ? 250
                    : roughStep > 70
                      ? 100
                      : roughStep > 35
                        ? 50
                        : roughStep > 15
                          ? 25
                          : roughStep > 7
                            ? 10
                            : 5;
    const yMin = Math.max(
      0,
      Math.floor((rawMin - spread * 0.1) / stepSize) * stepSize
    );
    const yMax = Math.ceil((rawMax + spread * 0.1) / stepSize) * stepSize;

    const option: echarts.EChartsOption = {
      animation: true,
      animationDuration: 350,
      backgroundColor: "transparent",
      grid: {
        top: 28,
        right: isNarrow ? 16 : 26,
        bottom: 34,
        left: isNarrow ? 56 : 64,
      },
      tooltip: {
        trigger: "axis",
        backgroundColor: "rgba(21, 16, 12, 0.96)",
        borderColor: "rgba(230, 201, 153, 0.28)",
        borderWidth: 1,
        padding: [10, 14],
        extraCssText:
          "border-radius:12px;box-shadow:0 16px 40px rgba(0,0,0,0.65),inset 0 1px 0 rgba(246,233,207,0.12);",
        textStyle: {
          color: "#F6F1E9",
          fontFamily: "Plus Jakarta Sans, system-ui, sans-serif",
          fontSize: 12,
        },
        axisPointer: {
          type: "line",
          lineStyle: {
            color: "rgba(230,201,153,0.45)",
            width: 1,
            type: "dashed",
          },
        },
        formatter: (params: unknown) => {
          const arr = Array.isArray(params) ? params : [];
          const first = arr[0] as { dataIndex?: number } | undefined;
          const idx = first?.dataIndex ?? 0;
          const clampedIdx = Math.min(idx, filteredSorted.length - 1);
          const iv = filteredSorted[clampedIdx];
          const ivPrice = iv.priceLocal ?? iv.priceInr;
          const pctVsAvg =
            typMid > 0
              ? ((ivPrice - typMid) / typMid) * 100
              : 0;
          const pctColor =
            pctVsAvg <= -8
              ? "#34D399"
              : pctVsAvg >= 8
                ? "#F07167"
                : "#A89C8E";
          const pctSign = pctVsAvg > 0 ? "+" : "";

          return `
            <div style="min-width:170px">
              <div style="font-size:10px;color:#A89C8E;">
                ${formatDateTime(iv.validFrom)}
              </div>
              <div style="margin-top:4px;display:flex;align-items:baseline;justify-content:space-between;gap:12px;">
                <span style="font-size:16px;font-weight:600;color:#F6F1E9;font-variant-numeric:tabular-nums;">
                  ${formatRouteFare(ivPrice, iv.currency ?? routeCurrency)}
                </span>
                <span style="font-size:11px;font-weight:500;color:${pctColor};">
                  ${pctSign}${pctVsAvg.toFixed(0)}% vs avg
                </span>
              </div>
              <div style="margin-top:4px;font-size:11px;color:#D8CFC2;">
                ${iv.airlineName} <span style="color:#A89C8E;">${iv.flightNumbers}</span>
              </div>
            </div>
          `;
        },
      },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: xLabels,
        axisLine: { lineStyle: { color: "rgba(232,214,179,0.12)" } },
        axisTick: { show: false },
        axisLabel: {
          color: "#74685C",
          fontSize: 10,
          hideOverlap: true,
          alignMinLabel: "left",
          alignMaxLabel: "right",
          margin: 12,
        },
      },
      yAxis: {
        type: "value",
        min: yMin,
        max: yMax,
        splitNumber: 5,
        interval: stepSize,
        splitLine: {
          lineStyle: {
            color: "rgba(232,214,179,0.08)",
            type: "dashed",
          },
        },
        axisLabel: {
          color: "#74685C",
          fontSize: 10,
          margin: 12,
          formatter: (val: number) => {
            const converted = convertCurrency(val, routeCurrency, currency, rates);
            return formatNativePrice(converted, currency);
          },
        },
      },
      series: [
        {
          name: "Typical Low Base",
          type: "line",
          stack: "typical-band",
          data: lowBand,
          symbol: "none",
          silent: true,
          lineStyle: { opacity: 0 },
          areaStyle: { opacity: 0 },
          tooltip: { show: false },
          z: 1,
        },
        {
          name: "Typical Range",
          type: "line",
          stack: "typical-band",
          data: bandSpan,
          symbol: "none",
          silent: true,
          lineStyle: { opacity: 0 },
          areaStyle: {
            color: "rgba(232, 214, 179, 0.05)",
          },
          tooltip: { show: false },
          z: 1,
        },
        {
          name: "Fare",
          type: "line",
          step: "end",
          data: stepValues,
          showSymbol: false,
          symbol: "circle",
          symbolSize: 5,
          itemStyle: { color: "#E6C999" },
          lineStyle: {
            color: "#E6C999",
            width: 2.2,
          },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "rgba(230,201,153,0.16)" },
              { offset: 1, color: "rgba(230,201,153,0.0)" },
            ]),
          },
          z: 4,
          markPoint: {
            symbol: "circle",
            symbolSize: 8,
            label: { show: false },
            data: [...dropPoints, ...spikePoints],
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
  }, [
    route,
    filteredSorted,
    anomalies,
    referenceNowIso,
    currency,
    rates,
    timezoneShort,
    formatRouteFare,
    formatDateTime,
    routeCurrency,
    typLow,
    typHigh,
    typMid,
  ]);

  return (
    <div className="space-y-3">
      {/* Smoked-Bronze Timeframe Pills + Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-0.5 rounded-full bg-[#19130E] border border-[#E8D6B3]/[0.10] p-0.5">
          {TIMEFRAME_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setTimeframe(opt.key)}
              className={`rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                timeframe === opt.key
                  ? "bg-[#2B221A] text-[#F6F1E9] border border-[#E8D6B3]/[0.14]"
                  : "text-[#A89C8E] border border-transparent hover:text-[#F6F1E9]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#A89C8E]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#E6C999]" />
            Fare
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-[#E8D6B3]/20" />
            Typical Range
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#34D399]" />
            Price Drop
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#F07167]" />
            Price Spike
          </span>
        </div>
      </div>

      <div
        ref={containerRef}
        className="w-full h-[320px] sm:h-[360px]"
        aria-label={`Price history chart for ${route.origin} to ${route.destination}`}
      />
    </div>
  );
}
