import { MarketDataRequestError, parseHttpRetryAfterMs } from "@/lib/market-data/market-data-request-error";

/** Browser-side cap aligned with Batch 37 snapshot budget (per tab). */
export const MARKET_DATA_CLIENT_MAX_CONCURRENT = 4;

let activeRequests = 0;
let waitQueue: Array<() => void> = [];
let cooldownUntilMs = 0;

export function marketDataClientCooldownRemainingMs(nowMs = Date.now()): number {
  return Math.max(0, cooldownUntilMs - nowMs);
}

export function registerMarketDataClientCooldown(retryAfterHeader: string | null, nowMs = Date.now()): void {
  const delay = parseHttpRetryAfterMs(retryAfterHeader, nowMs);
  cooldownUntilMs = Math.max(cooldownUntilMs, nowMs + delay);
}

export function resetMarketDataClientGateForTests(): void {
  activeRequests = 0;
  waitQueue = [];
  cooldownUntilMs = 0;
}

async function acquireSlot(): Promise<void> {
  if (activeRequests < MARKET_DATA_CLIENT_MAX_CONCURRENT) {
    activeRequests += 1;
    return;
  }
  await new Promise<void>((resolve) => {
    waitQueue.push(() => {
      activeRequests += 1;
      resolve();
    });
  });
}

function releaseSlot(): void {
  activeRequests = Math.max(0, activeRequests - 1);
  const next = waitQueue.shift();
  if (next) next();
}

export async function withMarketDataClientGate<T>(
  work: () => Promise<T>,
  nowMs = Date.now(),
): Promise<T> {
  if (marketDataClientCooldownRemainingMs(nowMs) > 0) {
    throw new MarketDataRequestError(429, "Market data cooldown active", null);
  }
  await acquireSlot();
  try {
    return await work();
  } catch (error) {
    if (error instanceof MarketDataRequestError && error.isRateLimited()) {
      registerMarketDataClientCooldown(error.retryAfterHeader, nowMs);
    }
    throw error;
  } finally {
    releaseSlot();
  }
}