import { assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { earningsDedupeKey } from "../catalyst/contract.ts";
import { collectIntelDistributionProspectiveDedupeKeys } from "./intel-distribution-prospective-dedupe.ts";
import type { CanonicalEvent, EvidenceRecord, TickerLink } from "./types.ts";

const EVENT_ID = "evt-dedupe-1";

function bundle(): {
  event: CanonicalEvent;
  tickers: TickerLink[];
  evidence: EvidenceRecord[];
  persistMetadata: Record<string, unknown>;
} {
  return {
    event: {
      id: EVENT_ID,
      canonicalKey: "canon-dedupe",
      title: "Acme reports fourth quarter results",
      summary: null,
      announcementSummary: null,
      eventType: "EARNINGS",
      eventSubtype: null,
      lifecycle: "announced",
      catalystState: "IMMEDIATE",
      firstDiscoveredAt: "2026-07-30T20:00:00.000Z",
      sourcePublishedAt: "2026-07-30T20:00:00.000Z",
      scheduledStartAt: null,
      scheduledEndAt: null,
      scheduledDate: "2026-08-25",
      announcementAt: "2026-07-30T20:00:00.000Z",
      effectiveAt: null,
      timingBucket: "regular_session",
      verificationState: "VERIFIED_PRIMARY",
      evidenceConfidence: 90,
      materiality: 80,
      timingUrgency: 70,
      reactionScore: null,
      priorityScore: 75,
      attributionConfidence: 90,
      distributionStatus: "ready",
      lifecycleLog: [],
      scoreComponents: {},
    },
    tickers: [{
      id: "t1",
      eventId: EVENT_ID,
      ticker: "ACME",
      relation: "PRIMARY",
      confidence: 95,
      isPrimary: true,
      evidenceNote: null,
    }],
    evidence: [{
      id: "e1",
      eventId: EVENT_ID,
      rawItemId: "r1",
      sourceId: "s1",
      authorityKey: "acme-ir",
      evidenceTier: "TIER_1_PRIMARY",
      evidenceRole: "primary",
      canonicalUrl: "https://ir.acme.test/news",
      contentHash: "hash",
      publishedAt: "2026-07-30T20:00:00.000Z",
      conflict: false,
    }],
    persistMetadata: { earnings_disposition: "results_reported" },
  };
}

Deno.test("prospective dedupe keys include scheduled earnings calendar date", () => {
  const keys = collectIntelDistributionProspectiveDedupeKeys(bundle());
  assert(keys.includes(earningsDedupeKey("ACME", "2026-07-30")));
  assert(keys.includes(earningsDedupeKey("ACME", "2026-08-25")));
});