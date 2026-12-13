import { confirmEligiblePersistence, freshAnchorsBoundToWalk, walkFreshFeedBridge } from "./gap-recovery-bridge.ts";
import { accountHistoricalAnchors, listRecoveryPartitionDates } from "./gap-recovery.ts";
import { defaultGapRecoveryBootstrap, type PartitionOutcomeRecord } from "./gap-recovery-store.ts";
import { runSecGapRecoveryPartition } from "./gap-recovery-runner.ts";

Deno.test("bridge confirmation rejects partial mapping and incomplete writes", () => {
  const unmapped = confirmEligiblePersistence({
    requiredAccessions: ["0001045810-26-000099"],
    expectedDedupeKeys: [],
    presentAccessions: new Set(),
    presentDedupeKeys: new Set(),
    unmappedAccessions: ["0001045810-26-000099"],
  });
  if (unmapped.ok || unmapped.error !== "BRIDGE_PARTIAL_MAPPING") throw new Error("unmapped issuer must fail closed");

  const partial = confirmEligiblePersistence({
    requiredAccessions: ["0001045810-26-000099"],
    expectedDedupeKeys: ["sec:0001045810-26-000099:NVDA"],
    presentAccessions: new Set(["0001045810-26-000099"]),
    presentDedupeKeys: new Set(),
    unmappedAccessions: [],
  });
  if (partial.ok || partial.error !== "BRIDGE_PARTIAL_WRITE") throw new Error("missing dedupe evidence must fail closed");
});

Deno.test("bounded bridge can reach a recovered accession after page zero", async () => {
  const page = (accession: string, form: string) => `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">
    <entry>
      <title>${form} - EXAMPLE (0001045810) (Filer)</title>
      <id>urn:tag:sec.gov,2008:accession-number=${accession}</id>
      <updated>2026-12-12T12:00:00-05:00</updated>
      <category term="${form}" scheme="https://www.sec.gov/" />
    </entry></feed>`;
  let calls = 0;
  const walked = await walkFreshFeedBridge({
    fetchSec: async () => {
      calls += 1;
      const body = calls === 1
        ? page("0001045810-26-000099", "8-K")
        : page("0000320193-24-000123", "10-Q");
      return { ok: true, status: 200, text: body, json: null };
    },
    recoveredAccessions: new Set(["0000320193-24-000123"]),
    persistedAccessions: new Set(["0000320193-24-000123"]),
    expectedRevision: 15,
    coverageEnd: "2026-12-03",
  });
  if (walked.ok || walked.error !== "BRIDGE_ELIGIBLE_UNPERSISTED") {
    throw new Error(`page zero must not be treated as the whole bridge: ${walked.ok ? "ok" : walked.error}`);
  }
  if (walked.page0Accessions[0] !== "0001045810-26-000099") throw new Error("fresh anchors must come from page zero of this walk");
  if (freshAnchorsBoundToWalk(walked.page0Accessions, ["0000320193-24-000123"])) {
    throw new Error("a later-page boundary must not replace the page-zero anchors");
  }
  const confirmed = confirmEligiblePersistence({
    requiredAccessions: walked.missingEligible,
    expectedDedupeKeys: ["sec:0001045810-26-000099:NVDA"],
    presentAccessions: new Set(walked.missingEligible),
    presentDedupeKeys: new Set(["sec:0001045810-26-000099:NVDA"]),
    unmappedAccessions: [],
  });
  if (!confirmed.ok) throw new Error(confirmed.error);
});

Deno.test("historical anchor accounting keeps the original requirements", () => {
  const first = accountHistoricalAnchors({
    historical: ["0000320193-24-000123", "0001045810-26-000001"],
    recovered: [],
    present: new Set(),
    accounted: ["0000320193-24-000123"],
  });
  if ("error" in first) throw new Error(first.error);
  if (first.missing.join() !== "0001045810-26-000001") throw new Error("the unseen historical anchor must stay missing");
  const replaced = accountHistoricalAnchors({
    historical: ["0000320193-24-000123", "0001045810-26-000001"],
    recovered: first.recovered,
    present: new Set(["0001045810-26-000001"]),
    accounted: ["0000000000-00-000000"],
  });
  if (!("error" in replaced)) throw new Error("an anchor outside the original set must be rejected");
  const cleared = accountHistoricalAnchors({
    historical: ["0000320193-24-000123", "0001045810-26-000001"],
    recovered: first.recovered,
    present: new Set(["0001045810-26-000001"]),
    accounted: [],
  });
  if ("error" in cleared || cleared.missing.length !== 0) throw new Error("database evidence should clear the remaining anchor");
  if (cleared.recovered.length !== 2) throw new Error("both original anchors should be recovered");
});

Deno.test("weekend and holiday partitions advance without a provider request", async () => {
  const state = defaultGapRecoveryBootstrap(["0000320193-24-000123"], 15);
  const dates = listRecoveryPartitionDates(state.coverage_start, state.coverage_end);
  state.partitions_completed = dates.filter((date) => date < "2026-10-30");
  state.next_partition_date = "2026-10-30";
  state.status = "running";
  const outcomes: Record<string, PartitionOutcomeRecord> = {};
  const fetches: string[] = [];
  const store = {
    state,
    outcomes,
    async lookup() {
      return {
        status: "found" as const,
        state: {
          ...this.state,
          partition_outcomes: this.outcomes,
          lease_holder: "worker-a",
          lease_expires_at: "2026-12-12T16:00:00.000Z",
        },
      };
    },
    async load() {
      const looked = await this.lookup();
      return looked.state;
    },
    async insertRecoveryBootstrapRow() {
      return true;
    },
    async upsert() {
      return false;
    },
    async tryAcquireLease() {
      return true;
    },
    async releaseLease() {},
    async findExistingDedupeKeys() {
      return new Map<string, string>();
    },
    async insertNewRows() {
      return 0;
    },
    async loadCheckpointAnchors() {
      return { ok: true as const, status: "valid" as const, revision: 15, anchors: ["0000320193-24-000123"] };
    },
    async saveCheckpointCas() {
      return "ok" as const;
    },
    async accessionKeysPresent() {
      return new Set<string>();
    },
    async accessionKeysInFilingDateRange() {
      return new Set<string>();
    },
    async commitPartitionOutcome(_holder: string, date: string, input: { outcome: PartitionOutcomeRecord; newlyInserted: number }) {
      if (this.state.partitions_completed.includes(date)) return true;
      this.state = {
        ...this.state,
        partitions_completed: [...this.state.partitions_completed, date],
        rows_inserted: this.state.rows_inserted + input.newlyInserted,
        next_partition_date: date,
        status: "running",
      };
      this.outcomes[date] = input.outcome;
      return true;
    },
  };
  const deps = {
    store,
    secUserAgent: "test",
    secFetch: async (url: string) => {
      fetches.push(url);
      if (url.includes("company_tickers_exchange")) {
        return { ok: true as const, status: 200, text: "", json: { data: [[320193, "Apple Inc.", "AAPL", "Nasdaq"]] } };
      }
      const date = url.match(/(\d{8})\.idx/)?.[1];
      const iso = date ? `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6)}` : "2026-10-30";
      return {
        ok: true as const,
        status: 200,
        text: `CIK|Company Name|Form Type|Date Filed|File Name\n320193|Apple Inc.|4|${iso}|edgar/data/320193/000032019324000123/0000320193-24-000123.txt\n`,
        json: null,
      };
    },
    nowIso: () => "2026-12-12T15:00:00.000Z",
    nowMs: () => Date.parse("2026-12-12T15:00:00.000Z"),
    runId: "worker-a",
    writeEnabled: true,
  };
  for (const date of ["2026-10-30", "2026-10-31", "2026-11-01", "2026-11-02"]) {
    const before = fetches.length;
    const result = await runSecGapRecoveryPartition(deps, "write", date, false);
    if (!result.ok) throw new Error(`${date} ${result.error}`);
    if ((date === "2026-10-31" || date === "2026-11-01") && fetches.length !== before) {
      throw new Error(`${date} requested the provider`);
    }
    if (store.outcomes[date]?.status !== (date.endsWith("30") || date.endsWith("02") ? "completed" : "no_index")) {
      throw new Error(`${date} stored ${store.outcomes[date]?.status}`);
    }
  }
  for (const holiday of ["2026-11-11", "2026-11-26"]) {
    store.state = {
      ...store.state,
      partitions_completed: dates.filter((date) => date < holiday),
      next_partition_date: holiday,
    };
    const before = fetches.length;
    const result = await runSecGapRecoveryPartition(deps, "write", holiday, false);
    if (!result.ok) throw new Error(`${holiday} ${result.error}`);
    if (fetches.length !== before) throw new Error(`${holiday} requested the provider`);
    if (store.outcomes[holiday]?.status !== "no_index") throw new Error(holiday);
  }
  if (store.state.rows_inserted !== 0) throw new Error("calendar completions must not insert filings");
});
