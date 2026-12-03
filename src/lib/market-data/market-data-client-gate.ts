import { MarketDataRequestError, parseHttpRetryAfterMs } from "@/lib/market-data/market-data-request-error";

/** Browser-side cap aligned with Batch 37 snapshot budget (per tab). */
export const MARKET_DATA_CLIENT_MAX_CONCURRENT = 4;

const CROSS_TAB_COOLDOWN_KEY = "stocksist.market_data.cooldown_until_ms";

let activeRequests = 0;
let waitQueue: Array<() => void> = [];
let localCooldownUntilMs = 0;

function readCrossTabCooldownUntilMs(): number {
  if (typeof localStorage === "undefined") return 0;
  try {
    const raw = localStorage.getItem(CROSS_TAB_COOLDOWN_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeCrossTabCooldownUntilMs(untilMs: number): void {
  localCooldownUntilMs = Math.max(localCooldownUntilMs, untilMs);
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(CROSS_TAB_COOLDOWN_KEY, String(untilMs));
  } catch {
    /* quota / private mode */
  }
}

export function marketDataClientCooldownRemainingMs(nowMs = Date.now()): number {
  const effectiveUntil = Math.max(localCooldownUntilMs, readCrossTabCooldownUntilMs());
  return Math.max(0, effectiveUntil - nowMs);
}

export function registerMarketDataClientCooldown(retryAfterHeader: string | null, nowMs = Date.now()): void {
  const delay = parseHttpRetryAfterMs(retryAfterHeader, nowMs);
  writeCrossTabCooldownUntilMs(nowMs + delay);
}

export function resetMarketDataClientGateForTests(): void {
  activeRequests = 0;
  waitQueue = [];
  localCooldownUntilMs = 0;
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.removeItem(CROSS_TAB_COOLDOWN_KEY);
    } catch {
      /* ignore */
    }
  }
}

function assertNoNetworkCooldown(nowMs: number): void {
  if (marketDataClientCooldownRemainingMs(nowMs) > 0) {
    throw new MarketDataRequestError(429, "Market data cooldown active", null);
  }
}

async function acquireSlot(): Promise<void> {
  while (true) {
    const nowMs = Date.now();
    if (marketDataClientCooldownRemainingMs(nowMs) > 0) {
      throw new MarketDataRequestError(429, "Market data cooldown active", null);
    }
    if (activeRequests < MARKET_DATA_CLIENT_MAX_CONCURRENT) {
      activeRequests += 1;
      assertNoNetworkCooldown(Date.now());
      return;
    }
    await new Promise<void>((resolve) => {
      waitQueue.push(() => resolve());
    });
  }
}

function releaseSlot(): void {
  activeRequests = Math.max(0, activeRequests - 1);
  const next = waitQueue.shift();
  if (next) next();
}

/**
 * Gates outbound network work. Callers must serve session cache hits before invoking this.
 */
export async function withMarketDataClientGate<T>(work: () => Promise<T>): Promise<T> {
  assertNoNetworkCooldown(Date.now());
  await acquireSlot();
  try {
    assertNoNetworkCooldown(Date.now());
    return await work();
  } catch (error) {
    if (error instanceof MarketDataRequestError && error.isRateLimited()) {
      registerMarketDataClientCooldown(error.retryAfterHeader, Date.now());
    }
    throw error;
  } finally {
    releaseSlot();
  }
}