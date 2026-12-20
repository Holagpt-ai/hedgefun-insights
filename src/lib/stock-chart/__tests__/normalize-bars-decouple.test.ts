import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { toOhlcvSeries } from "@/lib/stock-chart/normalize-bars";

describe("normalize-bars decoupling", () => {
  it("does not import types from TradingViewChart", () => {
    const source = readFileSync("src/lib/stock-chart/normalize-bars.ts", "utf8");
    expect(source).not.toMatch(/TradingViewChart/);
    expect(source).toMatch(/@\/lib\/chart\/types/);
  });

  it("maps daily bars to business-day strings and intraday bars to unix seconds", () => {
    const bars = [{ utcMs: Date.parse("2026-12-19T20:00:00.000Z"), open: 1, high: 2, low: 1, close: 1.5, volume: 10 }];
    expect(toOhlcvSeries(bars, "daily")[0].time).toBe("2026-12-19");
    expect(toOhlcvSeries(bars, "intraday")[0].time).toBe(Math.floor(bars[0].utcMs / 1000));
  });
});
