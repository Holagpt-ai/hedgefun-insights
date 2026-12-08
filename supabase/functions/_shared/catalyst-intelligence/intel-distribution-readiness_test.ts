import { assertEquals } from "https://deno.land/std@0.224.0/assert/assert_equals.ts";
import { assessIntelDistributionReadiness } from "./intel-distribution-readiness.ts";
import type { CanonicalEvent, EvidenceRecord, TickerLink } from "./types.ts";

const NOW = new Date("2026-10-26T14:00:00.000Z");

function event(partial: Partial<CanonicalEvent> = {}): CanonicalEvent {
  return {
    id: "evt-1",
    canonicalKey: "canon-1",
    title: "Acme announces contract",
    summary: null,
    announcementSummary: "Material contract.",
    eventType: partial.eventType ?? "CONTRACT",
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
    verificationState: partial.verificationState ?? "VERIFIED_PRIMARY",
    evidenceConfidence: 90,
    materiality: 80,
    timingUrgency: 70,
    reactionScore: null,
    priorityScore: 75,
    attributionConfidence: 90,
    distributionStatus: partial.distributionStatus ?? "observation",
    lifecycleLog: [],
    scoreComponents: {},
    ...partial,
  };
}

const tickers: TickerLink[] = [{
  id: "t1",
  eventId: "evt-1",
  ticker: "ACME",
  relation: "PRIMARY",
  confidence: 95,
  isPrimary: true,
  evidenceNote: null,
}];

const evidence: EvidenceRecord[] = [{
  id: "e1",
  eventId: "evt-1",
  rawItemId: "r1",
  sourceId: "s1",
  authorityKey: "acme-ir",
  evidenceTier: "TIER_1_PRIMARY",
  evidenceRole: "primary",
  canonicalUrl: "https://ir.acme.test/news/contract",
  contentHash: "hash",
  publishedAt: "2026-10-26T13:00:00.000Z",
  conflict: false,
}];

Deno.test("readiness — observation with verified evidence can promote", () => {
  const res = assessIntelDistributionReadiness({
    event: event(),
    tickers,
    evidence,
    now: NOW,
    sourceType: "COMPANY_IR",
    evidenceProvenance: "non_sec",
  });
  assertEquals(res.promote, true);
});

Deno.test("readiness — SEC filing frozen", () => {
  const res = assessIntelDistributionReadiness({
    event: event({ eventType: "SEC_FILING" }),
    tickers,
    evidence,
    now: NOW,
    sourceType: "SEC_FILINGS",
    evidenceProvenance: "sec_derived",
  });
  assertEquals(res.promote, false);
  assertEquals(res.rejectCode, "sec_frozen");
});

Deno.test("readiness — unverified stays observation", () => {
  const res = assessIntelDistributionReadiness({
    event: event({ verificationState: "UNVERIFIED" }),
    tickers,
    evidence,
    now: NOW,
    sourceType: "NEWS_PR",
    evidenceProvenance: "non_sec",
  });
  assertEquals(res.promote, false);
  assertEquals(res.rejectCode, "blocked_verification");
});