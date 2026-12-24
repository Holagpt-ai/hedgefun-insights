import {
  defaultGapRecoveryBootstrap,
  type GapRecoveryStore,
  type PartitionOutcomeRecord,
} from "./gap-recovery-store.ts";
import { runSecGapRecoveryPartition } from "./gap-recovery-runner.ts";
import { parseSecGapRecoveryMode } from "./gap-recovery.ts";
import { FIXTURE } from "./daily-index_test_fixture.ts";
import { classifyDailyIndexHttpStatus } from "./daily-index.ts";

class MemoryGapStore implements GapRecoveryStore {
  state = defaultGapRecoveryBootstrap(["0000320193-24-000123"], 3);
  outcomes: Record<string, PartitionOutcomeRecord> = {};
  inserted: Record<string, unknown>[] = [];
  upsertCalls = 0;
  bridgeEvidenceWrites = 0;
  lease = false;
  leaseHolder: string | null = null;

  async lookup() {
    const state = await this.load();
    return state ? { status: "found" as const, state } : { status: "absent" as const };
  }
  async recordBridgeEvidence() {
    this.bridgeEvidenceWrites += 1;
    return true;
  }
  async reconcileCheckpointAtomic(input: {
    leaseHolder: string;
    expectedRevision: number;
    freshAnchors: string[];
    writeAuthorized: boolean;
    independentBoundaryReached: boolean;
  }) {
    if (!input.writeAuthorized || !input.independentBoundaryReached) return "denied" as const;
    if (!this.lease || this.leaseHolder !== input.leaseHolder) return "conflict" as const;
    this.state = {
      ...this.state,
      reconciliation_status: "reconciled",
      fresh_anchor_accessions: [...input.freshAnchors],
      canonical_checkpoint_revision: input.expectedRevision + 1,
    };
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
  async findExistingDedupeKeys(): Promise<Map<string, string> | null> {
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

Deno.test("parseSecGapRecoveryMode rejects plan mode", () => {
  if (parseSecGapRecoveryMode("plan") !== null) throw new Error("plan must be rejected");
});

Deno.test("403 is provider error not no_index", () => {
  if (classifyDailyIndexHttpStatus(403) !== "provider_error") throw new Error("403 must not be no_index");
});

Deno.test("dry_run validates partition without persistence", async () => {
  const store = new MemoryGapStore();
  const result = await runSecGapRecoveryPartition(
    {
      store,
      secUserAgent: "Stocksist test",
      secFetch: async (url) => {
        if (url.includes("company_tickers_exchange")) {
          return { ok: true, status: 200, text: "{}", json: { data: [[320193, "", "AAPL", "Nasdaq"]] } };
        }
        return { ok: true, status: 200, text: FIXTURE, json: null };
      },
      nowIso: () => "2026-12-04T00:00:00.000Z",
      nowMs: () => Date.parse("2026-12-04T00:00:00.000Z"),
      runId: "run-1",
      writeEnabled: true,
    },
    "dry_run",
    "2026-10-26",
    false,
  );
  if (!result.ok) throw new Error(JSON.stringify(result));
  if (store.inserted.length !== 0) throw new Error("dry_run must not insert");
  if (store.upsertCalls !== 0) throw new Error("dry_run must not upsert recovery state");
});

Deno.test("dry_run rejects empty index", async () => {
  const store = new MemoryGapStore();
  const result = await runSecGapRecoveryPartition(
    {
      store,
      secUserAgent: "Stocksist test",
      secFetch: async () => ({ ok: true, status: 200, text: "Description only\n", json: null }),
      nowIso: () => "2026-12-04T00:00:00.000Z",
      nowMs: () => Date.parse("2026-12-04T00:00:00.000Z"),
      runId: "run-2",
      writeEnabled: true,
    },
    "dry_run",
    "2026-10-27",
    false,
  );
  if (result.ok) throw new Error("empty index must fail dry_run");
  if (store.upsertCalls !== 0) throw new Error("dry_run must not persist on failure");
});

Deno.test("status mode does not upsert", async () => {
  const store = new MemoryGapStore();
  const result = await runSecGapRecoveryPartition(
    {
      store,
      secUserAgent: "t",
      secFetch: async () => ({ ok: false, reason: "PROVIDER_ERROR", status: null, retryAfterSeconds: null }),
      nowIso: () => "2026-12-04T00:00:00.000Z",
      nowMs: () => 0,
      runId: "run-3",
      writeEnabled: false,
    },
    "status",
    "",
    false,
  );
  if (!result.ok) throw new Error("status should succeed");
  if (store.upsertCalls !== 0) throw new Error("status must not upsert");
});

Deno.test("dry_run returns DATABASE_ERROR when dedupe lookup fails closed", async () => {
  const store = new MemoryGapStore();
  store.findExistingDedupeKeys = async () => null;
  const result = await runSecGapRecoveryPartition(
    {
      store,
      secUserAgent: "Stocksist test",
      secFetch: async (url) => {
        if (url.includes("company_tickers_exchange")) {
          return { ok: true, status: 200, text: "{}", json: { data: [[320193, "", "AAPL", "Nasdaq"]] } };
        }
        return { ok: true, status: 200, text: FIXTURE, json: null };
      },
      nowIso: () => "2026-12-04T00:00:00.000Z",
      nowMs: () => Date.parse("2026-12-04T00:00:00.000Z"),
      runId: "run-lookup-fail",
      writeEnabled: true,
    },
    "dry_run",
    "2026-10-27",
    false,
  );
  if (result.ok || result.error !== "DATABASE_ERROR") {
    throw new Error(JSON.stringify(result));
  }
  if (store.upsertCalls !== 0) throw new Error("lookup failure must not persist state");
});

Deno.test("write mode dedupe lookup failure leaves recovery state unchanged", async () => {
  const store = new MemoryGapStore();
  store.state = {
    ...store.state,
    status: "running",
    partitions_completed: ["2026-10-26"],
  };
  store.outcomes = {
    "2026-10-26": {
      status: "completed",
      entries_parsed: 3545,
      rows_inserted: 224,
      anchors_seen: [],
      validated_at: "2026-10-26T12:00:00.000Z",
    },
  };
  store.findExistingDedupeKeys = async () => null;
  const result = await runSecGapRecoveryPartition(
    {
      store,
      secUserAgent: "Stocksist test",
      secFetch: async (url) => {
        if (url.includes("company_tickers_exchange")) {
          return { ok: true, status: 200, text: "{}", json: { data: [[320193, "", "AAPL", "Nasdaq"]] } };
        }
        return { ok: true, status: 200, text: FIXTURE, json: null };
      },
      nowIso: () => "2026-12-04T00:00:00.000Z",
      nowMs: () => Date.parse("2026-12-04T00:00:00.000Z"),
      runId: "run-oct27-write",
      writeEnabled: true,
    },
    "write",
    "2026-10-27",
    false,
  );
  if (result.ok || result.error !== "DATABASE_ERROR") {
    throw new Error(JSON.stringify(result));
  }
  if (store.upsertCalls !== 0) throw new Error("lookup failure must not upsert");
  if (store.inserted.length !== 0) throw new Error("lookup failure must not insert");
  if (store.state.partitions_completed.length !== 1 || store.state.partitions_completed[0] !== "2026-10-26") {
    throw new Error("completed Oct 26 partition must be preserved");
  }
});
for (const failValidation of [true, false]) {
  Deno.test(`reconciliation only commits after independent feed validation (failure: ${failValidation})`, async () => {
    const store = new MemoryGapStore();
    store.state.status = "completed";
    store.state.canonical_checkpoint_revision = 15;
    const accession = store.state.historical_anchor_accessions[0];
    const feed = `<feed xmlns="http://www.w3.org/2005/Atom"><entry>
      <title>8-K - Apple Inc. (0000320193) (Filer)</title>
      <id>urn:tag:sec.gov,2008:accession-number=${accession}</id>
      <updated>2026-12-21T13:17:00-04:00</updated>
      <summary type="html">Filed: 2026-12-21 AccNo: ${accession}</summary>
      <link rel="alternate" href="https://www.sec.gov/Archives/edgar/data/320193/${accession}-index.htm" />
      <category term="8-K" />
    </entry></feed>`;
    let feedRequests = 0;
    const result = await runSecGapRecoveryPartition({
      store,
      secUserAgent: "Stocksist test",
      secFetch: async (url) => {
        if (url.includes("company_tickers_exchange")) {
          return { ok: true, status: 200, text: "", json: { data: [[320193, "Apple Inc.", "AAPL", "Nasdaq"]] } };
        }
        feedRequests += 1;
        if (feedRequests === 2 && failValidation) {
          return { ok: false, status: 429, reason: "PROVIDER_RATE_LIMITED", retryAfterSeconds: 60 };
        }
        return { ok: true, status: 200, text: feed, json: null };
      },
      nowIso: () => "2026-12-24T14:00:00.000Z",
      nowMs: () => Date.parse("2026-12-24T14:00:00.000Z"),
      runId: "worker-a",
      writeEnabled: true,
    }, "reconcile_checkpoint", "", true);

    if (feedRequests !== 2 || store.lease) throw new Error("expected a fresh second feed request and lease release");
    if (failValidation) {
      if (result.ok || result.status !== 429 || store.state.canonical_checkpoint_revision !== 15 ||
        store.bridgeEvidenceWrites !== 0 || store.inserted.length !== 0) {
        throw new Error(`failed validation must preserve revision 15 without writes: ${JSON.stringify(result)}`);
      }
    } else if (!result.ok || store.state.canonical_checkpoint_revision !== 16 || store.bridgeEvidenceWrites !== 1) {
      throw new Error(`validated checkpoint should advance once: ${JSON.stringify(result)}`);
    }
  });
}
