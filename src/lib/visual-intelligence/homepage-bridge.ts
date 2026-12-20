import type { HomepageContext } from "@/lib/homepage/homepage-intelligence";
import type { IntelligenceContextEnvelope } from "./envelope";

const ENVELOPE_SUFFIX_RE = /\n\n\[stocksist-envelope:v1\][\s\S]*$/;

/** Maps structured envelopes onto the existing homepage-intelligence context contract. */
export function mapEnvelopeToHomepageContext(
  envelope: IntelligenceContextEnvelope,
): HomepageContext | null {
  const news = envelope.evidence.find((row) => row.kind === "news" && row.id);
  if (news) return { kind: "news", id: news.id };
  const filing = envelope.evidence.find((row) => row.kind === "filing" && row.id);
  if (filing) return { kind: "filing", id: filing.id };
  if (envelope.instrument.symbol) return { kind: "symbol", symbol: envelope.instrument.symbol };
  return null;
}

function boundedEnvelopeAttachment(envelope: IntelligenceContextEnvelope): string {
  const payload = {
    surface: envelope.surface,
    interval: envelope.timeframe.interval,
    rangeId: envelope.timeframe.rangeId ?? null,
    barCount: envelope.visibleWindow.barCount,
    delayClass: envelope.session.delayClass,
    sourceAsOfMs: envelope.session.sourceAsOfMs,
    indicators: envelope.indicators.slice(0, 8).map((row) => ({
      id: row.id,
      factClass: row.factClass,
      value: row.value,
    })),
    evidence: envelope.evidence.slice(0, 6).map((row) => ({
      kind: row.kind,
      id: row.id,
      publishedAt: row.publishedAt,
    })),
  };
  const json = JSON.stringify(payload);
  const max = 1200;
  const body = json.length > max ? `${json.slice(0, max)}…` : json;
  return `\n\n[stocksist-envelope:v1] ${body}`;
}

export function buildHomepageQuestion(
  envelope: IntelligenceContextEnvelope,
  question: string,
): string {
  const base = question.trim();
  const withoutOld = base.replace(ENVELOPE_SUFFIX_RE, "");
  return `${withoutOld}${boundedEnvelopeAttachment(envelope)}`.slice(0, 1500);
}

export function resolveHomepageModelTier(
  envelope: IntelligenceContextEnvelope,
): "fast" | "standard" | "deep" {
  if (envelope.user.analysisTier === "deep") return "deep";
  if (envelope.user.analysisTier === "standard") return "standard";
  return "fast";
}