import { calcEMA, calcMACD, calcRSI, calcSMA, calcVWAP, type LinePoint } from "./indicators";
import type { ChartIndicatorId, OHLCVData } from "./types";

export const WORKSPACE_INDICATOR_CONTROLS: readonly ChartIndicatorId[] = [
  "volume",
  "sma20",
  "sma50",
  "ema20",
  "vwap",
  "rsi",
  "macd",
];

export const RENDERER_TOOLBAR_INDICATORS: Array<{
  id: ChartIndicatorId;
  label: string;
  color: string;
  kind: "overlay" | "pane";
}> = [
  { id: "volume", label: "Vol", color: "#94a3b8", kind: "overlay" },
  { id: "sma20", label: "SMA 20", color: "#f59e0b", kind: "overlay" },
  { id: "sma50", label: "SMA 50", color: "#8b5cf6", kind: "overlay" },
  { id: "sma200", label: "SMA 200", color: "#ec4899", kind: "overlay" },
  { id: "ema20", label: "EMA 20", color: "#06b6d4", kind: "overlay" },
  { id: "vwap", label: "VWAP", color: "#eab308", kind: "overlay" },
  { id: "rsi", label: "RSI", color: "#f97316", kind: "pane" },
  { id: "macd", label: "MACD", color: "#3b82f6", kind: "pane" },
];

export function isChartIndicatorDrawable(id: ChartIndicatorId): boolean {
  return RENDERER_TOOLBAR_INDICATORS.some((item) => item.id === id);
}

export interface IndicatorSeriesPlan {
  id: ChartIndicatorId;
  kind: "overlay" | "pane";
  title: string;
  style: "line" | "histogram";
  color: string;
  points: LinePoint[];
}

export function buildIndicatorDrawPlan(
  data: OHLCVData[],
  active: Iterable<ChartIndicatorId>,
): IndicatorSeriesPlan[] {
  const set = active instanceof Set ? active : new Set(active);
  const plan: IndicatorSeriesPlan[] = [];

  if (set.has("volume")) {
    plan.push({
      id: "volume",
      kind: "overlay",
      title: "Volume",
      style: "histogram",
      color: "#94a3b8",
      points: data.map((d) => ({ time: d.time, value: d.volume })),
    });
  }
  if (set.has("sma20")) {
    plan.push({
      id: "sma20",
      kind: "overlay",
      title: "SMA 20",
      style: "line",
      color: "#f59e0b",
      points: calcSMA(data, 20),
    });
  }
  if (set.has("sma50")) {
    plan.push({
      id: "sma50",
      kind: "overlay",
      title: "SMA 50",
      style: "line",
      color: "#8b5cf6",
      points: calcSMA(data, 50),
    });
  }
  if (set.has("sma200")) {
    plan.push({
      id: "sma200",
      kind: "overlay",
      title: "SMA 200",
      style: "line",
      color: "#ec4899",
      points: calcSMA(data, 200),
    });
  }
  if (set.has("ema20")) {
    plan.push({
      id: "ema20",
      kind: "overlay",
      title: "EMA 20",
      style: "line",
      color: "#06b6d4",
      points: calcEMA(data, 20),
    });
  }
  if (set.has("vwap")) {
    plan.push({
      id: "vwap",
      kind: "overlay",
      title: "VWAP",
      style: "line",
      color: "#eab308",
      points: calcVWAP(data),
    });
  }
  if (set.has("rsi")) {
    plan.push({
      id: "rsi",
      kind: "pane",
      title: "RSI 14",
      style: "line",
      color: "#f97316",
      points: calcRSI(data),
    });
  }
  if (set.has("macd")) {
    const macd = calcMACD(data);
    plan.push({
      id: "macd",
      kind: "pane",
      title: "MACD",
      style: "line",
      color: "#3b82f6",
      points: macd.macd,
    });
    plan.push({
      id: "macd",
      kind: "pane",
      title: "Signal",
      style: "line",
      color: "#f43f5e",
      points: macd.signal,
    });
    plan.push({
      id: "macd",
      kind: "pane",
      title: "MACD hist",
      style: "histogram",
      color: "#64748b",
      points: macd.histogram,
    });
  }

  return plan.filter((row) => row.id === "volume" || row.points.length > 0);
}
