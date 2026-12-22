import { describe, expect, it } from "vitest";
import { comparisonSeries } from "../TradeCanvasPlots";

describe("TradeCanvas comparison points", () => {
  it("preserves each symbol's own timestamps and bases returns on its first valid bar", () => {
    expect(comparisonSeries([
      { symbol: "A", color: "red", bars: [{ t: 30, c: 120 }, { t: 10, c: 100 }] },
      { symbol: "B", color: "blue", bars: [{ t: 20, c: 50 }, { t: 30, c: 45 }] },
      { symbol: "C", color: "green", bars: [{ t: 10, c: 0 }, { t: 30, c: 70 }] },
    ])).toEqual([
      { name: "A", color: "red", points: [{ x: 10, y: 0 }, { x: 30, y: 20 }] },
      { name: "B", color: "blue", points: [{ x: 20, y: 0 }, { x: 30, y: -10 }] },
    ]);
  });
});
