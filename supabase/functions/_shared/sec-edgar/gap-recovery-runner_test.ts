import {
  defaultGapRecoveryBootstrap,
  type GapRecoveryStore,
  type PartitionOutcomeRecord,
} from "./gap-recovery-store.ts";
import { runSecGapRecoveryPartition } from "./gap-recovery-runner.ts";
import { parseSecGapRecoveryMode } from "./gap-recovery.ts";
import { FIXTURE } from "./daily-index_test_fixture.ts";

class MemoryGapStore implements GapRecoveryStore {
  state = defaultGapRecoveryBootstrap(["0000320193-24-000123"], 3);
  outcomes: Record<string, PartitionOutcomeRecord> = {};
  inserted: Record<string, unknown>[] = [];
  lease = false;

  async load() {
    return {
      ...this.state,
      partition_outcomes: this.outcomes,
      lease_holder: this.lease ? "holder" : null,
      lease_expires_at: null,
    };
  }
  async upsert(state: typeof this.state, outcomes: Record<string, PartitionOutcomeRecord>) {
    this.state = state;
    this.outcomes = outcomes;
    return true;
  }
  async tryAcquireLease() {
    if (this.lease) return false;
    this.lease = true;
    return true;
  }
  async releaseLease() {
    this.lease = false;
  }
  async findExistingDedupeKeys() {
    return new Map<string, string>();
  }
  async insertNewRows(rows: Record<string, unknown>[]) {
    this.inserted.push(...rows);
    return rows.length;
  }
  async loadCheckpointAnchors() {
    return { revision: 3, anchors: ["0000320193-24-000123"] };
  }
  async saveCheckpointCas() {
    return "ok" as const;
  }
  async accessionKeysPresent(accessions: string[]) {
    return new Set(accessions);
  }
}

Deno.test("parseSecGapRecoveryMode rejects plan mode", () => {
  if (parseSecGapRecoveryMode("plan") !== null) throw new Error("plan must be rejected");
  if (parseSecGapRecoveryMode("dry_run") !== "dry_run") throw new Error("dry_run expected");
});

Deno.test("dry_run validates partition without insert", async () => {
  const store = new MemoryGapStore();
  let calls = 0;
  const result = await runSecGapRecoveryPartition(
    {
      store,
      secUserAgent: "Stocksist test",
      secFetch: async (url) => {
        calls += 1;
        if (url.includes("company_tickers_exchange")) {
          return { ok: true, status: 200, text: "{}", json: { data: [[320193, "", "AAPL", "Nasdaq"]] } };
        }
        return { ok: true, status: 200, text: FIXTURE, json: null };
      },
      nowIso: () => "2026-12-03T00:00:00.000Z",
      nowMs: () => 0,
      runId: "run-1",
      writeEnabled: true,
    },
    "dry_run",
    "2026-10-26",
    false,
  );
  if (!result.ok) throw new Error(JSON.stringify(result));
  if (store.inserted.length !== 0) throw new Error("dry_run must not insert");
  if (calls < 2) throw new Error("dry_run must fetch index and CIK map");
  const body = result.body as { partition_status?: string };
  if (body.partition_status !== "dry_run_validated") throw new Error("expected dry_run_validated");
});

Deno.test("dry_run does not mark empty failed partition as complete", async () => {
  const store = new MemoryGapStore();
  const result = await runSecGapRecoveryPartition(
    {
      store,
      secUserAgent: "Stocksist test",
      secFetch: async () => ({ ok: true, status: 200, text: "Description only\n", json: null }),
      nowIso: () => "2026-12-03T00:00:00.000Z",
      nowMs: () => 0,
      runId: "run-2",
      writeEnabled: true,
    },
    "dry_run",
    "2026-10-27",
    false,
  );
  if (result.ok) throw new Error("empty index must fail dry_run");
});