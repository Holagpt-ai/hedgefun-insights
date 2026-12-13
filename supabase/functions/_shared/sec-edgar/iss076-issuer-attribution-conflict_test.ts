import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { runSecGapRecoveryPartition } from "./gap-recovery-runner.ts";
import { defaultGapRecoveryBootstrap, type PartitionOutcomeRecord } from "./gap-recovery-store.ts";
import { collectSecIssuerEvidence, parseCompanyTickersExchangeUniverse, type SecFeedEntry } from "./ingest.ts";

const NOW = "2026-12-13T16:00:00.000Z";

const NOV02_CIK = "0001696558";
const NOV02_ACCESSION = "0001213900-26-114920";

function index(lines: string[]): string {
  return ["CIK|Company Name|Form Type|Date Filed|File Name", ...lines].join("\n");
}

function line(cik: string, name: string, form: string, accession: string, filed = "20261102"): string {
  const digits = accession.replaceAll("-", "");
  return `${Number(cik)}|${name}|${form}|${filed}|edgar/data/${Number(cik)}/${digits}/${accession}.txt`;
}

const NOV02_UNIVERSE = {
  data: [[1696558, "Listed issuer", "SYM", "Nasdaq"]],
};

function recoveryState() {
  const state = defaultGapRecoveryBootstrap(["0000320193-24-000123"], 15);
  state.status = "running";
  state.next_partition_date = "2026-11-02";
  state.partitions_completed = ["2026-10-26", "2026-10-27"];
  state.rows_inserted = 692;
  return state;
}

function storeFor(indexText: string, universe: typeof NOV02_UNIVERSE) {
  const state = recoveryState();
  const evidence = new Set<string>();
  const catalyst = new Map<string, string>();
  let commits = 0;
  const outcomes: Record<string, PartitionOutcomeRecord> = {};
  const store = {
    state,
    evidence,
    catalyst,
    get commits() {
      return commits;
    },
    async lookup() {
      return {
        status: "found" as const,
        state: {
          ...this.state,
          partition_outcomes: outcomes,
          lease_holder: "worker-a",
          lease_expires_at: "2026-12-13T18:00:00.000Z",
        },
      };
    },
    async load() {
      return (await this.lookup()).state;
    },
    async insertRecoveryBootstrapRow() {
      return true;
    },
    async upsert() {
      return true;
    },
    async tryAcquireLease() {
      return true;
    },
    async releaseLease() {},
    async findExistingDedupeKeys(keys: string[]) {
      const found = new Map<string, string>();
      for (const key of keys) {
        const value = catalyst.get(key);
        if (value) found.set(key, value);
      }
      return found;
    },
    async insertNewRows(rows: Record<string, unknown>[]) {
      for (const row of rows) catalyst.set(String(row.dedupe_key), "provider_reported");
      return rows.length;
    },
    async insertRecoveryFilings(input: { rows: Record<string, unknown>[] }) {
      return await this.insertNewRows(input.rows);
    },
    async insertIssuerEvidence(input: { rows: Record<string, unknown>[] }) {
      let added = 0;
      for (const row of input.rows) {
        const identity = String(row.issuer_identity);
        if (!evidence.has(identity)) {
          evidence.add(identity);
          added += 1;
        }
      }
      return added;
    },
    async issuerEvidencePresent(identities: string[]) {
      return new Set(identities.filter((identity) => evidence.has(identity)));
    },
    async loadCheckpointAnchors() {
      return { ok: true as const, status: "valid" as const, revision: 15, anchors: ["0000320193-24-000123"] };
    },
    async saveCheckpointCas() {
      return "ok" as const;
    },
    async accessionKeysPresent() {
      return new Set<string>(["0000320193-24-000123"]);
    },
    async accessionKeysInFilingDateRange() {
      return new Set<string>();
    },
    async commitPartitionOutcome(_holder: string, date: string, input: { outcome: PartitionOutcomeRecord }) {
      commits += 1;
      outcomes[date] = input.outcome;
      if (!state.partitions_completed.includes(date)) state.partitions_completed.push(date);
      return true;
    },
  };
  const deps = {
    store,
    secUserAgent: "test",
    secFetch: async (url: string) => {
      if (url.includes("company_tickers_exchange")) {
        return { ok: true as const, status: 200, json: universe, text: "" };
      }
      return { ok: true as const, status: 200, json: null, text: indexText };
    },
    nowIso: () => NOW,
    nowMs: () => Date.parse(NOW),
    runId: "worker-a",
    writeEnabled: true,
  };
  return { store, deps };
}

Deno.test("ISS-076 — Nov 2 blocking accession class is not unresolved after parenthetical fix", async () => {
  const text = index([
    line(NOV02_CIK, "Listed issuer (DELAWARE)", "8-K", NOV02_ACCESSION),
  ]);
  const { deps } = storeFor(text, NOV02_UNIVERSE);
  const result = await runSecGapRecoveryPartition(deps, "dry_run", "2026-11-02", false);
  if (!result.ok) throw new Error(result.error);
  const diagnostics = result.body.diagnostics as {
    issuer_unresolved_entries: number;
    issuer_only_filings: number;
    normalized_rows: number;
  };
  assertEquals(diagnostics.issuer_unresolved_entries, 0);
  assertEquals(diagnostics.issuer_only_filings, 0);
  assertEquals(diagnostics.normalized_rows, 1);
});

Deno.test("ISS-076 — conflicting exchange-qualified ticker records private issuer evidence", () => {
  const parsed = parseCompanyTickersExchangeUniverse({
    data: [[70858, "Bank of America", "BAC", "NYSE"]],
  });
  if (!parsed.ok) throw new Error(parsed.reason);
  const entry: SecFeedEntry = {
    form_type: "8-K",
    cik: "0000070858",
    company_name: "Bank of America (NYSE: ZZZZ)",
    accession_number: "0000070858-26-000099",
    filing_date: "2026-11-02",
    accepted_at: null,
    filing_url: null,
    primary_document: null,
    sec_items: null,
  };
  const [row] = collectSecIssuerEvidence([entry], parsed);
  assertEquals(row.attribution_reason, "NO_ELIGIBLE_TICKER");
  assertEquals(row.unverified_security_symbol, "ZZZZ");
  assertEquals(row.candidate_securities.map((c) => c.ticker), ["BAC"]);
});