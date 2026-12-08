import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { createMemoryStore } from "./persistence.ts";
import { assessIntelDistributionReadiness } from "./intel-distribution-readiness.ts";
import { runIntelDistributionBatch } from "./distribution-bridge.ts";
import {
  CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED_ENV,
  INTEL_DISTRIBUTION_BATCH_SIZE,
  runPostCollectorIntelDistribution,
} from "./intel-distribution-post-collector.ts";
import { CATALYST_INTEL_DISTRIBUTION_WRITES_ENV } from "./distribution-bridge.ts";
import { runIntelDistributionBacklog } from "./intel-distribution-backlog.ts";
import { intelDistributionDedupeKey } from "./distribution-projection.ts";
import type { CanonicalEvent, EvidenceRecord, SourceRecord, TickerLink } from "./types.ts";

const NOW = new Date("2026-10-26T14:00:00.000Z");

function source(id: string, sourceType: SourceRecord["sourceType"]): SourceRecord {
  return {
    id,
    sourceKey: id,
    companyName: "Acme",
    ticker: "ACME",
    cik: null,
    sourceType,
    url: "https://example.test/feed",
    hostname: "example.test",
    feedFormat: "rss",
    pollIntervalSeconds: 3600,
    enabled: true,
    priority: 1,
    evidenceTier: "TIER_1_PRIMARY",
    authorityKey: sourceType === "SEC_FILINGS" ? "sec" : "acme-ir",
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

function event(partial: Partial<CanonicalEvent> = {}): CanonicalEvent {
  return {
    id: partial.id ?? "evt-1",
    canonicalKey: partial.canonicalKey ?? "canon-1",
    title: "Acme financing",
    summary: null,
    announcementSummary: "Registered direct offering.",
    eventType: partial.eventType ?? "FINANCING",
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
    distributionStatus: partial.distributionStatus ?? "observation",
    lifecycleLog: [],
    scoreComponents: {},
    updatedAt: partial.updatedAt ?? "2026-10-26T13:00:00.000Z",
    ...partial,
  };
}

function ticker(eventId: string): TickerLink {
  return {
    id: `t-${eventId}`,
    eventId,
    ticker: "ACME",
    relation: "PRIMARY",
    confidence: 95,
    isPrimary: true,
    evidenceNote: null,
  };
}

function evidence(eventId: string, sourceId: string): EvidenceRecord {
  return {
    id: `e-${eventId}`,
    eventId,
    rawItemId: `r-${eventId}`,
    sourceId,
    authorityKey: sourceId === "sec-src" ? "sec" : "acme-ir",
    evidenceTier: "TIER_1_PRIMARY",
    evidenceRole: "primary",
    canonicalUrl: "https://ir.acme.test/news",
    contentHash: `h-${eventId}`,
    publishedAt: "2026-10-26T13:00:00.000Z",
    conflict: false,
  };
}

function emptyClient(keys: string[] = []) {
  return {
    from: () => ({
      select: () => ({
        in: async (_col: string, values: readonly string[]) => ({
          data: values.filter((value) => keys.includes(value)).map((dedupe_key) => ({ dedupe_key })),
          error: null,
        }),
      }),
      upsert: async () => ({ error: null, count: 0 }),
    }),
  };
}

Deno.test("ISS-067 — SEC-sourced financing and M&A stay frozen", () => {
  for (const eventType of ["FINANCING", "M_AND_A"] as const) {
    const res = assessIntelDistributionReadiness({
      event: event({ eventType }),
      tickers: [ticker("evt-1")],
      evidence: [evidence("evt-1", "sec-src")],
      evidenceProvenance: "sec_derived",
      now: NOW,
    });
    assertEquals(res.promote, false);
    assertEquals(res.rejectCode, "sec_frozen");
  }
});

Deno.test("ISS-067 — already-ready SEC-derived event is not distributable", async () => {
  const store = createMemoryStore();
  const row = event({ id: "evt-ready", distributionStatus: "ready", eventType: "FINANCING" });
  await store.insertEvent(row);
  await store.upsertTicker(ticker(row.id));
  await store.insertEvidence(evidence(row.id, "sec-src"));
  await store.saveSource(source("sec-src", "SEC_FILINGS"));
  const out = await runPostCollectorIntelDistribution({
    store,
    eventIds: [row.id],
    env: (key) => key === "CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED" ? "true" : undefined,
    now: NOW,
    publicWriteClient: emptyClient(),
  });
  assertEquals(out?.projected, 0);
  assertEquals(out?.eligible, 0);
  assertEquals((out?.rejected as number) > 0, true);
});

Deno.test("ISS-067 — missing provenance fails closed", () => {
  const res = assessIntelDistributionReadiness({
    event: event({ eventType: "CONTRACT" }),
    tickers: [ticker("evt-1")],
    evidence: [evidence("evt-1", "missing-src")],
    evidenceProvenance: "unestablished",
    now: NOW,
  });
  assertEquals(res.promote, false);
  assertEquals(res.rejectCode, "evidence_provenance_unestablished");
});

Deno.test("ISS-067 — non-SEC company evidence can promote", () => {
  const res = assessIntelDistributionReadiness({
    event: event({ eventType: "CONTRACT", id: "evt-ir" }),
    tickers: [ticker("evt-ir")],
    evidence: [evidence("evt-ir", "ir-src")],
    evidenceProvenance: "non_sec",
    sourceType: "COMPANY_IR",
    now: NOW,
  });
  assertEquals(res.promote, true);
});

Deno.test("ISS-067 — dry run reports duplicates and does not write", async () => {
  const store = createMemoryStore();
  const row = event({ id: "evt-dup", eventType: "CONTRACT", updatedAt: "2026-10-26T13:00:00.000Z" });
  await store.insertEvent(row);
  await store.upsertTicker(ticker(row.id));
  await store.insertEvidence(evidence(row.id, "ir-src"));
  await store.saveSource(source("ir-src", "COMPANY_IR"));
  let upserts = 0;
  const client = {
    from: () => ({
      select: () => ({
        in: async () => ({ data: [{ dedupe_key: intelDistributionDedupeKey(row.id) }], error: null }),
      }),
      upsert: async () => {
        upserts += 1;
        return { error: null, count: 1 };
      },
    }),
  };
  const out = await runPostCollectorIntelDistribution({
    store,
    eventIds: [row.id],
    env: (key) => key === "CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED" ? "true" : undefined,
    now: NOW,
    publicWriteClient: client,
  });
  assertEquals(upserts, 0);
  assertEquals(out?.duplicate, 1);
  assertEquals(out?.projected, 0);
  assertEquals((await store.getEvent(row.id))?.distributionStatus, "observation");
});

Deno.test("ISS-067 — cross-batch dedupe carries projected keys forward", async () => {
  const row = event({ id: "evt-cross", eventType: "CONTRACT", distributionStatus: "ready" });
  const bundle = {
    event: row,
    tickers: [ticker(row.id)],
    evidence: [evidence(row.id, "ir-src")],
  };
  const seen = new Set<string>();
  const first = await runIntelDistributionBatch({
    bundles: [bundle],
    now: NOW,
    authorization: { operatorAuthorized: false },
    existingPublicDedupeKeys: seen,
    evidenceProvenanceFor: () => "non_sec",
  });
  const second = await runIntelDistributionBatch({
    bundles: [bundle],
    now: NOW,
    authorization: { operatorAuthorized: false },
    existingPublicDedupeKeys: seen,
    evidenceProvenanceFor: () => "non_sec",
  });
  assertEquals(first.summary.projected, 1);
  assertEquals(second.summary.duplicate, 1);
  assertEquals(second.summary.projected, 0);
});

Deno.test("ISS-067 — backlog continues from cursor and keeps write gates off", async () => {
  const store = createMemoryStore();
  await store.saveSource(source("ir-src", "COMPANY_IR"));
  for (const [id, updatedAt] of [
    ["evt-a", "2026-10-26T10:00:00.000Z"],
    ["evt-b", "2026-10-26T11:00:00.000Z"],
    ["evt-c", "2026-10-26T12:00:00.000Z"],
  ] as const) {
    const row = event({ id, eventType: "CONTRACT", updatedAt, canonicalKey: id });
    await store.insertEvent(row);
    await store.upsertTicker(ticker(id));
    await store.insertEvidence(evidence(id, "ir-src"));
  }
  const first = await runIntelDistributionBacklog({
    store,
    env: () => undefined,
    now: NOW,
    publicWriteClient: emptyClient(),
    limit: 2,
  });
  assertEquals(first.stop_reason, "limit_reached");
  assertEquals(first.processed, 2);
  assertEquals(first.public_writes_authorized, false);
  assertEquals(first.readiness_persist_authorized, false);
  const continuation = first.continuation as { afterUpdatedAt: string; afterId: string };
  const second = await runIntelDistributionBacklog({
    store,
    env: () => undefined,
    now: NOW,
    publicWriteClient: emptyClient(),
    limit: 2,
    cursor: continuation,
  });
  assertEquals(second.processed, 1);
  assertEquals(second.stop_reason, "page_complete");
  const distribution = second.distribution as { upserted?: number; projected?: number };
  assertEquals(distribution.upserted, 0);
  assertEquals((distribution.projected ?? 0) > 0, true);
});

Deno.test("ISS-067 — failed backlog page keeps the retry cursor", async () => {
  const store = createMemoryStore();
  await store.saveSource(source("ir-src", "COMPANY_IR"));
  for (const [id, updatedAt] of [
    ["evt-a", "2026-10-26T10:00:00.000Z"],
    ["evt-b", "2026-10-26T11:00:00.000Z"],
    ["evt-c", "2026-10-26T12:00:00.000Z"],
  ] as const) {
    const row = event({ id, eventType: "CONTRACT", updatedAt, canonicalKey: id });
    await store.insertEvent(row);
    await store.upsertTicker(ticker(id));
    await store.insertEvidence(evidence(id, "ir-src"));
  }
  const cursor = { afterUpdatedAt: "2026-10-26T10:00:00.000Z", afterId: "evt-a" };
  const failed = await runIntelDistributionBacklog({
    store,
    env: () => undefined,
    now: NOW,
    publicWriteClient: {
      from: () => ({
        select: () => ({
          in: async () => ({ data: null, error: { message: "dedupe_down" } }),
        }),
        upsert: async () => ({ error: null, count: 1 }),
      }),
    },
    limit: 2,
    cursor,
  });
  assertEquals(failed.stop_reason, "dedupe_lookup_failed");
  assertEquals(failed.processed, 0);
  assertEquals(failed.continuation, cursor);

  const retried = await runIntelDistributionBacklog({
    store,
    env: () => undefined,
    now: NOW,
    publicWriteClient: emptyClient(),
    limit: 2,
    cursor,
  });
  assertEquals(retried.stop_reason, "limit_reached");
  assertEquals(retried.processed, 2);
  assertEquals((retried.continuation as { afterId: string }).afterId, "evt-c");
});

Deno.test("ISS-067 — later dedupe failure does not drop earlier batch or its write count", async () => {
  const store = createMemoryStore();
  await store.saveSource(source("ir-src", "COMPANY_IR"));
  const ids = Array.from({ length: INTEL_DISTRIBUTION_BATCH_SIZE + 1 }, (_, index) => `evt-batch-${index}`);
  for (const id of ids) {
    const row = event({ id, eventType: "CONTRACT", canonicalKey: id, distributionStatus: "ready" });
    await store.insertEvent(row);
    await store.upsertTicker(ticker(id));
    await store.insertEvidence(evidence(id, "ir-src"));
  }
  let lookups = 0;
  let upserts = 0;
  const prevWrites = Deno.env.get(CATALYST_INTEL_DISTRIBUTION_WRITES_ENV);
  Deno.env.set(CATALYST_INTEL_DISTRIBUTION_WRITES_ENV, "true");
  try {
    const out = await runPostCollectorIntelDistribution({
      store,
      eventIds: ids,
      env: (key) => {
        if (key === CATALYST_INTEL_DISTRIBUTION_WRITES_ENV) return "true";
        if (key === CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED_ENV) return "true";
        return undefined;
      },
      now: NOW,
      publicWriteClient: {
        from: () => ({
          select: () => ({
            in: async () => {
              lookups += 1;
              if (lookups > 1) return { data: null, error: { message: "dedupe_down" } };
              return { data: [], error: null };
            },
          }),
          upsert: async (rows: unknown[]) => {
            upserts += Array.isArray(rows) ? rows.length : 0;
            return { error: null, count: Array.isArray(rows) ? rows.length : 0 };
          },
        }),
      },
    });
    assertEquals(lookups, 2);
    assertEquals(upserts, 0);
    assertEquals(out?.stop_reason, "dedupe_lookup_failed");
    assertEquals(out?.upserted, 0);
    assertEquals(out?.failed_batch_offset, INTEL_DISTRIBUTION_BATCH_SIZE);
    assertEquals(out?.partial_completion, false);
    assertEquals(out?.completed_event_ids, []);
    assertEquals((out?.retry_event_ids as string[])[0], ids[0]);
    assertEquals((out?.retry_event_ids as string[]).at(-1), ids.at(-1));
  } finally {
    if (prevWrites === undefined) Deno.env.delete(CATALYST_INTEL_DISTRIBUTION_WRITES_ENV);
    else Deno.env.set(CATALYST_INTEL_DISTRIBUTION_WRITES_ENV, prevWrites);
  }
});

function writeEnv(key: string): string | undefined {
  if (key === CATALYST_INTEL_DISTRIBUTION_WRITES_ENV) return "true";
  if (key === CATALYST_INTEL_DISTRIBUTION_OPERATOR_AUTHORIZED_ENV) return "true";
  return undefined;
}

async function withWrites(run: () => Promise<void>): Promise<void> {
  const prev = Deno.env.get(CATALYST_INTEL_DISTRIBUTION_WRITES_ENV);
  Deno.env.set(CATALYST_INTEL_DISTRIBUTION_WRITES_ENV, "true");
  try {
    await run();
  } finally {
    if (prev === undefined) Deno.env.delete(CATALYST_INTEL_DISTRIBUTION_WRITES_ENV);
    else Deno.env.set(CATALYST_INTEL_DISTRIBUTION_WRITES_ENV, prev);
  }
}

async function seedReady(store: ReturnType<typeof createMemoryStore>, ids: readonly string[]): Promise<void> {
  await store.saveSource(source("ir-src", "COMPANY_IR"));
  for (const [index, id] of ids.entries()) {
    const updatedAt = new Date(Date.UTC(2026, 9, 26, 10, index, 0)).toISOString();
    const row = event({
      id,
      eventType: "CONTRACT",
      canonicalKey: id,
      distributionStatus: "ready",
      updatedAt,
    });
    await store.insertEvent(row);
    await store.upsertTicker(ticker(id));
    await store.insertEvidence(evidence(id, "ir-src"));
  }
}

Deno.test("ISS-067 — complete upsert failure stays retryable", async () => {
  const store = createMemoryStore();
  const ids = ["evt-fail-a", "evt-fail-b"];
  await seedReady(store, ids);
  await withWrites(async () => {
    const out = await runPostCollectorIntelDistribution({
      store,
      eventIds: ids,
      env: writeEnv,
      now: NOW,
      publicWriteClient: {
        from: () => ({
          select: () => ({
            in: async () => ({ data: [], error: null }),
          }),
          upsert: async () => ({ error: { message: "db_down" }, count: null }),
        }),
      },
    });
    assertEquals(out?.stop_reason, "write_failed");
    assertEquals(out?.upserted, 0);
    assertEquals(out?.completed_event_ids, []);
    assertEquals(out?.retry_event_ids, ids);
  });
});

Deno.test("ISS-067 — partial upsert confirmation does not use the aggregate count", async () => {
  const store = createMemoryStore();
  const ids = ["evt-first", "evt-second"];
  await seedReady(store, ids);
  const secondKey = intelDistributionDedupeKey("evt-second");
  let wrote = false;
  await withWrites(async () => {
    const out = await runPostCollectorIntelDistribution({
      store,
      eventIds: ids,
      env: writeEnv,
      now: NOW,
      publicWriteClient: {
        from: () => ({
          select: () => ({
            in: async (_col: string, values: readonly string[]) => {
              if (!wrote) return { data: [], error: null };
              const confirmed = values.filter((key) => key === secondKey);
              return { data: confirmed.map((dedupe_key) => ({ dedupe_key })), error: null };
            },
          }),
          upsert: async () => {
            wrote = true;
            return { error: null, count: 1 };
          },
        }),
      },
    });
    assertEquals(out?.stop_reason, "write_unconfirmed");
    assertEquals(out?.upserted, 1);
    assertEquals(out?.completed_event_ids, []);
    assertEquals((out?.retry_event_ids as string[])[0], "evt-first");
    assertEquals(out?.retry_event_ids, ids);
  });
});

Deno.test("ISS-067 — write failure after an earlier batch keeps confirmed writes", async () => {
  const store = createMemoryStore();
  const ids = Array.from({ length: INTEL_DISTRIBUTION_BATCH_SIZE + 1 }, (_, index) => `evt-write-${index}`);
  await seedReady(store, ids);
  let reads = 0;
  let upsertCalls = 0;
  await withWrites(async () => {
    const out = await runPostCollectorIntelDistribution({
      store,
      eventIds: ids,
      env: writeEnv,
      now: NOW,
      publicWriteClient: {
        from: () => ({
          select: () => ({
            in: async (_col: string, values: readonly string[]) => {
              reads += 1;
              if (reads <= 2) return { data: [], error: null };
              return { data: values.map((dedupe_key) => ({ dedupe_key })), error: null };
            },
          }),
          upsert: async (rows: unknown[]) => {
            upsertCalls += 1;
            if (upsertCalls > 1) return { error: { message: "batch2_down" }, count: null };
            return { error: null, count: Array.isArray(rows) ? rows.length : 0 };
          },
        }),
      },
    });
    assertEquals(upsertCalls, 2);
    assertEquals(out?.stop_reason, "write_failed");
    assertEquals((out?.upserted as number) > 0, true);
    assertEquals((out?.completed_event_ids as string[]).includes(ids[INTEL_DISTRIBUTION_BATCH_SIZE]!), false);
    assertEquals((out?.retry_event_ids as string[])[0], ids[INTEL_DISTRIBUTION_BATCH_SIZE]);
    assertEquals((out?.completed_event_ids as string[]).length, INTEL_DISTRIBUTION_BATCH_SIZE);
  });
});

Deno.test("ISS-067 — backlog retry stays on the unresolved candidate", async () => {
  const store = createMemoryStore();
  await seedReady(store, ["evt-keep", "evt-retry"]);
  const cursor = { afterUpdatedAt: "2026-10-26T09:00:00.000Z", afterId: "evt-before" };
  await withWrites(async () => {
    const failed = await runIntelDistributionBacklog({
      store,
      env: writeEnv,
      now: NOW,
      limit: 2,
      cursor,
      publicWriteClient: {
        from: () => ({
          select: () => ({
            in: async () => ({ data: [], error: null }),
          }),
          upsert: async () => ({ error: { message: "db_down" }, count: null }),
        }),
      },
    });
    assertEquals(failed.stop_reason, "write_failed");
    assertEquals(failed.processed, 0);
    assertEquals(failed.continuation, cursor);

    let wrote = false;
    const partial = await runIntelDistributionBacklog({
      store,
      env: writeEnv,
      now: NOW,
      limit: 2,
      publicWriteClient: {
        from: () => ({
          select: () => ({
            in: async (_col: string, values: readonly string[]) => {
              if (!wrote) return { data: [], error: null };
              const keep = values.filter((key) => key === intelDistributionDedupeKey("evt-keep"));
              return { data: keep.map((dedupe_key) => ({ dedupe_key })), error: null };
            },
          }),
          upsert: async () => {
            wrote = true;
            return { error: null, count: 1 };
          },
        }),
      },
    });
    assertEquals(partial.stop_reason, "write_unconfirmed");
    assertEquals(partial.processed, 1);
    assertEquals((partial.continuation as { afterId: string }).afterId, "evt-keep");
  });
});

Deno.test("ISS-067 — repeated execution does not publish a confirmed row twice", async () => {
  const store = createMemoryStore();
  await seedReady(store, ["evt-once"]);
  const published = new Set<string>();
  let upsertCalls = 0;
  const client = {
    from: () => ({
      select: () => ({
        in: async (_col: string, values: readonly string[]) => ({
          data: values.filter((key) => published.has(key)).map((dedupe_key) => ({ dedupe_key })),
          error: null,
        }),
      }),
      upsert: async (rows: unknown[]) => {
        upsertCalls += 1;
        for (const row of rows) {
          const key = (row as { dedupe_key?: string }).dedupe_key;
          if (key) published.add(key);
        }
        return { error: null, count: rows.length };
      },
    }),
  };
  await withWrites(async () => {
    const first = await runPostCollectorIntelDistribution({
      store,
      eventIds: ["evt-once"],
      env: writeEnv,
      now: NOW,
      publicWriteClient: client,
    });
    const second = await runPostCollectorIntelDistribution({
      store,
      eventIds: ["evt-once"],
      env: writeEnv,
      now: NOW,
      publicWriteClient: client,
    });
    assertEquals(first?.upserted, 1);
    assertEquals(first?.stop_reason, undefined);
    assertEquals(upsertCalls, 1);
    assertEquals(second?.duplicate, 1);
    assertEquals(second?.upserted, 0);
    assertEquals(upsertCalls, 1);
  });
});

Deno.test("ISS-067 — dry run still performs no public write", async () => {
  const store = createMemoryStore();
  await seedReady(store, ["evt-dry"]);
  let upserts = 0;
  const out = await runPostCollectorIntelDistribution({
    store,
    eventIds: ["evt-dry"],
    env: (key) => key === "CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED" ? "true" : undefined,
    now: NOW,
    publicWriteClient: {
      from: () => ({
        select: () => ({
          in: async () => ({ data: [], error: null }),
        }),
        upsert: async () => {
          upserts += 1;
          return { error: null, count: 1 };
        },
      }),
    },
  });
  assertEquals(upserts, 0);
  assertEquals(out?.upserted, 0);
  assertEquals(out?.mode, "dry_run");
  assertEquals(out?.stop_reason, undefined);
  assertEquals((await store.getEvent("evt-dry"))?.distributionStatus, "ready");
});
