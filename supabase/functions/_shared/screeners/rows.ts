// Map volume-first Polygon tickers to screener_results row shapes.
// Legacy rvol / avg_volume are always null — use volume_ratio_prior_session /
// prior_session_volume instead. Float / market_cap remain unavailable on published rows.
// 52-week fields and range_event are populated only for New Highs/Lows.

import {
  changePercentVsPriorRegularClose,
  dayHighLow,
  extendedSessionLastPrice,
  gapPercent,
  normalizeSymbol,
  parseProviderAsOf,
  type PolygonTicker,
  priorSessionVolume,
  regularChangePercent,
  regularClose,
  type ScreenerTabId,
} from "./selection.ts";
import {
  sessionQualificationVolume,
  volumeContextFromMeta,
  type SessionVolumeCache,
} from "./session-volume.ts";
import {
  extendedQuoteSemanticsForTicker,
  gapPercentForTabContext,
  type TabSelectionOpts,
} from "./selection.ts";
import type { NhlClassification, RangeEvent } from "./new-highs-lows.ts";
import {
  type VolumeBaselineQuote,
  rvol20dFromBaseline,
} from "./volume-baseline.ts";

export type ScreenerResultRow = {
  tab_id: string;
  symbol: string;
  company_name: string;
  price: number | null;
  change_percent: number | null;
  volume: number | null;
  /** Legacy — always null in new generations. */
  avg_volume: null;
  /** Legacy — always null in new generations. */
  rvol: null;
  float_shares: number | null;
  gap_percent: number | null;
  high_52w: number | null;
  low_52w: number | null;
  range_event: RangeEvent | null;
  market_cap: null;
  prior_session_volume: number | null;
  volume_ratio_prior_session: number | null;
  day_high: number | null;
  day_low: number | null;
  avg_volume_20d: number | null;
  rvol_20d: number | null;
  /** Standard tabs: observation-aligned Radar V2 5m RVOL when available at publish. */
  rvol_5m?: number | null;
  provider_as_of: string;
  sync_run_id: string;
  updated_at: string;
};

const RVOL_20D_TAB_IDS = new Set([
  "day_trade_radar",
  "volume_spikes",
  "unusual_volume",
  "gainers_losers",
]);

export function easternTradingDateFromMs(nowMs: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(nowMs));
}

export function attachRvol20dToRows(
  rows: ScreenerResultRow[],
  baselines: Map<string, VolumeBaselineQuote>,
  tradingDate: string,
): ScreenerResultRow[] {
  return rows.map((row) => {
    if (!RVOL_20D_TAB_IDS.has(row.tab_id)) {
      return { ...row, avg_volume_20d: null, rvol_20d: null };
    }
    const baseline = baselines.get(row.symbol) ?? null;
    const metrics = rvol20dFromBaseline(row.volume, baseline, tradingDate);
    return {
      ...row,
      avg_volume_20d: metrics.avg_volume_20d,
      rvol_20d: metrics.rvol_20d,
    };
  });
}

export type NameLookup = (symbol: string) => string;

export type GenerationMeta = {
  syncedAt: string;
  syncRunId: string;
  nowMs: number;
  /** Server clock extended sync (logging / legacy). */
  extendedSession?: boolean;
  /** Per-ticker observation session for volume, gap, and move fields. */
  observationSessionFields?: boolean;
  sessionVolumeCache?: SessionVolumeCache;
};

/** Volume columns persist as integers. */
function persistedVolume(value: number | null): number | null {
  return value === null ? null : Math.round(value);
}

/**
 * Prior-session volume keeps the positive-value requirement after rounding so
 * the prior/ratio pair is never half-populated.
 */
function persistedPriorVolume(value: number | null): number | null {
  const rounded = persistedVolume(value);
  return rounded !== null && rounded > 0 ? rounded : null;
}

/** One-decimal ratio from persisted integer volumes (mirrors frontend contract). */
export function expectedVolumeRatio(volume: number, prior: number): number {
  return Math.round((volume / prior) * 10) / 10;
}

/**
 * Persist prior volume and one-decimal ratio as one optional pair.
 * Derived from persisted integer volumes so a reader recomputing the ratio
 * from the stored volume columns gets the same number back.
 *
 * A tiny positive quotient that rounds to 0.0 is omitted entirely (null/null)
 * rather than writing a zero ratio the database rejects. Never clamp to 0.1.
 */
function persistedPriorRatioPair(
  volume: number | null,
  rawPrior: number | null,
): {
  prior_session_volume: number | null;
  volume_ratio_prior_session: number | null;
} {
  const prior = persistedPriorVolume(rawPrior);
  if (volume === null || !(volume > 0) || prior === null) {
    return { prior_session_volume: null, volume_ratio_prior_session: null };
  }
  const ratio = volume / prior;
  if (!Number.isFinite(ratio) || !(ratio > 0)) {
    return { prior_session_volume: null, volume_ratio_prior_session: null };
  }
  const rounded = expectedVolumeRatio(volume, prior);
  if (!(rounded > 0)) {
    return { prior_session_volume: null, volume_ratio_prior_session: null };
  }
  return {
    prior_session_volume: prior,
    volume_ratio_prior_session: rounded,
  };
}

function baseRow(
  tabId: ScreenerTabId | "new_highs_lows",
  t: PolygonTicker,
  getName: NameLookup,
  meta: GenerationMeta,
): ScreenerResultRow {
  const sym = normalizeSymbol(t.ticker)!;
  const vol = persistedVolume(
    sessionQualificationVolume(t, volumeContextFromMeta(meta)),
  );
  const { prior_session_volume, volume_ratio_prior_session } =
    persistedPriorRatioPair(vol, priorSessionVolume(t));
  const range = dayHighLow(t);
  const providerAsOf = parseProviderAsOf(t.updated, meta.nowMs);
  if (providerAsOf === null) {
    throw new Error("provider_freshness_unavailable");
  }
  const tabOpts: TabSelectionOpts = {
    extendedSession: meta.extendedSession ?? false,
    observationSessionFields: meta.observationSessionFields ?? false,
    nowMs: meta.nowMs,
    sessionVolumeCache: meta.sessionVolumeCache,
  };
  const extended = extendedQuoteSemanticsForTicker(t, tabOpts);
  if (extended === null) {
    throw new Error("provider_freshness_unavailable");
  }
  const regularPrice = regularClose(t);
  const price = extended
    ? extendedSessionLastPrice(t) ?? regularPrice
    : regularPrice;
  const change_percent = extended
    ? changePercentVsPriorRegularClose(price, t)
    : regularChangePercent(t);

  // Regular session: price and change_percent both from day.c / prevDay.c.
  // Extended session: last vs prior regular close — never todaysChangePerc.
  return {
    tab_id: tabId,
    symbol: sym,
    company_name: getName(sym),
    price,
    change_percent,
    volume: vol,
    avg_volume: null,
    rvol: null,
    float_shares: null,
    gap_percent: gapPercentForTabContext(t, tabOpts),
    high_52w: null,
    low_52w: null,
    range_event: null,
    market_cap: null,
    prior_session_volume,
    volume_ratio_prior_session,
    day_high: range.high,
    day_low: range.low,
    avg_volume_20d: null,
    rvol_20d: null,
    provider_as_of: providerAsOf,
    sync_run_id: meta.syncRunId,
    updated_at: meta.syncedAt,
  };
}

export function mapDayTradeRadar(
  selected: PolygonTicker[],
  getName: NameLookup,
  meta: GenerationMeta,
): ScreenerResultRow[] {
  return selected.map((t) => {
    const row = baseRow("day_trade_radar", t, getName, meta);
    return { ...row, gap_percent: null };
  });
}

export function mapGappers(
  selected: PolygonTicker[],
  getName: NameLookup,
  meta: GenerationMeta,
): ScreenerResultRow[] {
  return selected.map((t) => {
    const row = baseRow("gappers", t, getName, meta);
    return row;
  });
}

export function mapVolumeSpikes(
  selected: PolygonTicker[],
  getName: NameLookup,
  meta: GenerationMeta,
): ScreenerResultRow[] {
  return selected.map((t) => {
    const row = baseRow("volume_spikes", t, getName, meta);
    return { ...row, gap_percent: null };
  });
}

export function mapGainersLosers(
  selected: PolygonTicker[],
  getName: NameLookup,
  meta: GenerationMeta,
): ScreenerResultRow[] {
  return selected.map((t) => {
    const row = baseRow("gainers_losers", t, getName, meta);
    return { ...row, gap_percent: null };
  });
}

export function mapUnusualVolume(
  selected: PolygonTicker[],
  getName: NameLookup,
  meta: GenerationMeta,
): ScreenerResultRow[] {
  return selected.map((t) => {
    const row = baseRow("unusual_volume", t, getName, meta);
    return { ...row, gap_percent: null };
  });
}

export function mapNewHighsLows(
  selected: NhlClassification[],
  getName: NameLookup,
  meta: GenerationMeta,
): ScreenerResultRow[] {
  return selected.map((item) => {
    const row = baseRow("new_highs_lows", item.ticker, getName, meta);
    return {
      ...row,
      gap_percent: null,
      high_52w: item.high_52w,
      low_52w: item.low_52w,
      range_event: item.range_event,
    };
  });
}

export function mapTabRows(
  tabId: Exclude<ScreenerTabId, "new_highs_lows">,
  selected: PolygonTicker[],
  getName: NameLookup,
  meta: GenerationMeta,
): ScreenerResultRow[] {
  switch (tabId) {
    case "day_trade_radar":
      return mapDayTradeRadar(selected, getName, meta);
    case "gappers":
      return mapGappers(selected, getName, meta);
    case "volume_spikes":
      return mapVolumeSpikes(selected, getName, meta);
    case "gainers_losers":
      return mapGainersLosers(selected, getName, meta);
    case "unusual_volume":
      return mapUnusualVolume(selected, getName, meta);
  }
}
