import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { earningsDedupeKey } from "../catalyst/contract.ts";
import {
  CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED_ENV,
  CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED_ENV,
  INTEL_DISTRIBUTION_BATCH_SIZE,
  runPostCollectorIntelDistribution,
} from "./intel-distribution-post-collector.ts";
import {
  evaluateIntelDistributionBundle,
  loadIntelDistributionBundle,
  resolveIntelDistributionWriteMode,
  runIntelDistributionBatch,
} from "./distribution-bridge.ts";
import { projectIntelDistributionBundleReadiness } from "./intel-distribution-readiness.ts";
import { createMemoryStore } from "./persistence.ts";
import type { CanonicalEvent, EvidenceRecord, SourceRecord, TickerLink } from "./types.ts";

function emptyPublicClient() {
  return {
    from: () => ({
      select: () => ({
        in: async () => ({ data: [] as Array<{ dedupe_key: string }>, error: null }),
      }),
      upsert: async () => ({ error: null, count: 0 }),
    }),
  };
}

function companySource(id: string): SourceRecord {
  return {
    id,
    sourceKey: id,
    companyName: "Acme",
    ticker: "ACME",
    cik: null,
    sourceType: "COMPANY_IR",
    url: "https://ir.acme.test/feed",
    hostname: "ir.acme.test",
    feedFormat: "rss",
    pollIntervalSeconds: 3600,
    enabled: true,
    priority: 1,
    evidenceTier: "TIER_1_PRIMARY",
    authorityKey: "acme-ir",
    lastSuccessAt: null,
    lastContentHash: null,
    lastEtag: null,
    lastModified: null,
    failureCount: 0,
    backoffUntil: null,
    lastErrorCategory: null,
    metadata: {},
  };
}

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
    publicWriteClient: emptyPublicClient(),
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
  await inner.saveSource(companySource("s1"));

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
    publicWriteClient: emptyPublicClient(),
  });

  assertEquals(updateCalls, 0);
  const persisted = (await inner.getEvent(event.id))?.distributionStatus;
  assertEquals(persisted, "observation");
  const readiness = out?.readiness as { promoted?: number };
  assertEquals(readiness?.promoted, 1);
  assertEquals(out?.eligible, 1);
  assertEquals(out?.mode, "dry_run");
});

Deno.test("post-collector preloads scheduled earnings calendar keys before collision", async () => {
  const store = createMemoryStore();
  const eventId = "evt-earn-preload";
  const row: CanonicalEvent = {
    id: eventId,
    canonicalKey: "canon-earn-preload",
    title: "Acme reports fourth quarter results",
    summary: null,
    announcementSummary: "Acme posted Q4 results.",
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
    scoreComponents: {
      distribution_catalyst_facts: { earnings_disposition: "results_reported" },
    },
  };
  const ticker: TickerLink = {
    id: "t-earn",
    eventId,
    ticker: "ACME",
    relation: "PRIMARY",
    confidence: 95,
    isPrimary: true,
    evidenceNote: null,
  };
  const evidence: EvidenceRecord = {
    id: "e-earn",
    eventId,
    rawItemId: "r-earn",
    sourceId: "s1",
    authorityKey: "acme-ir",
    evidenceTier: "TIER_1_PRIMARY",
    evidenceRole: "primary",
    canonicalUrl: "https://ir.acme.test/news/q4",
    contentHash: "hash-earn",
    publishedAt: "2026-07-30T20:00:00.000Z",
    conflict: false,
  };
  await store.saveSource(companySource("s1"));
  await store.insertEvent(row);
  await store.upsertTicker(ticker);
  await store.insertEvidence(evidence);

  const scheduledKey = earningsDedupeKey("ACME", "2026-08-25");
  let lookupKeys: string[] = [];
  const trackingClient = {
    from: () => ({
      select: () => ({
        in: async (_col: string, values: readonly string[]) => {
          lookupKeys = [...values];
          return { data: [{ dedupe_key: scheduledKey }], error: null };
        },
      }),
      upsert: async () => ({ error: null, count: 0 }),
    }),
  };

  const out = await runPostCollectorIntelDistribution({
    store,
    eventIds: [eventId],
    env: (key) => key === CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED_ENV ? "true" : undefined,
    now: NOW,
    sourceType: "COMPANY_IR",
    publicWriteClient: trackingClient,
  });

  assert(lookupKeys.includes(scheduledKey));

  const promotedBundle = projectIntelDistributionBundleReadiness(
    (await loadIntelDistributionBundle(store, eventId))!,
    { sourceType: "COMPANY_IR", now: NOW, evidenceProvenance: "non_sec" },
  );
  const collisionOutcome = evaluateIntelDistributionBundle(promotedBundle, {
    now: NOW,
    existingPublicDedupeKeys: new Set([scheduledKey]),
    evidenceProvenance: "non_sec",
  });
  assertEquals(collisionOutcome.status, "skipped_collision");

  assertEquals(out?.skipped_collision, 1);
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
Deno.test("Polygon publication ignores other collectors and rejects mixed-source evidence", async () => {
  const store = createMemoryStore();
  const { event, ticker, evidence } = seedDistributionReadyObservation(store);
  await store.insertEvent({ ...event, distributionStatus: "ready" });
  await store.upsertTicker(ticker);
  await store.saveSource({ ...companySource("polygon"), sourceKey: "polygon-globenewswire-news", sourceType: "NEWS_PR" });
  await store.saveSource(companySource("s1"));
  await store.insertEvidence({ ...evidence, sourceId: "polygon" });

  let writes = 0;
  const publicWriteClient = {
    from: () => ({
      select: () => ({
        in: async () => ({ data: [] as Array<{ dedupe_key: string }>, error: null }),
      }),
      upsert: async () => {
        writes += 1;
        return { error: null, count: 1 };
      },
    }),
  };
  const input = {
    store,
    eventIds: [event.id],
    now: NOW,
    env: (key: string) => key === "CATALYST_POLYGON_NEWS_PUBLICATION_ENABLED" ? "true" : undefined,
    publicWriteClient,
  };

  assertEquals(await runPostCollectorIntelDistribution({ ...input, sourceType: "COMPANY_IR" }), null);
  const polygonOnly = await runPostCollectorIntelDistribution({ ...input, sourceType: "NEWS_PR" });
  assertEquals(polygonOnly?.mode, "write");
  assert(Number(polygonOnly?.eligible) + Number(polygonOnly?.rejected) > 0);

  writes = 0;
  await store.insertEvidence({ ...evidence, id: "evidence-other", rawItemId: "raw-other" });
  const mixed = await runPostCollectorIntelDistribution({ ...input, sourceType: "NEWS_PR" });
  assertEquals(mixed?.eligible, 0);
  assertEquals(mixed?.rejected, 0);
  assertEquals(writes, 0);
});

Deno.test("Polygon scope reaches the write bridge while the global write gate is off", async () => {
  const key = "CATALYST_INTEL_DISTRIBUTION_WRITES_ENABLED";
  const previous = Deno.env.get(key);
  Deno.env.delete(key);
  try {
    const authorization = { operatorAuthorized: true, enableWrites: true };
    assertEquals(resolveIntelDistributionWriteMode(authorization), "blocked");
    const scoped = { ...authorization, polygonSourceId: "allowed-source" };
    assertEquals(resolveIntelDistributionWriteMode(scoped), "write");
    const { event, ticker, evidence } = seedDistributionReadyObservation(createMemoryStore());
    const result = await runIntelDistributionBatch({
      authorization: scoped,
      bundles: [{ event, tickers: [ticker], evidence: [evidence] }],
      now: NOW,
      upsert: async () => { throw new Error("A foreign source must not reach the upsert"); },
    });
    assertEquals(result.items, [{ status: "rejected", code: "writes_disabled", detail: "polygon_source_mismatch" }]);
  } finally {
    if (previous === undefined) Deno.env.delete(key);
    else Deno.env.set(key, previous);
  }
});
