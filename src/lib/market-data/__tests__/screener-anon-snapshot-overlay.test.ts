import { afterEach, describe, expect, it, vi } from "vitest";
import {
  loadAnonScreenerSnapshots,
  registerMarketDataCooldown,
  resetMarketDataCooldownForTests,
  runWithConcurrencyPool,
  SCREENER_ANON_SNAPSHOT_MAX_AUTO_REQUESTS,
  SCREENER_ANON_SNAPSHOT_MAX_CONCURRENT,
} from "@/lib/market-data/screener-anon-snapshot-overlay";
import { MarketDataRequestError } from "@/lib/market-data/market-data-request-error";

vi.mock("@/lib/polygon", () => ({
  peekCachedTickerSnapshot: vi.fn(() => null),
  getTickerSnapshot: vi.fn(async (sym: string) => ({ ticker: sym, day: { c: 10 } })),
}));

import { getTickerSnapshot, peekCachedTickerSnapshot } from "@/lib/polygon";

describe("screener anon snapshot overlay", () => {
  afterEach(() => {
    resetMarketDataCooldownForTests();
    vi.clearAllMocks();
  });

  it("bounds concurrency and max automatic snapshot requests", async () => {
    const symbols = Array.from({ length: SCREENER_ANON_SNAPSHOT_MAX_AUTO_REQUESTS + 5 }, (_, i) => `SYM${i}`);
    let inFlight = 0;
    let maxInFlight = 0;
    vi.mocked(getTickerSnapshot).mockImplementation(async () => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((r) => setTimeout(r, 5));
      inFlight -= 1;
      return { day: { c: 1 } };
    });

    const applied: string[] = [];
    const results = await loadAnonScreenerSnapshots(symbols, (sym) => applied.push(sym));
    expect(maxInFlight).toBeLessThanOrEqual(SCREENER_ANON_SNAPSHOT_MAX_CONCURRENT);
    expect(vi.mocked(getTickerSnapshot)).toHaveBeenCalledTimes(SCREENER_ANON_SNAPSHOT_MAX_AUTO_REQUESTS);
    expect(results.filter((r) => r.kind === "failed").length).toBe(5);
    expect(applied).toHaveLength(SCREENER_ANON_SNAPSHOT_MAX_AUTO_REQUESTS);
  });

  it("uses cached snapshots without network calls", async () => {
    vi.mocked(peekCachedTickerSnapshot).mockImplementation((sym) =>
      sym === "AAPL" ? { day: { c: 190 } } : null,
    );
    const applied: string[] = [];
    await loadAnonScreenerSnapshots(["AAPL", "MSFT"], (sym) => applied.push(sym));
    expect(applied).toEqual(expect.arrayContaining(["AAPL", "MSFT"]));
    expect(vi.mocked(getTickerSnapshot)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(getTickerSnapshot)).toHaveBeenCalledWith("MSFT");
    expect(vi.mocked(getTickerSnapshot)).not.toHaveBeenCalledWith("AAPL");
  });

  it("registers cooldown on HTTP 429 and avoids retry storm for remaining symbols", async () => {
    vi.mocked(getTickerSnapshot).mockRejectedValue(
      new MarketDataRequestError(429, "rate limited", "2"),
    );

    const results = await loadAnonScreenerSnapshots(["AAA", "BBB", "CCC"], () => {});
    expect(results.every((r) => r.kind === "rate_limited")).toBe(true);
    expect(vi.mocked(getTickerSnapshot).mock.calls.length).toBeLessThanOrEqual(
      SCREENER_ANON_SNAPSHOT_MAX_CONCURRENT,
    );
  });

  it("runWithConcurrencyPool processes all items", async () => {
    const seen: number[] = [];
    await runWithConcurrencyPool([1, 2, 3, 4, 5], 2, async (n) => {
      seen.push(n);
    });
    expect(seen.sort()).toEqual([1, 2, 3, 4, 5]);
  });
});