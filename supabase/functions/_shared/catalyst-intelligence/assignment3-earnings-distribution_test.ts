import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { classifyIrEarningsDisposition } from "./ir-announcement-semantics.ts";
import {
  assessIntelDistributionEligibility,
} from "./distribution-eligibility.ts";
import {
  assessPublicFeedCollision,
  intelDistributionDedupeKey,
  projectIntelToPublicCatalystRow,
} from "./distribution-projection.ts";
import type { CanonicalEvent, EvidenceRecord, TickerLink } from "./types.ts";

const NOW = new Date("2026-10-25T14:00:00.000Z");
const EVENT_ID = "701edd3e-fb61-45f9-ab15-b00fbf1852eb";

function baseEvent(overrides: Partial<CanonicalEvent> = {}): CanonicalEvent {
  return {
    id: EVENT_ID,
    canonicalKey: "intu-earnings-schedule",
    title: "Intuit to Announce Fiscal 2026 Results on Aug. 25, 2026",
    summary: "Company news release.",
    announcementSummary: null,
    eventType: "EARNINGS",
    eventSubtype: null,
    lifecycle: "announced",
    catalystState: "IMMEDIATE",
    verificationState: "VERIFIED_PRIMARY",
    distributionStatus: "ready",
    materiality: 80,
    firstDiscoveredAt: "2026-07-30T12:00:00.000Z",
    sourcePublishedAt: "2026-07-30T13:00:00.000Z",
    announcementAt: "2026-07-30T13:00:00.000Z",
    scheduledDate: "2026-08-25",
    scheduledStartAt: null,
    scheduledEndAt: null,
    effectiveAt: null,
    timingBucket: "regular_session",
    evidenceConfidence: 95,
    timingUrgency: 70,
    reactionScore: null,
    priorityScore: 75,
    attributionConfidence: 90,
    lifecycleLog: [],
    scoreComponents: {},
    ...overrides,
  };
}

function tickers(): TickerLink[] {
  return [{
    id: "t1",
    eventId: EVENT_ID,
    ticker: "INTU",
    relation: "PRIMARY",
    confidence: 1,
    isPrimary: true,
    evidenceNote: null,
  }];
}

function evidence(): EvidenceRecord[] {
  return [{
    id: "e1",
    eventId: EVENT_ID,
    rawItemId: "r1",
    sourceId: "src",
    authorityKey: "intu-ir",
    evidenceTier: "TIER_1_PRIMARY",
    evidenceRole: "primary",
    canonicalUrl: "https://investors.intuit.com/news/1",
    contentHash: "h1",
    publishedAt: "2026-07-30T13:00:00.000Z",
    conflict: false,
  }];
}

Deno.test("Assignment 3 — INTU schedule headline classifies as schedule_announced", () => {
  const text = baseEvent().title;
  assertEquals(classifyIrEarningsDisposition(text), "schedule_announced");
});

Deno.test("Assignment 3 — schedule announcement rejected without persisted disposition", () => {
  const result = assessIntelDistributionEligibility({
    event: baseEvent(),
    tickers: tickers(),
    evidence: evidence(),
    persistMetadata: {},
    evidenceProvenance: "non_sec",
    now: NOW,
  });
  assertEquals(result.eligible, false);
  assertEquals(result.detail, "earnings_schedule_announced");
});

Deno.test("Assignment 3 — reported earnings remain eligible", () => {
  const result = assessIntelDistributionEligibility({
    event: baseEvent({
      title: "Acme reports Q3 earnings results",
      scheduledDate: "2026-08-25",
      announcementAt: "2026-08-25T20:00:00.000Z",
      sourcePublishedAt: "2026-08-25T20:00:00.000Z",
    }),
    tickers: tickers(),
    evidence: evidence(),
    persistMetadata: { earnings_disposition: "results_reported" },
    evidenceProvenance: "non_sec",
    now: NOW,
  });
  assertEquals(result.eligible, true);
});

Deno.test("Assignment 3 — projection never emits earnings for schedule announcement", () => {
  const projected = projectIntelToPublicCatalystRow({
    event: baseEvent(),
    tickers: tickers(),
    evidence: evidence(),
    persistMetadata: {},
  });
  assert(projected.row);
  assertEquals(projected.row!.event_type, "company_news");
  assertEquals(projected.row!.event_date, "2026-07-30");
});

Deno.test("Assignment 3 — earnings calendar collision uses scheduled date", () => {
  const projected = projectIntelToPublicCatalystRow({
    event: baseEvent({
      title: "Acme reports Q3 earnings results",
      announcementAt: "2026-08-25T20:00:00.000Z",
      sourcePublishedAt: "2026-08-25T20:00:00.000Z",
    }),
    tickers: tickers(),
    evidence: evidence(),
    persistMetadata: { earnings_disposition: "results_reported" },
  });
  assert(projected.row);
  const collision = assessPublicFeedCollision({
    projected: projected.row!,
    existingDedupeKeys: new Set(["earnings:INTU:2026-08-25"]),
    earningsCalendarDates: ["2026-08-25", "2026-08-25"],
  });
  assertEquals(collision.action, "skip_intel_preserve_existing");
  assertEquals(collision.reason, "earnings_calendar_row_present");
});

Deno.test("Assignment 3 — historical schedule announcement stays rejected after scheduled date", () => {
  const result = assessIntelDistributionEligibility({
    event: baseEvent({ scheduledDate: "2026-08-25" }),
    tickers: tickers(),
    evidence: evidence(),
    persistMetadata: { earnings_disposition: "schedule_announced" },
    evidenceProvenance: "non_sec",
    now: new Date("2026-09-01T12:00:00.000Z"),
  });
  assertEquals(result.eligible, false);
  assertEquals(result.detail, "earnings_schedule_announced");
});

Deno.test("Assignment 3 — duplicate intel dedupe preserves incorrect row", () => {
  const intelKey = intelDistributionDedupeKey(EVENT_ID);
  const collision = assessPublicFeedCollision({
    projected: {
      dedupe_key: intelKey,
      symbol: "INTU",
      event_date: "2026-07-30",
      event_type: "company_news",
      source_url: "https://investors.intuit.com/news/1",
      provider: "catalyst_intelligence",
    },
    existingDedupeKeys: new Set([intelKey]),
  });
  assertEquals(collision.reason, "duplicate_public_dedupe_key");
});

Deno.test("Assignment 3 — SEC freeze preserved on distribution path", () => {
  const result = assessIntelDistributionEligibility({
    event: baseEvent({ eventType: "SEC_FILING" }),
    tickers: tickers(),
    evidence: evidence(),
    evidenceProvenance: "sec_derived",
    now: NOW,
  });
  assertEquals(result.eligible, false);
  assertEquals(result.rejectCode, "sec_evidence_frozen");
});