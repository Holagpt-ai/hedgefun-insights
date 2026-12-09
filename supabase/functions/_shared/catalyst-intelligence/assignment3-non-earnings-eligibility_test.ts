import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { isIrEarningsScheduleAnnouncementHeadline } from "./ir-announcement-semantics.ts";
import { assessIntelDistributionEligibility } from "./distribution-eligibility.ts";
import type { CanonicalEvent, EvidenceRecord, TickerLink } from "./types.ts";

const NOW = new Date("2026-10-26T14:00:00.000Z");

function baseEvent(partial: Partial<CanonicalEvent> = {}): CanonicalEvent {
  return {
    id: "evt-product-1",
    canonicalKey: "canon-product-1",
    title: partial.title ?? "Acme to announce new platform partnership",
    summary: partial.summary ?? "Launch event scheduled for next month.",
    announcementSummary: null,
    eventType: partial.eventType ?? "PRODUCT_LAUNCH",
    eventSubtype: null,
    lifecycle: "announced",
    catalystState: "IMMEDIATE",
    firstDiscoveredAt: "2026-10-26T13:00:00.000Z",
    sourcePublishedAt: "2026-10-26T13:00:00.000Z",
    scheduledStartAt: null,
    scheduledEndAt: null,
    scheduledDate: null,
    announcementAt: "2026-10-26T13:00:00.000Z",
    effectiveAt: null,
    timingBucket: "regular_session",
    verificationState: "VERIFIED_PRIMARY",
    evidenceConfidence: 95,
    materiality: 80,
    timingUrgency: 70,
    reactionScore: null,
    priorityScore: 75,
    attributionConfidence: 90,
    distributionStatus: "ready",
    lifecycleLog: [],
    scoreComponents: {},
    ...partial,
  };
}

function tickers(): TickerLink[] {
  return [{
    id: "t1",
    eventId: "evt-product-1",
    ticker: "ACME",
    relation: "PRIMARY",
    confidence: 95,
    isPrimary: true,
    evidenceNote: null,
  }];
}

function evidence(): EvidenceRecord[] {
  return [{
    id: "e1",
    eventId: "evt-product-1",
    rawItemId: "r1",
    sourceId: "s1",
    authorityKey: "acme-ir",
    evidenceTier: "TIER_1_PRIMARY",
    evidenceRole: "primary",
    canonicalUrl: "https://ir.acme.test/news/launch",
    contentHash: "hash",
    publishedAt: "2026-10-26T13:00:00.000Z",
    conflict: false,
  }];
}

Deno.test("Assignment 3 — generic to announce is not earnings schedule language", () => {
  assertEquals(
    isIrEarningsScheduleAnnouncementHeadline("Acme to announce new cloud platform"),
    false,
  );
  assertEquals(
    isIrEarningsScheduleAnnouncementHeadline("Acme will announce strategic partnership"),
    false,
  );
});

Deno.test("Assignment 3 — product launch with future announce language stays eligible", () => {
  const result = assessIntelDistributionEligibility({
    event: baseEvent({
      eventType: "PRODUCT_LAUNCH",
      title: "Acme to announce new cloud platform on November 12",
    }),
    tickers: tickers(),
    evidence: evidence(),
    persistMetadata: {},
    evidenceProvenance: "non_sec",
    now: NOW,
  });
  assertEquals(result.eligible, true);
});

Deno.test("Assignment 3 — partnership with will announce language stays eligible", () => {
  const result = assessIntelDistributionEligibility({
    event: baseEvent({
      eventType: "PARTNERSHIP",
      title: "Acme and Beta will announce joint venture details",
    }),
    tickers: tickers(),
    evidence: evidence(),
    persistMetadata: {},
    evidenceProvenance: "non_sec",
    now: NOW,
  });
  assertEquals(result.eligible, true);
});

Deno.test("Assignment 3 — corporate news remains eligible with schedule wording", () => {
  const result = assessIntelDistributionEligibility({
    event: baseEvent({
      eventType: "OTHER_MATERIAL_EVENT",
      title: "Acme to announce investor day agenda",
      summary: "The company will host analysts next quarter.",
    }),
    tickers: tickers(),
    evidence: evidence(),
    persistMetadata: {},
    evidenceProvenance: "non_sec",
    now: NOW,
  });
  assertEquals(result.eligible, true);
});