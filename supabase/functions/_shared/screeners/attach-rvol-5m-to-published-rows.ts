import {
  overlayCanonicalIntradayMetrics,
  type IntradayMetricDonor,
} from "./screener-radar-intraday-overlay.ts";
import type { ScreenerResultRow } from "./rows.ts";

/** Standard scanner tabs that may persist rvol_5m (not day_trade_radar — Radar-native). */
export const SCREENER_RVOL_5M_PUBLISH_TAB_IDS = new Set([
  "gappers",
  "volume_spikes",
  "gainers_losers",
  "unusual_volume",
  "new_highs_lows",
]);

function normalizePersistedRvol5m(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100) / 100;
}

export function attachPersistedRvol5mToRows(
  rows: ScreenerResultRow[],
  donors: readonly IntradayMetricDonor[],
): ScreenerResultRow[] {
  const eligible = rows.map((row) =>
    SCREENER_RVOL_5M_PUBLISH_TAB_IDS.has(row.tab_id)
      ? row
      : { ...row, rvol_5m: null as number | null },
  );

  const overlaid = donors.length > 0
    ? overlayCanonicalIntradayMetrics(eligible, donors)
    : eligible;

  return overlaid.map((row) => {
    if (!SCREENER_RVOL_5M_PUBLISH_TAB_IDS.has(row.tab_id)) {
      const { rvol_5m: _drop, ...rest } = row as ScreenerResultRow & {
        rvol_5m?: number | null;
      };
      return rest as ScreenerResultRow;
    }
    const extended = row as ScreenerResultRow & { rvol_5m?: number | null };
    return {
      ...row,
      rvol_5m: normalizePersistedRvol5m(extended.rvol_5m),
    };
  });
}