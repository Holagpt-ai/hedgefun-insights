import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  defaultGapRecoveryBootstrap,
  type GapRecoveryStore,
  type PartitionOutcomeRecord,
} from "./gap-recovery-store.ts";
import { runSecGapRecoveryPartition } from "./gap-recovery-runner.ts";
import { FIXTURE } from "./daily-index_test_fixture.ts";
import {
  listRecoveryPartitionDates,
  SEC_GAP_COVERAGE_END,
  SEC_GAP_COVERAGE_START,
} from "./gap-recovery.ts";
import { classifySecNonPublicationDay } from "./sec-non-publication-calendar.ts";
import { emptySecSummary, type SecFetchResult } from "./ingest.ts";

class MemoryGapStore implements GapRecoveryStore {
  state = defaultGapRecoveryBootstrap(["0000320193-24-000123"], 3);
  outcomes: Record<string, PartitionOutcomeRecord> = {};
  inserted: Record<string, unknown>[] = [];
  upsertCalls = 0;
  lease = false;
  leaseHolder: string | null = null;

  async lookup() {
    const state = await this.load();
    return { status: "found" as const, state };
  }
  async reconcileCheckpointAtomic() {
    return "ok" as const;
  }
  async load() {
    return {
      ...this.state,
      partition_outcomes: this.outcomes,
      lease_holder: this.leaseHolder,
      lease_expires_at: this.lease ? new Date(Date.now() + 60_000).toISOString() : null,
    };
  }
  async insertRecoveryBootstrapRow(state: typeof this.state) {
    this.state = state;
    return true;
  }
  async upsert(state: typeof this.state, outcomes: Record<string, PartitionOutcomeRecord>, leaseHolder: string | null) {
    if (leaseHolder && this.leaseHolder !== leaseHolder) return false;
    this.upsertCalls += 1;
    this.state = state;
    this.outcomes = outcomes;
    return true;
  }
  async tryAcquireLease(holderId: string) {
    if (this.lease && this.leaseHolder !== holderId) return false;
    this.lease = true;
    this.leaseHolder = holderId;
    return true;
  }
  async releaseLease(holderId: string) {
    if (this.leaseHolder === holderId) {
      this.lease = false;
      this.leaseHolder = null;
    }
  }
  async findExistingDedupeKeys() {
    return new Map<string, string>();
  }
  async insertNewRows(rows: Record<string, unknown>[]) {
    this.inserted.push(...rows);
    return rows.length;
  }
  async loadCheckpointAnchors() {
    return { ok: true as const, status: "valid" as const, revision: 3, anchors: ["0000320193-24-000123"] };
  }
  async saveCheckpointCas() {
    return "ok" as const;
  }
  async accessionKeysPresent(accessions: string[]) {
    return new Set(accessions);
  }
  async accessionKeysInFilingDateRange() {
    return new Set(["0000320193-24-000123"]);
  }
}

function runnerDeps(store: MemoryGapStore, secFetch: (url: string) => Promise<SecFetchResult>) {
  return {
    store,
    secUserAgent: "Stocksist test",
    secFetch,
    nowIso: () => "2026-12-04T00:00:00.000Z",
    nowMs: () => Date.parse("2026-12-04T00:00:00.000Z"),
    runId: "run-h31",
    writeEnabled: true,
  };
}

async function defaultSecFetch(url: string): Promise<SecFetchResult> {
  if (url.includes("company_tickers_exchange")) {
    return { ok: true as const, status: 200, text: "{}", json: { data: [[320193, "", "AAPL", "Nasdaq"]] } };
  }
  return { ok: true as const, status: 200, text: FIXTURE, json: null };
}

function dailyIndex404(): SecFetchResult {
  return { ok: false, status: 404, reason: "PROVIDER_ERROR", retryAfterSeconds: null };
}

Deno.test("dry_run — SEC holiday 2026-11-11 accepts 404 as non-publication preview", async () => {
  const store = new MemoryGapStore();
  const result = await runSecGapRecoveryPartition(
    runnerDeps(store, async (url) =>
      url.includes("daily-index") ? dailyIndex404() : defaultSecFetch(url)),
    "dry_run",
    "2026-11-11",
    false,
  );
  assertEquals(result.ok, true);
  if (!result.ok) return;
  assertEquals(result.body.partition_status, "non_publication_calendar_preview");
  assertEquals(result.body.non_publication_reason, "sec_holiday");
  assertEquals(store.upsertCalls, 0);
});

Deno.test("dry_run — Thanksgiving 2026-11-26 non-publication", async () => {
  const store = new MemoryGapStore();
  const result = await runSecGapRecoveryPartition(
    runnerDeps(store, async (url) =>
      url.includes("daily-index") ? dailyIndex404() : defaultSecFetch(url)),
    "dry_run",
    "2026-11-26",
    false,
  );
  assertEquals(result.ok, true);
  if (!result.ok) return;
  assertEquals(result.body.non_publication_reason, "sec_holiday");
});

Deno.test("dry_run — weekday 404 fails INDEX_NOT_PUBLISHED", async () => {
  const store = new MemoryGapStore();
  const result = await runSecGapRecoveryPartition(
    runnerDeps(store, async (url) =>
      url.includes("daily-index") ? dailyIndex404() : defaultSecFetch(url)),
    "dry_run",
    "2026-10-27",
    false,
  );
  assertEquals(result.ok, false);
  if (result.ok) return;
  assertEquals(result.error, "INDEX_NOT_PUBLISHED");
});

Deno.test("weekend 404 dry_run preview", async () => {
  const store = new MemoryGapStore();
  const result = await runSecGapRecoveryPartition(
    runnerDeps(store, async (url) =>
      url.includes("daily-index") ? dailyIndex404() : defaultSecFetch(url)),
    "dry_run",
    "2026-11-07",
    false,
  );
  assertEquals(result.ok, true);
  if (!result.ok) return;
  assertEquals(result.body.non_publication_reason, "weekend");
});

Deno.test("403 and 429 are provider failures not no_index success", async () => {
  for (const status of [403, 429] as const) {
    const store = new MemoryGapStore();
    const result = await runSecGapRecoveryPartition(
      runnerDeps(store, async () =>
        ({ ok: false, status, reason: "PROVIDER_ERROR", retryAfterSeconds: null })),
      "dry_run",
      "2026-10-27",
      false,
    );
    assertEquals(result.ok, false);
    if (result.ok) return;
    assertEquals(result.status, status);
    const details = result.details as { retry_after_seconds: number | null; provider_refusal: unknown };
    assertEquals(details.retry_after_seconds, null);
    assertEquals(details.provider_refusal, null);
  }
});

Deno.test("403 refusal details keep request counts and a sanitized class", async () => {
  const store = new MemoryGapStore();
  const summary = emptySecSummary();
  summary.sec_requests = 1;
  summary.sec_requests_completed = 1;
  summary.sec_http_statuses = [403];
  const result = await runSecGapRecoveryPartition(
    {
      ...runnerDeps(store, async () => ({
        ok: false,
        status: 403,
        reason: "PROVIDER_FORBIDDEN",
        retryAfterSeconds: null,
        refusal: { classification: "undeclared_automation", providerReference: "REF123456" },
      })),
      requestSummary: summary,
    },
    "dry_run",
    "2026-10-27",
    false,
  );
  assertEquals(result.ok, false);
  if (result.ok) return;
  assertEquals(result.error, "PROVIDER_FORBIDDEN");
  const details = result.details as {
    provider_requests_attempted: number;
    provider_http_statuses: number[];
    retry_after_seconds: null;
    provider_refusal: { classification: string; providerReference: string };
  };
  assertEquals(details.provider_requests_attempted, 1);
  assertEquals(details.provider_http_statuses, [403]);
  assertEquals(details.provider_refusal.classification, "undeclared_automation");
  assertEquals(details.provider_refusal.providerReference, "REF123456");
  assertEquals(JSON.stringify(details).includes("User-Agent"), false);
});

Deno.test("ticker-map 403 keeps refusal diagnostics", async () => {
  const store = new MemoryGapStore();
  const summary = emptySecSummary();
  const result = await runSecGapRecoveryPartition(
    {
      ...runnerDeps(store, async (url) => {
        summary.sec_requests += 1;
        summary.sec_requests_completed = (summary.sec_requests_completed ?? 0) + 1;
        if (url.includes("company_tickers_exchange")) {
          summary.sec_http_statuses = [...(summary.sec_http_statuses ?? []), 403];
          return {
            ok: false,
            status: 403,
            reason: "PROVIDER_FORBIDDEN",
            retryAfterSeconds: 15,
            refusal: { classification: "access_denied", providerReference: "MAP123456" },
          };
        }
        summary.sec_http_statuses = [...(summary.sec_http_statuses ?? []), 200];
        return defaultSecFetch(url);
      }),
      requestSummary: summary,
    },
    "dry_run",
    "2026-10-27",
    false,
  );
  assertEquals(result.ok, false);
  if (result.ok) return;
  assertEquals(result.status, 403);
  assertEquals(result.error, "PROVIDER_FORBIDDEN");
  const details = result.details as {
    retry_after_seconds: number;
    provider_refusal: { classification: string; providerReference: string };
  };
  assertEquals(details.retry_after_seconds, 15);
  assertEquals(details.provider_refusal.classification, "access_denied");
  assertEquals(details.provider_refusal.providerReference, "MAP123456");
});

Deno.test("39-partition window dry_run covers holidays and weekends on 404", async () => {
  const partitions = listRecoveryPartitionDates(SEC_GAP_COVERAGE_START, SEC_GAP_COVERAGE_END);
  assertEquals(partitions.length, 39);
  const holidays = partitions.filter((d) => classifySecNonPublicationDay(d)?.reason === "sec_holiday");
  assertEquals(holidays.includes("2026-11-11"), true);
  assertEquals(holidays.includes("2026-11-26"), true);

  let nonPublicationPreviews = 0;
  let weekdayValidated = 0;
  for (const partitionDate of partitions) {
    const store = new MemoryGapStore();
    const nonPublication = classifySecNonPublicationDay(partitionDate);
    const result = await runSecGapRecoveryPartition(
      runnerDeps(store, async (url) => {
        if (url.includes("company_tickers_exchange")) return defaultSecFetch(url);
        if (nonPublication) {
          return dailyIndex404();
        }
        return defaultSecFetch(url);
      }),
      "dry_run",
      partitionDate,
      false,
    );
    assertEquals(result.ok, true, partitionDate);
    if (!result.ok) return;
    if (nonPublication) {
      assertEquals(result.body.partition_status, "non_publication_calendar_preview");
      nonPublicationPreviews += 1;
    } else {
      assertEquals(result.body.partition_status, "dry_run_validated");
      weekdayValidated += 1;
    }
  }
  assertEquals(nonPublicationPreviews + weekdayValidated, 39);
  assertEquals(nonPublicationPreviews > 10, true);
});