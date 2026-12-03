import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MARKET_DATA_CLIENT_MAX_CONCURRENT,
  marketDataClientCooldownRemainingMs,
  registerMarketDataClientCooldown,
  resetMarketDataClientGateForTests,
  withMarketDataClientGate,
} from "@/lib/market-data/market-data-client-gate";
import { MarketDataRequestError } from "@/lib/market-data/market-data-request-error";

describe("market data client gate", () => {
  afterEach(() => {
    resetMarketDataClientGateForTests();
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("limits concurrent market-data work", async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    const work = async () => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((r) => setTimeout(r, 20));
      inFlight -= 1;
    };
    const tasks = Array.from({ length: MARKET_DATA_CLIENT_MAX_CONCURRENT + 3 }, () =>
      withMarketDataClientGate(work),
    );
    await Promise.all(tasks);
    expect(maxInFlight).toBeLessThanOrEqual(MARKET_DATA_CLIENT_MAX_CONCURRENT);
  });

  it("registers Retry-After from error time after delayed response", async () => {
    const startedAt = Date.now();
    await withMarketDataClientGate(async () => {
      await new Promise((r) => setTimeout(r, 40));
      throw new MarketDataRequestError(429, "limited", "1");
    }).catch(() => undefined);
    const until = Number(localStorage.getItem("stocksist.market_data.cooldown_until_ms"));
    expect(until).toBeGreaterThanOrEqual(startedAt + 40 + 900);
  });

  it("queued waiter does not run network after a peer returns HTTP 429", async () => {
    let calls = 0;
    const releaseBlockers: Array<() => void> = [];
    const blockers = Array.from({ length: MARKET_DATA_CLIENT_MAX_CONCURRENT - 1 }, () =>
      withMarketDataClientGate(
        () =>
          new Promise<void>((resolve) => {
            releaseBlockers.push(resolve);
          }),
      ),
    );
    await vi.waitFor(() =>
      expect(releaseBlockers.length).toBe(MARKET_DATA_CLIENT_MAX_CONCURRENT - 1),
    );
    const first = withMarketDataClientGate(async () => {
      calls += 1;
      throw new MarketDataRequestError(429, "limited", "5");
    });
    const second = withMarketDataClientGate(async () => {
      calls += 1;
      return "ok";
    });
    await expect(first).rejects.toBeInstanceOf(MarketDataRequestError);
    await expect(second).rejects.toBeInstanceOf(MarketDataRequestError);
    expect(calls).toBe(1);
    releaseBlockers.forEach((release) => release());
    await Promise.allSettled(blockers);
  });

  it("shares cooldown across tabs via localStorage", () => {
    registerMarketDataClientCooldown("5", Date.now());
    expect(marketDataClientCooldownRemainingMs()).toBeGreaterThan(0);
    resetMarketDataClientGateForTests();
    localStorage.setItem("stocksist.market_data.cooldown_until_ms", String(Date.now() + 10_000));
    expect(marketDataClientCooldownRemainingMs()).toBeGreaterThan(0);
  });
});