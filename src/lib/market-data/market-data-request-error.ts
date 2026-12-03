export function parseHttpRetryAfterMs(header: string | null, nowMs = Date.now()): number {
  if (!header?.trim()) return 30_000;
  const trimmed = header.trim();
  const asSeconds = Number(trimmed);
  if (Number.isFinite(asSeconds) && asSeconds >= 0) {
    return Math.min(asSeconds * 1000, 120_000);
  }
  const asDate = Date.parse(trimmed);
  if (Number.isFinite(asDate) && asDate > nowMs) {
    return Math.min(asDate - nowMs, 120_000);
  }
  return 30_000;
}

export class MarketDataRequestError extends Error {
  readonly status: number;
  readonly retryAfterHeader: string | null;

  constructor(status: number, message: string, retryAfterHeader: string | null) {
    super(message);
    this.name = "MarketDataRequestError";
    this.status = status;
    this.retryAfterHeader = retryAfterHeader;
  }

  isRateLimited(): boolean {
    return this.status === 429;
  }
}