import type { ScreenerResultRow } from "./rows.ts";
import type { SymbolFreeFloatRow } from "../market-data/symbol-free-float-store.ts";

const MAX_FLOAT_AGE_MS = 45 * 24 * 60 * 60 * 1000;

export function isStaleFloatObservation(row: SymbolFreeFloatRow, nowMs: number): boolean {
  const observedMs = Date.parse(row.observed_at);
  if (!Number.isFinite(observedMs)) return true;
  return nowMs - observedMs > MAX_FLOAT_AGE_MS;
}

export function overlayVerifiedFloatOnScreenerRows(
  rows: ScreenerResultRow[],
  floats: ReadonlyMap<string, SymbolFreeFloatRow>,
  nowMs: number,
): ScreenerResultRow[] {
  if (floats.size === 0) return rows;
  return rows.map((row) => {
    const cached = floats.get(row.symbol.trim().toUpperCase());
    if (!cached || cached.provider_status !== "ok" || isStaleFloatObservation(cached, nowMs)) {
      return row;
    }
    if (cached.float_shares <= 0) return row;
    return { ...row, float_shares: cached.float_shares };
  });
}