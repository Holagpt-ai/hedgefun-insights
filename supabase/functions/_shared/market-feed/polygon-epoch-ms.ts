/**
 * Canonical Polygon/Massive epoch normalization (shared Edge).
 * Magnitude bands match `market-cache-record.coerceEpochMs` / worker `providerTimestampMs`.
 */

import { coerceEpochMs } from "../market-data/market-cache-record.ts";

export { coerceEpochMs };

/** Reject observations more than this far ahead of wall clock. */
export const PROVIDER_FUTURE_SKEW_MS = 5 * 60_000;

export function polygonEpochToMs(
  raw: unknown,
  nowMs: number = Date.now(),
): number | null {
  if (!Number.isFinite(nowMs)) return null;
  const ms = coerceEpochMs(raw);
  if (ms === null) return null;
  if (ms > nowMs + PROVIDER_FUTURE_SKEW_MS) return null;
  return ms;
}