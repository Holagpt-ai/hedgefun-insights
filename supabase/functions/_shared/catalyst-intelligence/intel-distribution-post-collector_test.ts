import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED_ENV,
  CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED_ENV,
  INTEL_DISTRIBUTION_BATCH_SIZE,
  runPostCollectorIntelDistribution,
} from "./intel-distribution-post-collector.ts";
import { createMemoryStore } from "./persistence.ts";
import type { CanonicalEvent, EvidenceRecord, TickerLink } from "./types.ts";

const NOW = new Date("2026-10-26T14:00:00.000Z");

function seedDistributionReadyObservation(store: ReturnType<typeof createMemoryStore>) {
  const event: CanonicalEvent = {
    id: "evt-ready-1",
    canonicalKey: "canon-ready-1",
    title: "Acme announces contract",
    summary: null,
    announcementSummary: "Material contract.",
    eventType: "CONTRACT",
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
    evidenceConfidence: 90,
    materiality: 80,
    timingUrgency: 70,
    reactionScore: null,
    priorityScore: 75,
    attributionConfidence: 90,
    distributionStatus: "observation",
    lifecycleLog: [],
    scoreComponents: {},
  };
  const ticker: TickerLink = {
    id: "t1",
    eventId: event.id,
    ticker: "ACME",
    relation: "PRIMARY",
    confidence: 95,
    isPrimary: true,
    evidenceNote: null,
  };
  const evidence: EvidenceRecord = {
    id: "e1",
    eventId: event.id,
    rawItemId: "r1",
    sourceId: "s1",
    authorityKey: "acme-ir",
    evidenceTier: "TIER_1_PRIMARY",
    evidenceRole: "primary",
    canonicalUrl: "https://ir.acme.test/news/contract",
    contentHash: "hash",
    publishedAt: "2026-10-26T13:00:00.000Z",
    conflict: false,
  };
  return { event, ticker, evidence };
}

Deno.test("post-collector distribution disabled by default", async () => {
  const out = await runPostCollectorIntelDistribution({
    store: createMemoryStore(),
    eventIds: ["evt-1"],
    env: () => undefined,
    now: new Date("2026-12-05T15:00:00.000Z"),
  });
  assertEquals(out, null);
});

Deno.test("post-collector distribution processes more than one batch window", async () => {
  const ids = Array.from({ length: INTEL_DISTRIBUTION_BATCH_SIZE + 3 }, (_, i) => `evt-${i}`);
  const out = await runPostCollectorIntelDistribution({
    store: createMemoryStore(),
    eventIds: ids,
    env: (key) => key === CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED_ENV ? "true" : undefined,
    now: new Date("2026-12-05T15:00:00.000Z"),
  });
  assertEquals(out?.total_event_ids, ids.length);
  assertEquals((out?.batches as unknown[])?.length, 2);
  assertEquals(out?.entrypoint, "runPostCollectorIntelDistribution");
});

Deno.test("post-collector dry run projects readiness without updateEvent", async () => {
  const inner = createMemoryStore();
  const { event, ticker, evidence } = seedDistributionReadyObservation(inner);
  await inner.insertEvent(event);
  await inner.upsertTicker(ticker);
  await inner.insertEvidence(evidence);

  let updateCalls = 0;
  const store = {
    ...inner,
    async updateEvent(e: CanonicalEvent) {
      updateCalls += 1;
      return inner.updateEvent(e);
    },
  };

  const out = await runPostCollectorIntelDistribution({
    store,
    eventIds: [event.id],
    env: (key) => key === CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED_ENV ? "true" : undefined,
    now: NOW,
    sourceType: "COMPANY_IR",
  });

  assertEquals(updateCalls, 0);
  const persisted = (await inner.getEvent(event.id))?.distributionStatus;
  assertEquals(persisted, "observation");
  const readiness = out?.readiness as { promoted?: number };
  assertEquals(readiness?.promoted, 1);
  assertEquals(out?.eligible, 1);
  assertEquals(out?.mode, "dry_run");
});

Deno.test("post-collector writes remain blocked without operator authorization", async () => {
  const prevOp = Deno.env.get(CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED_ENV);
  const prevWrites = Deno.env.get("CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED");
  Deno.env.set("CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED", "true");
  try {
    const out = await runPostCollectorIntelDistribution({
      store: createMemoryStore(),
      eventIds: ["evt-1"],
      env: (key) =>
        key === "CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED" ? "true" : undefined,
      now: new Date("2026-12-05T15:00:00.000Z"),
    });
    assertEquals(out?.mode, "dry_run");
    assertEquals(out?.upserted, 0);
  } finally {
    if (prevOp === undefined) Deno.env.delete(CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED_ENV);
    else Deno.env.set(CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED_ENV, prevOp);
    if (prevWrites === undefined) Deno.env.delete("CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED");
    else Deno.env.set("CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED", prevWrites);
  }
});