import {
  CHART_INTERVALS,
  CHART_RENDERERS,
  type ChartIntervalId,
  type ChartRendererId,
} from "@/lib/chart/types";

/** Default production renderer. TradeCanvas stays a disabled candidate. */
export const DEFAULT_CHART_RENDERER: ChartRendererId = "lightweight";

export const CHART_RENDERER_ENV = "VITE_STOCKSIST_CHART_RENDERER";
export const CHART_COPILOT_ENV = "VITE_STOCKSIST_CHART_COPILOT_ENABLED";
export const CHART_WORKSPACE_PREFS_KEY = "stocksist.chart.workspace.v1";

export const CHART_FEED_LIMITS = {
  hoverPrefetchConcurrency: 2,
  maxCachedSeries: 40,
  barsFallbackMaxAgeSeconds: 60,
} as const;

export const SUPPORTED_CHART_INTERVALS: readonly ChartIntervalId[] = CHART_INTERVALS;

export function parseChartRenderer(raw: string | undefined | null): ChartRendererId {
  const value = (raw ?? "").trim().toLowerCase();
  return CHART_RENDERERS.includes(value as ChartRendererId)
    ? (value as ChartRendererId)
    : DEFAULT_CHART_RENDERER;
}

export function resolveChartRenderer(
  env: Record<string, string | boolean | undefined> = import.meta.env as Record<string, string | boolean | undefined>,
): ChartRendererId {
  const raw = env[CHART_RENDERER_ENV];
  return parseChartRenderer(typeof raw === "string" ? raw : undefined);
}

/** TradeCanvas is never the production default. Only an explicit env value enables the candidate. */
export function isTradeCanvasCandidateEnabled(
  env?: Record<string, string | boolean | undefined>,
): boolean {
  return resolveChartRenderer(env) === "tradecanvas";
}

export function isChartCopilotEnabled(
  env: Record<string, string | boolean | undefined> = import.meta.env as Record<string, string | boolean | undefined>,
): boolean {
  return env[CHART_COPILOT_ENV] === "true";
}
