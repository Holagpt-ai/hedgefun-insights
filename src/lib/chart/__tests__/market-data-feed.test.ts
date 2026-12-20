import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/polygon", () => ({
  getAggregates: vi.fn(),
}));

import { getAggregates } from "@/lib/polygon";
import {
  formatDelayDisclosure,
  loadCanonicalChartSeries,
  prefetchCanonicalChartSeries,
  resetChartFeedCacheForTests,
} from "@/lib/chart/market-data-feed";

const getAggregatesMock = vi.mocked(getAggregates);

function bar(t: number, close: number) {
  return { t, o: close, h: close + 1, l: close - 1, c: close, v: 1000 };
}

describe("StocksistMarketDataFeed", () => {
  beforeEach(() => {
    resetChartFeedCacheForTests();
    getAggregatesMock.mockReset();
  });

  it("normalizes Edge aggregates and keeps delayed freshness", async () => {
    getAggregatesMock.mockResolvedValue({
      results: [bar(1_700_000_000_000, 10), bar(1_700_000_300_000, 11)],
    });

    const series = await loadCanonicalChartSeries({ symbol: "msft", rangeId: "1D" });
    expect(series.symbol).toBe("MSFT");
    expect(series.interval).toBe("5m");
    expect(series.bars).toHaveLength(2);
    expect(series.freshness.delayClass).toBe("delayed");
    expect(series.cacheKey).toContain("MSFT|5m|regular|");
    expect(formatDelayDisclosure(series.freshness, "en")).toMatch(/15-minute delayed/i);
  });

  it("dedupes inflight loads for the same key", async () => {
    let resolveFn: ((value: Awaited<ReturnType<typeof getAggregates>>) => void) | undefined;
    getAggregatesMock.mockImplementation(() => new Promise((resolve) => {
      resolveFn = resolve;
    }));
    const first = loadCanonicalChartSeries({ symbol: "NVDA", rangeId: "1D" });
    const second = loadCanonicalChartSeries({ symbol: "NVDA", rangeId: "1D" });
    resolveFn?.([bar(1_700_000_000_000, 100)]);
    await Promise.all([first, second]);
    expect(getAggregatesMock).toHaveBeenCalledTimes(1);
  });

  it("bounds hover prefetch concurrency", async () => {
    let concurrent = 0;
    let maxConcurrent = 0;
    getAggregatesMock.mockImplementation(async () => {
      concurrent += 1;
      maxConcurrent = Math.max(maxConcurrent, concurrent);
      await Promise.resolve();
      concurrent -= 1;
      return [bar(1_700_000_000_000, 10)];
    });
    await Promise.all([
      prefetchCanonicalChartSeries({ symbol: "AAA", rangeId: "1D" }),
      prefetchCanonicalChartSeries({ symbol: "BBB", rangeId: "1D" }),
      prefetchCanonicalChartSeries({ symbol: "CCC", rangeId: "1D" }),
    ]);
    expect(maxConcurrent).toBeLessThanOrEqual(2);
    expect(getAggregatesMock).toHaveBeenCalledTimes(3);
  });
});
