import type { ChartFreshness, OHLCVData } from "@/lib/chart/types";
import type { NormalizedBar } from "@/lib/stock-chart/normalize-bars";
import {
  buildIntelligenceContextEnvelope,
  type EnvelopeEvidenceRef,
  type IntelligenceContextEnvelope,
  type IntelligenceSurface,
} from "./envelope";
import type { VisualIntelligenceLang } from "./copy";

export function chartFreshnessFromBars(
  bars: NormalizedBar[],
  usesPriorSessionFallback = false,
): ChartFreshness {
  const last = bars[bars.length - 1];
  const lastBarUtcMs = last?.utcMs ?? null;
  return {
    lastBarUtcMs,
    sourceAsOfMs: lastBarUtcMs,
    delayClass: "delayed",
    session: "regular",
    usesPriorSessionFallback,
    dataTimestamp: lastBarUtcMs != null ? new Date(lastBarUtcMs).toISOString() : null,
  };
}

export function buildSymbolEnvelope(input: {
  symbol: string;
  surface: IntelligenceSurface;
  lang?: VisualIntelligenceLang;
  interval?: "5m" | "1d";
  rangeId?: string;
  series?: OHLCVData[];
  freshness?: ChartFreshness;
  instrumentKind?: "equity" | "etf";
  evidence?: EnvelopeEvidenceRef[];
}): IntelligenceContextEnvelope | null {
  const series = input.series ?? [];
  const last = series[series.length - 1];
  const first = series[0];
  const freshness = input.freshness ?? {
    lastBarUtcMs: last && typeof last.time === "number" ? last.time * 1000 : null,
    sourceAsOfMs: null,
    delayClass: "delayed" as const,
    session: "regular" as const,
    usesPriorSessionFallback: false,
    dataTimestamp: null,
  };
  return buildIntelligenceContextEnvelope({
    surface: input.surface,
    instrument: { symbol: input.symbol, kind: input.instrumentKind ?? "equity" },
    timeframe: { interval: input.interval ?? "5m", rangeId: input.rangeId },
    visibleWindow: {
      fromUtcMs: first && typeof first.time === "number" ? first.time * 1000 : 0,
      toUtcMs: last && typeof last.time === "number" ? last.time * 1000 : freshness.lastBarUtcMs ?? 0,
      barCount: series.length,
    },
    session: {
      id: freshness.session,
      delayClass: freshness.delayClass,
      lastBarUtcMs: freshness.lastBarUtcMs,
      sourceAsOfMs: freshness.sourceAsOfMs,
    },
    indicators: [],
    annotations: [],
    evidence: input.evidence ?? [],
    user: { locale: input.lang ?? "en", analysisTier: "fast" },
  });
}

export function symbolExplainQuestion(symbol: string, lang: VisualIntelligenceLang): string {
  return lang === "es"
    ? `¿Por qué se mueve ${symbol} hoy?`
    : `Why is ${symbol} moving today?`;
}

export function newsExplainQuestion(lang: VisualIntelligenceLang): string {
  return lang === "es"
    ? "Resume esta noticia y su relevancia para el mercado sin afirmar causalidad no respaldada."
    : "Summarize this news and its market relevance without asserting unsupported causality.";
}

export function filingExplainQuestion(lang: VisualIntelligenceLang): string {
  return lang === "es"
    ? "Resume este informe y los hechos divulgados clave."
    : "Summarize this filing and its key disclosed facts.";
}

export function heatmapExplainQuestion(symbol: string, lang: VisualIntelligenceLang): string {
  return lang === "es"
    ? `¿Qué muestra el mapa de calor para ${symbol}?`
    : `What does the heatmap show for ${symbol}?`;
}