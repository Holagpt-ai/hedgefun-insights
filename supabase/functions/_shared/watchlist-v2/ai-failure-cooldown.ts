// Batch G: throttle repeated Anthropic attempts for batch/trigger invocations after AI-class failures.

export const WATCHLIST_AI_FAILURE_COOLDOWN_MS = 30 * 60 * 1000;

const COOLDOWN_ERROR_CODES = new Set([
  "AI_PROVIDER_ERROR",
  "AI_AUTH",
  "AI_RATE_LIMITED",
  "AI_TIMEOUT",
  "AI_VALIDATION_FAILED",
]);

/** Batch/trigger retries must back off on market-data failures (e.g. illiquid LESL snapshots). */
const BATCH_MARKET_DATA_COOLDOWN_CODES = new Set([
  "RATE_LIMITED",
  "PROVIDER_TIMEOUT",
  "PROVIDER_ERROR",
  "UPSTREAM_ERROR",
]);

export type RecentAiFailureRow = {
  error_code: string | null;
  completed_at: string | null;
};

export function isWatchlistAiFailureCooldownCode(code: string | null | undefined): boolean {
  return typeof code === "string" && COOLDOWN_ERROR_CODES.has(code);
}

export function isWatchlistMarketDataFailureCooldownCode(code: string | null | undefined): boolean {
  return typeof code === "string" && BATCH_MARKET_DATA_COOLDOWN_CODES.has(code);
}

export function isWatchlistBatchFailureCooldownCode(code: string | null | undefined): boolean {
  return typeof code === "string" && (COOLDOWN_ERROR_CODES.has(code) || BATCH_MARKET_DATA_COOLDOWN_CODES.has(code));
}

export function isWithinAiFailureCooldown(
  row: RecentAiFailureRow | null | undefined,
  nowMs: number,
): boolean {
  if (!row?.completed_at || !isWatchlistBatchFailureCooldownCode(row.error_code)) return false;
  const completedMs = Date.parse(row.completed_at);
  if (!Number.isFinite(completedMs)) return false;
  return nowMs - completedMs < WATCHLIST_AI_FAILURE_COOLDOWN_MS;
}