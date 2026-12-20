import type {
  ChartAnnotation,
  ChartIntervalId,
  DataDelayClass,
  FactClass,
  MarketSessionId,
} from "@/lib/chart/types";

export const INTELLIGENCE_ENVELOPE_SCHEMA_VERSION = "1";

export const INTELLIGENCE_SURFACES = [
  "chart",
  "quick_view",
  "heatmap",
  "radar",
  "screener",
  "watchlist",
  "news",
  "filing",
  "calendar",
  "journal",
] as const;
export type IntelligenceSurface = (typeof INTELLIGENCE_SURFACES)[number];

export const ANALYSIS_TIERS = ["fast", "standard", "deep"] as const;
export type AnalysisTier = (typeof ANALYSIS_TIERS)[number];

export interface EnvelopeIndicator {
  id: string;
  factClass: Extract<FactClass, "calculated_indicator" | "unavailable">;
  value: number | null;
  asOfBarUtcMs: number | null;
}

export interface EnvelopeEvidenceRef {
  id: string;
  kind: "catalyst" | "news" | "filing" | "radar" | "journal";
  publishedAt: string | null;
  sourceUrl: string | null;
}

export interface IntelligenceContextEnvelope {
  schema_version: typeof INTELLIGENCE_ENVELOPE_SCHEMA_VERSION;
  surface: IntelligenceSurface;
  instrument: {
    symbol: string;
    venue?: string;
    kind?: "equity" | "etf";
  };
  timeframe: {
    interval: ChartIntervalId;
    rangeId?: string;
  };
  visibleWindow: {
    fromUtcMs: number;
    toUtcMs: number;
    barCount: number;
  };
  session: {
    id: MarketSessionId;
    delayClass: DataDelayClass;
    lastBarUtcMs: number | null;
    sourceAsOfMs: number | null;
  };
  indicators: EnvelopeIndicator[];
  annotations: ChartAnnotation[];
  radar?: {
    signalId: string;
    detectedAt: string;
  };
  evidence: EnvelopeEvidenceRef[];
  historicalMatchIds?: string[];
  journal?: {
    authorized: true;
    entryId: string;
  };
  user: {
    locale: "en" | "es";
    analysisTier: AnalysisTier;
    plan?: string;
  };
  requestedAt: string;
}

const SYMBOL_RE = /^[A-Z][A-Z0-9.-]{0,9}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidEnvelopeSymbol(symbol: string): boolean {
  return SYMBOL_RE.test(symbol);
}

export function buildIntelligenceContextEnvelope(
  input: Omit<IntelligenceContextEnvelope, "schema_version" | "requestedAt"> & {
    requestedAt?: string;
  },
): IntelligenceContextEnvelope | null {
  const symbol = input.instrument.symbol.trim().toUpperCase();
  if (!isValidEnvelopeSymbol(symbol)) return null;
  if (input.visibleWindow.barCount < 0) return null;
  if (input.journal && !input.journal.authorized) return null;
  return {
    ...input,
    instrument: { ...input.instrument, symbol },
    schema_version: INTELLIGENCE_ENVELOPE_SCHEMA_VERSION,
    requestedAt: input.requestedAt ?? new Date().toISOString(),
    journal: input.journal?.authorized ? input.journal : undefined,
  };
}

export function envelopeOmitsScreenshots(envelope: IntelligenceContextEnvelope): boolean {
  const serialized = JSON.stringify(envelope);
  return !/screenshot|image\/png|image\/jpeg|data:image/i.test(serialized);
}

export function validateEvidenceLinks(evidence: EnvelopeEvidenceRef[]): EnvelopeEvidenceRef[] {
  return evidence.filter((row) => {
    if (row.kind === "journal" && !UUID_RE.test(row.id)) return false;
    if (!row.sourceUrl) return true;
    try {
      const url = new URL(row.sourceUrl);
      return url.protocol === "https:" && !url.username && !url.password;
    } catch {
      return false;
    }
  });
}
