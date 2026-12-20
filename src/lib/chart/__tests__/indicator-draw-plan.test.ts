import { describe, expect, it } from "vitest";
import {
  buildIndicatorDrawPlan,
  isChartIndicatorDrawable,
  RENDERER_TOOLBAR_INDICATORS,
  WORKSPACE_INDICATOR_CONTROLS,
} from "@/lib/chart/indicator-draw-plan";
import type { ChartIndicatorId, OHLCVData } from "@/lib/chart/types";

const bars: OHLCVData[] = Array.from({ length: 220 }, (_, i) => ({
  time: 1_700_000_000 + i * 60,
  open: 100 + i,
  high: 101 + i,
  low: 99 + i,
  close: 100.5 + i,
  volume: 1_000 + i,
}));

describe("indicator draw plan", () => {
  it("maps every displayed workspace and renderer control to a visible series", () => {
    const displayed = new Set<ChartIndicatorId>([
      ...WORKSPACE_INDICATOR_CONTROLS,
      ...RENDERER_TOOLBAR_INDICATORS.map((item) => item.id),
    ]);
    for (const id of displayed) {
      expect(isChartIndicatorDrawable(id)).toBe(true);
      const plan = buildIndicatorDrawPlan(bars, [id]);
      expect(plan.filter((row) => row.id === id && row.points.length > 0).length).toBeGreaterThan(0);
    }
  });

  it("draws EMA20 and VWAP as overlays and RSI/MACD as panes", () => {
    const plan = buildIndicatorDrawPlan(bars, ["ema20", "vwap", "rsi", "macd"]);
    expect(plan.find((row) => row.id === "ema20")?.kind).toBe("overlay");
    expect(plan.find((row) => row.id === "vwap")?.kind).toBe("overlay");
    expect(plan.filter((row) => row.id === "rsi").every((row) => row.kind === "pane")).toBe(true);
    expect(plan.filter((row) => row.id === "macd").every((row) => row.kind === "pane")).toBe(true);
    expect(plan.filter((row) => row.id === "macd").map((row) => row.title)).toEqual([
      "MACD",
      "Signal",
      "MACD hist",
    ]);
  });
});
