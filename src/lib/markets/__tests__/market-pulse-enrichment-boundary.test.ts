import { describe, expect, it } from "vitest";
import { buildMarketPulseEnrichmentDraft } from "@/lib/markets/market-pulse-enrichment-boundary";
import type { MarketPulseIntelligenceRecord } from "@/lib/markets/market-pulse-contract";

function baseRecord(
  overrides: Partial<MarketPulseIntelligenceRecord> = {},
): MarketPulseIntelligenceRecord {
  return {
    symbol: "AAPL",
    name: "Apple",
    direction: "up",
    changePercent: 2.1,
    price: 100,
    volume: 1_000_000,
    movementLabel: "+2.1%",
    observationLine: "Observed move in delayed snapshot",
    observationTimeUnavailable: false,
    sessionEvidence: "delayed_snapshot",
    eventIdentity: "aapl-move",
    stockDetailPath: "/stocks/AAPL",
    movementContext: "verified_movement_unexplained",
    verifiedCatalyst: null,
    relatedHeadline: null,
    catalystEvidenceUrl: null,
    catalystEvidenceAt: null,
    aiExplanationText: null,
    aiVerificationState: "disabled",
    observationFreshnessMs: 60_000,
    ...overrides,
  };
}

describe("market pulse enrichment boundary", () => {
  it("keeps verified events non-causal", () => {
    const draft = buildMarketPulseEnrichmentDraft(
      baseRecord({
        movementContext: "verified_movement_with_event",
        verifiedCatalyst: {
          label: "Verified event",
          eventId: "evt-1",
          title: "Earnings date",
          sourceName: "Calendar",
          sourceUrl: null,
          eventDate: "2026-12-12",
          publishedAt: null,
          eventTimingLine: null,
          catalystPath: "/calendar",
          causationEstablished: false,
        },
      }),
    );
    expect(draft.causationEstablished).toBe(false);
    expect(draft.layers).toContain("verified_event");
    expect(draft.aiGenerationDisabled).toBe(true);
  });

  it("labels unexplained movement honestly", () => {
    const draft = buildMarketPulseEnrichmentDraft(baseRecord());
    expect(draft.layers).toContain("unknown_cause");
    expect(draft.verifiedEventLine).toBeNull();
  });
});