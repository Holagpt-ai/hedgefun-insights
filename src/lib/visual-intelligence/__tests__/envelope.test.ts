import { describe, expect, it } from "vitest";
import {
  buildIntelligenceContextEnvelope,
  envelopeOmitsScreenshots,
  validateEvidenceLinks,
} from "@/lib/visual-intelligence/envelope";
import { prepareChartCopilotRequest, PUBLIC_ANALYST_ROUTE, CHART_COPILOT_ROUTE } from "@/lib/visual-intelligence/copilot";
import { publishVisualIntelligence, resetVisualIntelligenceBusForTests, subscribeVisualIntelligence } from "@/lib/visual-intelligence/action-bus";

describe("IntelligenceContextEnvelope", () => {
  const base = {
    surface: "chart" as const,
    instrument: { symbol: "AAPL" },
    timeframe: { interval: "5m" as const },
    visibleWindow: { fromUtcMs: 1, toUtcMs: 2, barCount: 20 },
    session: {
      id: "regular" as const,
      delayClass: "delayed" as const,
      lastBarUtcMs: 2,
      sourceAsOfMs: 2,
    },
    indicators: [{ id: "rsi", factClass: "calculated_indicator" as const, value: 55, asOfBarUtcMs: 2 }],
    annotations: [],
    evidence: [],
    user: { locale: "en" as const, analysisTier: "fast" as const },
  };

  it("builds a versioned envelope and rejects bad symbols", () => {
    const envelope = buildIntelligenceContextEnvelope(base);
    expect(envelope?.schema_version).toBe("1");
    expect(envelopeOmitsScreenshots(envelope!)).toBe(true);
    expect(buildIntelligenceContextEnvelope({ ...base, instrument: { symbol: "not a ticker!!" } })).toBeNull();
  });

  it("does not activate Chart Copilot or the public analyst route by default", () => {
    const envelope = buildIntelligenceContextEnvelope(base)!;
    expect(prepareChartCopilotRequest(envelope, "Explain AAPL", {})).toBeNull();
    expect(CHART_COPILOT_ROUTE).not.toBe(PUBLIC_ANALYST_ROUTE);
  });

  it("publishes structured actions on the contextual bus", () => {
    resetVisualIntelligenceBusForTests();
    const seen: string[] = [];
    const stop = subscribeVisualIntelligence((action) => seen.push(action.envelope.instrument.symbol));
    publishVisualIntelligence({
      intent: "explain",
      envelope: buildIntelligenceContextEnvelope(base)!,
      question: "What do the bars show?",
    });
    stop();
    expect(seen).toEqual(["AAPL"]);
  });

  it("drops non-https evidence URLs", () => {
    expect(validateEvidenceLinks([
      { id: "1", kind: "news", publishedAt: null, sourceUrl: "https://example.com/a" },
      { id: "2", kind: "news", publishedAt: null, sourceUrl: "http://example.com/b" },
    ])).toHaveLength(1);
  });
});
