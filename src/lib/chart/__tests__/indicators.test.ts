import { describe, expect, it } from "vitest";
import { calcHeikinAshi, calcRSI, calcSMA, calcVWAP } from "@/lib/chart/indicators";
import type { OHLCVData } from "@/lib/chart/types";

const sample: OHLCVData[] = [
  { time: 1, open: 10, high: 12, low: 9, close: 11, volume: 100 },
  { time: 2, open: 11, high: 13, low: 10, close: 12, volume: 200 },
  { time: 3, open: 12, high: 14, low: 11, close: 13, volume: 300 },
];

describe("deterministic indicators", () => {
  it("matches the previous SMA and Heikin-Ashi formulas", () => {
    expect(calcSMA(sample, 2)).toEqual([
      { time: 2, value: 11.5 },
      { time: 3, value: 12.5 },
    ]);
    const ha = calcHeikinAshi(sample);
    expect(ha[0].close).toBe((10 + 12 + 9 + 11) / 4);
    expect(ha[1].open).toBe((ha[0].open + ha[0].close) / 2);
  });

  it("computes VWAP from typical price and volume", () => {
    const vwap = calcVWAP(sample);
    expect(vwap).toHaveLength(3);
    expect(vwap[0].value).toBeCloseTo((12 + 9 + 11) / 3);
  });

  it("returns RSI only after the lookback window", () => {
    const bars: OHLCVData[] = Array.from({ length: 16 }, (_, i) => ({
      time: i,
      open: 10 + i,
      high: 11 + i,
      low: 9 + i,
      close: 10 + i,
      volume: 100,
    }));
    expect(calcRSI(bars, 14).length).toBeGreaterThan(0);
    expect(calcRSI(sample, 14)).toEqual([]);
  });
});
