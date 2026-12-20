import { describe, expect, it } from "vitest";
import { buildIntelligenceContextEnvelope } from "@/lib/visual-intelligence/envelope";
import {
  buildHomepageQuestion,
  mapEnvelopeToHomepageContext,
  resolveHomepageModelTier,
} from "@/lib/visual-intelligence/homepage-bridge";

const envelope = buildIntelligenceContextEnvelope({
  surface: "screener",
  instrument: { symbol: "AAPL", kind: "equity" },
  timeframe: { interval: "5m", rangeId: "1D" },
  visibleWindow: { fromUtcMs: 0, toUtcMs: 1000, barCount: 12 },
  session: {
    id: "regular",
    delayClass: "delayed",
    lastBarUtcMs: 1000,
    sourceAsOfMs: 1000,
  },
  indicators: [{ id: "vwap", factClass: "calculated_indicator", value: 10, asOfBarUtcMs: 1000 }],
  annotations: [],
  evidence: [{ id: "11111111-1111-1111-1111-111111111111", kind: "news", publishedAt: null, sourceUrl: null }],
  user: { locale: "en", analysisTier: "fast" },
})!;

describe("homepage intelligence bridge", () => {
  it("maps symbol and news contexts for the existing Edge contract", () => {
    expect(mapEnvelopeToHomepageContext(envelope)).toEqual({
      kind: "news",
      id: "11111111-1111-1111-1111-111111111111",
    });
    const symbolOnly = buildIntelligenceContextEnvelope({
      surface: envelope.surface,
      instrument: envelope.instrument,
      timeframe: envelope.timeframe,
      visibleWindow: envelope.visibleWindow,
      session: envelope.session,
      indicators: envelope.indicators,
      annotations: [],
      evidence: [],
      user: envelope.user,
    })!;
    expect(mapEnvelopeToHomepageContext(symbolOnly)).toEqual({ kind: "symbol", symbol: "AAPL" });
  });

  it("appends bounded structured context without claiming realtime", () => {
    const question = buildHomepageQuestion(envelope, "Why is AAPL moving?");
    expect(question).toMatch(/Why is AAPL moving\?/);
    expect(question).toMatch(/\[stocksist-envelope:v1\]/);
    expect(question).toMatch(/"delayClass":"delayed"/);
    expect(question.length).toBeLessThanOrEqual(1500);
  });

  it("respects analysis tier routing hints", () => {
    expect(resolveHomepageModelTier(envelope)).toBe("fast");
    expect(resolveHomepageModelTier({ ...envelope, user: { ...envelope.user, analysisTier: "deep" } })).toBe("deep");
  });
});