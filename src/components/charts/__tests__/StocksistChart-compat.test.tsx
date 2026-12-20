import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("StocksistChart compatibility wrapper", () => {
  it("keeps TradingViewChart as a stable re-export", () => {
    const source = readFileSync("src/components/charts/TradingViewChart.tsx", "utf8");
    expect(source).toMatch(/export type \{ OHLCVData \} from "@\/lib\/chart\/types"/);
    expect(source).toMatch(/export \{ default \} from "\.\/StocksistChart"/);
  });

  it("does not change existing consumer import paths", () => {
    const consumers = [
      "src/pages/chart/ChartPage.tsx",
      "src/pages/stocks/StockDetail.tsx",
      "src/pages/etf/EtfDetailPage.tsx",
      "src/features/day-trade-radar-v2/RadarDetailPanel.tsx",
    ];
    for (const file of consumers) {
      const source = readFileSync(file, "utf8");
      expect(source).toMatch(/from "@\/components\/charts\/TradingViewChart"/);
    }
  });
});
