/**
 * Backward-compatible screener_results reads.
 *
 * Rollout: apply migration (rvol_5m column) before selecting it.
 * Pre-migration callers omit the column without failing the whole load.
 */

import { supabase } from "@/integrations/supabase/client";
import type { ScreenerResultRow } from "@/lib/screeners/contract";
import { MAX_ROWS_FETCH } from "@/lib/screeners/contract";

export const SCREENER_RESULTS_MANAGED_TABS = [
  "day_trade_radar",
  "gappers",
  "volume_spikes",
  "gainers_losers",
  "unusual_volume",
  "new_highs_lows",
] as const;

export const SCREENER_RESULTS_SELECT_BASE = [
  "tab_id",
  "symbol",
  "company_name",
  "price",
  "change_percent",
  "volume",
  "avg_volume",
  "rvol",
  "float_shares",
  "gap_percent",
  "high_52w",
  "low_52w",
  "market_cap",
  "prior_session_volume",
  "volume_ratio_prior_session",
  "avg_volume_20d",
  "rvol_20d",
  "day_high",
  "day_low",
  "range_event",
  "provider_as_of",
  "sync_run_id",
  "updated_at",
].join(",");

export const SCREENER_RESULTS_SELECT_WITH_RVOL_5M =
  `${SCREENER_RESULTS_SELECT_BASE.replace(",updated_at", "")},rvol_5m,updated_at`;

function isMissingRvol5mColumnError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const message = String((error as { message?: unknown }).message ?? "").toLowerCase();
  return (
    message.includes("rvol_5m") &&
    (message.includes("does not exist") ||
      message.includes("could not find") ||
      message.includes("column"))
  );
}

export async function fetchScreenerResultsRows(): Promise<{
  resultRows: ScreenerResultRow[] | null;
  resultError: unknown;
}> {
  const withRvol5m = await supabase
    .from("screener_results")
    .select(SCREENER_RESULTS_SELECT_WITH_RVOL_5M)
    .in("tab_id", [...SCREENER_RESULTS_MANAGED_TABS])
    .order("tab_id", { ascending: true })
    .order("volume", { ascending: false })
    .order("symbol", { ascending: true })
    .limit(MAX_ROWS_FETCH);

  if (!withRvol5m.error) {
    return {
      resultRows: (withRvol5m.data ?? null) as unknown as ScreenerResultRow[] | null,
      resultError: null,
    };
  }

  if (!isMissingRvol5mColumnError(withRvol5m.error)) {
    return { resultRows: null, resultError: withRvol5m.error };
  }

  const base = await supabase
    .from("screener_results")
    .select(SCREENER_RESULTS_SELECT_BASE)
    .in("tab_id", [...SCREENER_RESULTS_MANAGED_TABS])
    .order("tab_id", { ascending: true })
    .order("volume", { ascending: false })
    .order("symbol", { ascending: true })
    .limit(MAX_ROWS_FETCH);

  return {
    resultRows: (base.data ?? null) as unknown as ScreenerResultRow[] | null,
    resultError: base.error,
  };
}