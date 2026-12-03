import { getTickerSnapshot, peekCachedTickerSnapshot } from "@/lib/polygon";
import {
  MarketDataRequestError,
  parseHttpRetryAfterMs,
} from "@/lib/market-data/market-data-request-error";

/** Match Batch 37 snapshot window budget — avoid parallel quote stampedes from public screener pages. */
export const SCREENER_ANON_SNAPSHOT_MAX_CONCURRENT = 3;
export const SCREENER_ANON_SNAPSHOT_MAX_AUTO_REQUESTS = 12;

let marketDataCooldownUntilMs = 0;

export function marketDataCooldownRemainingMs(nowMs = Date.now()): number {
  return Math.max(0, marketDataCooldownUntilMs - nowMs);
}

export function registerMarketDataCooldown(retryAfterHeader: string | null, nowMs = Date.now()): void {
  const delay = parseHttpRetryAfterMs(retryAfterHeader, nowMs);
  marketDataCooldownUntilMs = Math.max(marketDataCooldownUntilMs, nowMs + delay);
}

export function resetMarketDataCooldownForTests(): void {
  marketDataCooldownUntilMs = 0;
}

export async function runWithConcurrencyPool<T>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  if (items.length === 0) return;
  const limit = Math.max(1, concurrency);
  let index = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const i = index++;
      await worker(items[i]);
    }
  });
  await Promise.all(runners);
}

export type ScreenerAnonOverlayResult =
  | { symbol: string; kind: "cached" | "network" }
  | { symbol: string; kind: "rate_limited" }
  | { symbol: string; kind: "failed" };

export async function loadAnonScreenerSnapshots(
  symbols: string[],
  apply: (symbol: string, body: unknown) => void,
  nowMs = Date.now(),
): Promise<ScreenerAnonOverlayResult[]> {
  if (marketDataCooldownRemainingMs(nowMs) > 0) {
    return symbols.map((symbol) => ({ symbol, kind: "rate_limited" as const }));
  }

  const unique = [...new Set(symbols.map((s) => s.toUpperCase()))];
  const toRequest: string[] = [];
  const results: ScreenerAnonOverlayResult[] = [];

  for (const symbol of unique) {
    const cached = peekCachedTickerSnapshot(symbol);
    if (cached) {
      apply(symbol, cached);
      results.push({ symbol, kind: "cached" });
      continue;
    }
    toRequest.push(symbol);
  }

  const capped = toRequest.slice(0, SCREENER_ANON_SNAPSHOT_MAX_AUTO_REQUESTS);
  const skipped = toRequest.slice(SCREENER_ANON_SNAPSHOT_MAX_AUTO_REQUESTS);
  for (const symbol of skipped) {
    results.push({ symbol, kind: "failed" });
  }

  let rateLimitAbort = false;
  await runWithConcurrencyPool(capped, SCREENER_ANON_SNAPSHOT_MAX_CONCURRENT, async (symbol) => {
    if (rateLimitAbort || marketDataCooldownRemainingMs(nowMs) > 0) {
      results.push({ symbol, kind: "rate_limited" });
      return;
    }
    try {
      const body = await getTickerSnapshot(symbol);
      apply(symbol, body);
      results.push({ symbol, kind: "network" });
    } catch (error) {
      if (error instanceof MarketDataRequestError && error.isRateLimited()) {
        registerMarketDataCooldown(error.retryAfterHeader, nowMs);
        rateLimitAbort = true;
        results.push({ symbol, kind: "rate_limited" });
        return;
      }
      results.push({ symbol, kind: "failed" });
    }
  });

  return results;
}