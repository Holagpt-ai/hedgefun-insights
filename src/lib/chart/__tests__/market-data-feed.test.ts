import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MarketDataClientMeta } from "@/lib/market-data/client-session-cache";

vi.mock("@/lib/polygon", () => ({
  getAggregatesWithMeta: vi.fn(),
}));

import { getAggregatesWithMeta } from "@/lib/polygon";
import {
  formatDelayDisclosure,
  loadCanonicalChartSeries,
  prefetchCanonicalChartSeries,
  resetChartFeedCacheForTests,
} from "@/lib/chart/market-data-feed";

const getAggregatesWithMetaMock = vi.mocked(getAggregatesWithMeta);

function bar(t: number, close: number) {
  return { t, o: close, h: close + 1, l: close - 1, c: close, v: 1000 };
}

function meta(overrides: Partial<MarketDataClientMeta> = {}): MarketDataClientMeta {
  return {
    freshness: "fresh",
    cache: "miss",
    sourceAsOfMs: Date.parse("2026-12-19T20:00:00.000Z"),
    cacheAgeMs: 0,
    maxAgeSeconds: 60,
    providerDelay: "delayed",
    marketSession: "regular",
    ...overrides,
  };
}

describe("StocksistMarketDataFeed", () => {
  beforeEach(() => {
    resetChartFeedCacheForTests();
    getAggregatesWithMetaMock.mockReset();
  });

  it("normalizes Edge aggregates and keeps delayed freshness", async () => {
    const sourceAsOfMs = Date.parse("2026-12-19T20:00:00.000Z");
    getAggregatesWithMetaMock.mockResolvedValue({
      body: { results: [bar(1_700_000_000_000, 10), bar(1_700_000_300_000, 11)] },
      meta: meta({ sourceAsOfMs }),
      fromClientCache: false,
    });

    const series = await loadCanonicalChartSeries({ symbol: "msft", rangeId: "1D" });
    expect(series.symbol).toBe("MSFT");
    expect(series.interval).toBe("5m");
    expect(series.bars).toHaveLength(2);
    expect(series.body).toEqual({ results: [bar(1_700_000_000_000, 10), bar(1_700_000_300_000, 11)] });
    expect(series.freshness.delayClass).toBe("delayed");
    expect(series.cacheKey).toBe(`MSFT|5m|regular|${new Date(sourceAsOfMs).toISOString()}`);
    expect(formatDelayDisclosure(series.freshness, "en")).toMatch(/15-minute delayed/i);
  });

  it("preserves provider delay, market session, source timestamp and cached-response metadata", async () => {
    const sourceAsOfMs = Date.parse("2026-12-18T21:15:00.000Z");
    const body = { results: [bar(1_700_000_000_000, 42)] };
    getAggregatesWithMetaMock.mockResolvedValue({
      body,
      meta: meta({
        freshness: "aging",
        cache: "hit",
        sourceAsOfMs,
        cacheAgeMs: 1_250,
        providerDelay: "delayed",
        marketSession: "extended",
      }),
      fromClientCache: true,
    });

    const series = await loadCanonicalChartSeries({ symbol: "nvda", rangeId: "1D" });
    expect(series.body).toEqual(body);
    expect(series.fromClientCache).toBe(true);
    expect(series.sourceMeta).toMatchObject({
      freshness: "aging",
      cache: "hit",
      sourceAsOfMs,
      cacheAgeMs: 1_250,
      providerDelay: "delayed",
      marketSession: "extended",
    });
    expect(series.freshness.delayClass).toBe("delayed");
    expect(series.freshness.session).toBe("extended");
    expect(series.session).toBe("extended");
    expect(series.freshness.sourceAsOfMs).toBe(sourceAsOfMs);
    expect(series.freshness.dataTimestamp).toBe(new Date(sourceAsOfMs).toISOString());
    expect(series.cacheKey).toBe(`NVDA|5m|extended|${new Date(sourceAsOfMs).toISOString()}`);
  });

  it("does not promote a realtime provider claim into a Stocksist realtime claim", async () => {
    getAggregatesWithMetaMock.mockResolvedValue({
      body: [bar(1_700_000_000_000, 10)],
      meta: meta({ providerDelay: "realtime", marketSession: "regular" }),
      fromClientCache: false,
    });

    const series = await loadCanonicalChartSeries({ symbol: "AAPL", rangeId: "1D" });
    expect(series.sourceMeta?.providerDelay).toBe("realtime");
    expect(series.freshness.delayClass).toBe("unknown");
    expect(series.freshness.delayClass).not.toBe("realtime");
  });

  it("dedupes inflight loads for the same key", async () => {
    let resolveFn: ((value: Awaited<ReturnType<typeof getAggregatesWithMeta>>) => void) | undefined;
    getAggregatesWithMetaMock.mockImplementation(() => new Promise((resolve) => {
      resolveFn = resolve;
    }));
    const first = loadCanonicalChartSeries({ symbol: "NVDA", rangeId: "1D" });
    const second = loadCanonicalChartSeries({ symbol: "NVDA", rangeId: "1D" });
    resolveFn?.({
      body: [bar(1_700_000_000_000, 100)],
      meta: meta(),
      fromClientCache: false,
    });
    await Promise.all([first, second]);
    expect(getAggregatesWithMetaMock).toHaveBeenCalledTimes(1);
  });

  it("bounds hover prefetch concurrency", async () => {
    let concurrent = 0;
    let maxConcurrent = 0;
    getAggregatesWithMetaMock.mockImplementation(async () => {
      concurrent += 1;
      maxConcurrent = Math.max(maxConcurrent, concurrent);
      await Promise.resolve();
      concurrent -= 1;
      return {
        body: [bar(1_700_000_000_000, 10)],
        meta: meta(),
        fromClientCache: false,
      };
    });
    await Promise.all([
      prefetchCanonicalChartSeries({ symbol: "AAA", rangeId: "1D" }),
      prefetchCanonicalChartSeries({ symbol: "BBB", rangeId: "1D" }),
      prefetchCanonicalChartSeries({ symbol: "CCC", rangeId: "1D" }),
    ]);
    expect(maxConcurrent).toBeLessThanOrEqual(2);
    expect(getAggregatesWithMetaMock).toHaveBeenCalledTimes(3);
  });
});
