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
  const tasks = Array.from({ length: MARKET_DATA_CLIENT_MAX_CONCURRENT + 3 }, () => withMarketDataClientGate(work));
    await Promise.all(tasks);
    expect(maxInFlight).toBeLessThanOrEqual(MARKET_DATA_CLIENT_MAX_CONCURRENT);
  });

  it("honors global cooldown after HTTP 429", async () => {
    registerMarketDataClientCooldown("30", Date.now());
    expect(marketDataClientCooldownRemainingMs()).toBeGreaterThan(0);
    await expect(withMarketDataClientGate(async () => "ok")).rejects.toBeInstanceOf(MarketDataRequestError);
  });
});