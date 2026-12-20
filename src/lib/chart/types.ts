/**
 * Canonical chart contracts for Stocksist visual intelligence (VI-01).
 * Renderers and pages consume these types; they must not live on a chart component.
 */

export const CHART_SERIES_TYPES = ["area", "line", "candlestick", "heikinashi"] as const;
export type ChartSeriesType = (typeof CHART_SERIES_TYPES)[number];

export const CHART_RENDERERS = ["lightweight", "tradecanvas"] as const;
export type ChartRendererId = (typeof CHART_RENDERERS)[number];

/** Intervals the product may request. Availability still depends on the delayed feed. */
export const CHART_INTERVALS = ["1m", "5m", "15m", "30m", "1h", "1d"] as const;
export type ChartIntervalId = (typeof CHART_INTERVALS)[number];

export const MARKET_SESSIONS = ["regular", "extended", "closed", "unknown"] as const;
export type MarketSessionId = (typeof MARKET_SESSIONS)[number];

export const DATA_DELAY_CLASSES = ["delayed", "realtime", "unknown"] as const;
export type DataDelayClass = (typeof DATA_DELAY_CLASSES)[number];

export const CHART_INDICATORS = [
  "volume",
  "sma20",
  "sma50",
  "sma200",
  "ema20",
  "vwap",
  "rsi",
  "macd",
] as const;
export type ChartIndicatorId = (typeof CHART_INDICATORS)[number];

export const CHART_ANNOTATION_TYPES = [
  "signal",
  "entry",
  "exit",
  "stop",
  "target",
  "catalyst",
  "filing",
  "support",
  "resistance",
  "risk_zone",
] as const;
export type ChartAnnotationType = (typeof CHART_ANNOTATION_TYPES)[number];

export const CHART_ANNOTATION_SOURCES = [
  "radar",
  "nautilus",
  "deterministic_indicator",
  "ai_inference",
] as const;
export type ChartAnnotationSource = (typeof CHART_ANNOTATION_SOURCES)[number];

export const CORPORATE_ACTION_ADJUSTMENTS = ["split", "dividend", "none", "unknown"] as const;
export type CorporateActionAdjustment = (typeof CORPORATE_ACTION_ADJUSTMENTS)[number];

/**
 * Lightweight-charts bar time:
 * - `YYYY-MM-DD` for daily / business-day series
 * - UTC unix seconds for intraday bars (must stay distinct within a day)
 */
export interface OHLCVData {
  time: string | number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

/** Canonical bar with a stable UTC millisecond identity. */
export interface CanonicalBar {
  utcMs: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface ChartFreshness {
  lastBarUtcMs: number | null;
  sourceAsOfMs: number | null;
  delayClass: DataDelayClass;
  session: MarketSessionId;
  usesPriorSessionFallback: boolean;
  dataTimestamp: string | null;
}

export interface ChartAnnotation {
  symbol: string;
  timeframe: ChartIntervalId;
  barTimestampMs: number;
  barRangeToMs?: number;
  type: ChartAnnotationType;
  evidenceIds: string[];
  provenance: string;
  source: ChartAnnotationSource;
  label?: string;
}

export type FactClass = "fact" | "calculated_indicator" | "model_inference" | "unavailable";
