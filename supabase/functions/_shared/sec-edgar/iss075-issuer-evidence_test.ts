import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { evaluateFreshFeedBridge } from "./gap-recovery-bridge.ts";
import { runSecGapRecoveryPartition } from "./gap-recovery-runner.ts";
import { defaultGapRecoveryBootstrap, type PartitionOutcomeRecord } from "./gap-recovery-store.ts";
import { collectSecIssuerEvidence, parseCompanyTickersExchangeUniverse, type SecFeedEntry } from "./ingest.ts";
import { secIssuerIdentityKey } from "./sec-filing-attribution.ts";
import { handleSyncSecEdgarFilings, resetSecEdgarCikCacheForTests } from "../../sync-sec-edgar-filings/handler.ts";
import { SEC_EDGAR_STREAM_KEY, type SecEdgarCheckpoint } from "./checkpoint.ts";
import { applyCheckpointCas } from "./checkpoint.ts";
import { SEC_COMPANY_TICKERS_EXCHANGE_URL } from "./ingest.ts";

const NOW = "2026-12-13T15:00:00.000Z";

function index(lines: string[]): string {
  return ["CIK|Company Name|Form Type|Date Filed|File Name", ...lines].join("\n");
}

function line(cik: string, name: string, form: string, accession: string): string {
  const digits = accession.replaceAll("-", "");
  return `${Number(cik)}|${name}|${form}|20261028|edgar/data/${Number(cik)}/${digits}/${accession}.txt`;
}

const UNIVERSE = {
  data: [
    [1045810, "NVIDIA CORP", "NVDA", "Nasdaq"],
    [70858, "Bank of America", "BAC", "NYSE"],
    [70858, "Bank of America", "BOA", "NYSE"],
    [320193, "Apple Inc", "AAPL", "Nasdaq"],
    [320193, "Apple Inc", "APLE", "Nasdaq"],
  ],
};

function recoveryState() {
  const state = defaultGapRecoveryBootstrap(["0000320193-24-000123"], 15);
  state.status = "running";
  state.next_partition_date = "2026-10-28";
  state.partitions_completed = ["2026-10-26", "2026-10-27"];
  state.rows_inserted = 692;
  return state;
}

function storeFor(indexText: string, opts: { stale?: boolean; shortRead?: boolean; preseed?: string[] } = {}) {
  const state = recoveryState();
  const evidence = new Set(opts.preseed ?? []);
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
      if (opts.stale) return null;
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
      if (opts.shortRead) return new Set<string>();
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
        return { ok: true as const, status: 200, json: UNIVERSE, text: "" };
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

Deno.test("multi-ticker prospectus and ambiguous class stay issuer-level", async () => {
  const text = index([
    line("0001045810", "NVIDIA CORP", "8-K", "0001045810-26-000001"),
    line("0000070858", "Bank of America", "424B5", "0000070858-26-000010"),
    line("0000070858", "Bank of America", "8-K", "0000070858-26-000011"),
  ]);
  const { deps } = storeFor(text);
  const result = await runSecGapRecoveryPartition(deps, "dry_run", "2026-10-28", false);
  if (!result.ok) throw new Error(result.error);
  const diagnostics = result.body.diagnostics as {
    issuer_mapped_entries: number;
    issuer_only_filings: number;
    issuer_unresolved_entries: number;
    normalized_rows: number;
  };
  assertEquals(diagnostics.issuer_mapped_entries, 1);
  assertEquals(diagnostics.issuer_only_filings, 2);
  assertEquals(diagnostics.issuer_unresolved_entries, 0);
  assertEquals(diagnostics.normalized_rows, 1);
  assertEquals(result.body.rows_would_insert, 1);
});

Deno.test("explicit ticker evidence still attributes one security", async () => {
  const text = index([
    line("0000320193", "Apple (NYSE: AAPL)", "8-K", "0000320193-26-000028"),
  ]);
  const { deps } = storeFor(text);
  const result = await runSecGapRecoveryPartition(deps, "dry_run", "2026-10-28", false);
  if (!result.ok) throw new Error(result.error);
  const diagnostics = result.body.diagnostics as { issuer_mapped_entries: number; issuer_only_filings: number; normalized_rows: number };
  assertEquals(diagnostics.issuer_mapped_entries, 1);
  assertEquals(diagnostics.issuer_only_filings, 0);
  assertEquals(diagnostics.normalized_rows, 1);
});

Deno.test("invalid universe fails closed and unmatched exchange ticker keeps issuer evidence", async () => {
  const text = index([line("0000070858", "Bank of America (NYSE: ZZZZ)", "8-K", "0000070858-26-000012")]);
  const invalid = storeFor(text);
  invalid.deps.secFetch = async (url: string) => {
    if (url.includes("company_tickers_exchange")) {
      return { ok: true as const, status: 200, json: { data: [] }, text: "" };
    }
    return { ok: true as const, status: 200, json: null, text };
  };
  const blockedUniverse = await runSecGapRecoveryPartition(invalid.deps, "dry_run", "2026-10-28", false);
  if (blockedUniverse.ok || blockedUniverse.error !== "ISSUER_UNIVERSE_INVALID") {
    throw new Error(blockedUniverse.ok ? "invalid universe completed" : blockedUniverse.error);
  }
  const diagnostics = blockedUniverse.details?.diagnostics as { provider_requests_attempted: number | null };
  assertEquals(diagnostics.provider_requests_attempted, null);

  const { deps } = storeFor(text);
  const issuerConflict = await runSecGapRecoveryPartition(deps, "dry_run", "2026-10-28", false);
  if (!issuerConflict.ok) {
    throw new Error(issuerConflict.ok ? "" : issuerConflict.error);
  }
  const parsed = issuerConflict.body.diagnostics as { entries_parsed: number; issuer_only_filings: number };
  assertEquals(parsed.entries_parsed, 1);
  assertEquals(parsed.issuer_only_filings, 1);
});

Deno.test("mixed partition completes only after issuer evidence is read back", async () => {
  const text = index([
    line("0001045810", "NVIDIA CORP", "8-K", "0001045810-26-000001"),
    line("0000070858", "Bank of America", "424B5", "0000070858-26-000010"),
  ]);
  const partial = storeFor(text, { shortRead: true });
  const blocked = await runSecGapRecoveryPartition(partial.deps, "write", "2026-10-28", false);
  if (blocked.ok || blocked.error !== "DATABASE_ERROR" || partial.store.commits !== 0) {
    throw new Error(`partial issuer evidence must not complete, commits=${partial.store.commits}`);
  }

  const stale = storeFor(text, { stale: true });
  const rejected = await runSecGapRecoveryPartition(stale.deps, "write", "2026-10-28", false);
  if (rejected.ok || rejected.error !== "DATABASE_ERROR" || stale.store.evidence.size !== 0 || stale.store.commits !== 0) {
    throw new Error("stale worker must not write issuer evidence");
  }

  const ready = storeFor(text);
  const completed = await runSecGapRecoveryPartition(ready.deps, "write", "2026-10-28", false);
  if (!completed.ok || completed.body.rows_inserted !== 1 || ready.store.evidence.size !== 1) {
    throw new Error(`mixed completion failed: ${completed.ok ? completed.body.rows_inserted : completed.error}`);
  }
  const outcome = ready.store.state.partitions_completed.includes("2026-10-28");
  if (!outcome || ready.store.commits !== 1) throw new Error("completion must follow read-back");
  const symbols = [...ready.store.catalyst.keys()];
  if (symbols.some((key) => key.endsWith(":BAC") || key.endsWith(":BOA"))) {
    throw new Error(`issuer filing was written as a ticker row: ${symbols.join(",")}`);
  }
  const replay = await runSecGapRecoveryPartition(ready.deps, "write", "2026-10-28", false);
  if (!replay.ok || ready.store.evidence.size !== 1 || replay.body.rows_inserted !== 0) {
    throw new Error("retry must not duplicate issuer evidence or catalyst rows");
  }
});

Deno.test("a pre-seeded issuer filing is not inserted twice", async () => {
  const text = index([line("0000070858", "Bank of America", "424B5", "0000070858-26-000010")]);
  const seeded = storeFor(text, { preseed: [secIssuerIdentityKey("0000070858-26-000010", "0000070858")] });
  const completed = await runSecGapRecoveryPartition(seeded.deps, "write", "2026-10-28", false);
  if (!completed.ok || seeded.store.evidence.size !== 1 || completed.body.rows_inserted !== 0) {
    throw new Error("existing issuer evidence must satisfy coverage without a second row");
  }
});

Deno.test("fresh-feed bridge requires persisted issuer evidence", () => {
  const missing = evaluateFreshFeedBridge({
    entries: [
      { accession: "0000070858-26-000010", form_type: "424B5", cik: "0000070858", eligibility: "issuer_only" },
      { accession: "0000320193-24-000123", form_type: "8-K", cik: "0000320193", eligibility: "eligible" },
    ],
    recoveredAccessions: new Set(["0000320193-24-000123"]),
    persistedAccessions: new Set(["0000320193-24-000123"]),
    pagesFetched: 1,
    exhaustedPageBudget: false,
    expectedRevision: 15,
    coverageEnd: "2026-12-03",
  });
  if (missing.ok || missing.error !== "BRIDGE_ISSUER_EVIDENCE_UNPERSISTED") {
    throw new Error(missing.ok ? "bridge completed without issuer evidence" : missing.error);
  }
  const complete = evaluateFreshFeedBridge({
    entries: [
      { accession: "0000070858-26-000010", form_type: "424B5", cik: "0000070858", eligibility: "issuer_only" },
      { accession: "0000320193-24-000123", form_type: "8-K", cik: "0000320193", eligibility: "eligible" },
    ],
    recoveredAccessions: new Set(["0000320193-24-000123"]),
    persistedAccessions: new Set(["0000320193-24-000123"]),
    persistedIssuerAccessions: new Set([secIssuerIdentityKey("0000070858-26-000010", "0000070858")]),
    pagesFetched: 1,
    exhaustedPageBudget: false,
    expectedRevision: 15,
    coverageEnd: "2026-12-03",
  });
  if (!complete.ok || complete.evidence.issuer_only_required !== 1 || complete.evidence.issuer_only_persisted !== 1) {
    throw new Error("persisted issuer evidence should satisfy the bridge");
  }
});

Deno.test("issuer evidence keeps every candidate unverified", () => {
  const parsed = parseCompanyTickersExchangeUniverse(UNIVERSE);
  if (!parsed.ok) throw new Error(parsed.reason);
  const entry: SecFeedEntry = {
    form_type: "424B5",
    cik: "0000070858",
    company_name: "Bank of America",
    accession_number: "0000070858-26-000010",
    filing_date: "2026-10-28",
    accepted_at: null,
    filing_url: "https://www.sec.gov/Archives/edgar/data/70858/000007085826000010/0000070858-26-000010-index.html",
    primary_document: null,
    sec_items: null,
  };
  const [row] = collectSecIssuerEvidence([entry], parsed);
  assertEquals(row.issuer_identity, secIssuerIdentityKey("0000070858-26-000010", "0000070858"));
  assertEquals(row.attribution_reason, "ISSUER_LEVEL_MULTI_TICKER");
  assertEquals(row.candidate_securities.map((candidate) => candidate.ticker), ["BAC", "BOA"]);
  if (row.candidate_securities.some((candidate) => candidate.verified_filing_target !== false)) {
    throw new Error("a candidate was marked as the filing target");
  }
});

Deno.test("ordinary ingestion reports issuer filings and does not assign them a ticker", async () => {
  resetSecEdgarCikCacheForTests();
  const feed = `<?xml version="1.0" encoding="UTF-8"?><feed xmlns="http://www.w3.org/2005/Atom">
    <entry>
      <title>8-K - NVIDIA CORP (0001045810) (Filer)</title>
      <link rel="alternate" type="text/html" href="https://www.sec.gov/Archives/edgar/data/1045810/000104581026000001/0001045810-26-000001-index.htm" />
      <id>urn:tag:sec.gov,2008:accession-number=0001045810-26-000001</id>
      <updated>2026-10-28T13:17:00-04:00</updated>
      <summary type="html">Filed: 2026-10-28 AccNo: 0001045810-26-000001</summary>
      <category scheme="https://www.sec.gov/" term="8-K" />
    </entry>
    <entry>
      <title>424B5 - Bank of America (0000070858) (Filer)</title>
      <link rel="alternate" type="text/html" href="https://www.sec.gov/Archives/edgar/data/70858/000007085826000010/0000070858-26-000010-index.htm" />
      <id>urn:tag:sec.gov,2008:accession-number=0000070858-26-000010</id>
      <updated>2026-10-28T13:17:00-04:00</updated>
      <summary type="html">Filed: 2026-10-28 AccNo: 0000070858-26-000010</summary>
      <category scheme="https://www.sec.gov/" term="424B5" />
    </entry>
  </feed>`;
  const inserts: Record<string, unknown>[][] = [];
  const issuerRows: Record<string, unknown>[] = [];
  const saves: SecEdgarCheckpoint[] = [];
  let checkpoint: SecEdgarCheckpoint | null = null;
  const fetchFn: typeof fetch = (input) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    if (url === SEC_COMPANY_TICKERS_EXCHANGE_URL) {
      return Promise.resolve(new Response(JSON.stringify(UNIVERSE), { status: 200 }));
    }
    const start = Number(new URL(url).searchParams.get("start") ?? "0");
    if (start === 0) return Promise.resolve(new Response(feed, { status: 200 }));
    return Promise.resolve(new Response(`<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"></feed>`, { status: 200 }));
  };
  const env = (key: string) => ({
    SYNC_SECRET: "test-sync-secret",
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "service-role",
    SEC_USER_AGENT: "Stocksist/1.0 test@example.com",
    SEC_EDGAR_WRITE_ENABLED: "true",
  }[key]);
  const store = {
    async findExistingDedupeKeys() {
      return new Map<string, string>();
    },
    async insertNewRows(rows: Record<string, unknown>[]) {
      inserts.push(rows);
      return rows.length;
    },
    async persistIssuerEvidence(rows: { issuer_identity: string }[]) {
      issuerRows.push(...rows);
      return rows.length;
    },
    async issuerEvidencePresent(identities: string[]) {
      return new Set(identities);
    },
    async loadCheckpoint() {
      return { ok: true as const, checkpoint };
    },
    async saveCheckpoint(request: { expectedRevision: number | null; nextCheckpoint: SecEdgarCheckpoint }) {
      const applied = applyCheckpointCas(checkpoint, request);
      if (!applied.ok) return applied;
      checkpoint = applied.checkpoint;
      saves.push(applied.checkpoint);
      return applied;
    },
    async tryAcquireLease() {
      return true;
    },
    async releaseLease() {},
    async loadSyncControl() {
      return { consecutive_failures: 0, ingestion_paused: false, failure_pause_threshold: 3, last_success_at: null };
    },
    async recordSyncRun() {},
    async noteSyncRunOutcome() {
      return { consecutive_failures: 0, ingestion_paused: false, auto_pause_applied: false };
    },
  };
  const dry = await handleSyncSecEdgarFilings(new Request("http://localhost/sync", {
    method: "POST",
    headers: { Authorization: "Bearer test-sync-secret", "Content-Type": "application/json" },
    body: "{}",
  }), { env, fetchFn, store });
  const dryJson = await dry.json();
  assertEquals(dry.status, 200);
  assertEquals(dryJson.issuer_only_filings, 1);
  assertEquals(dryJson.rows_would_insert, 1);
  assertEquals(inserts.length, 0);

  resetSecEdgarCikCacheForTests();
  const wrote = await handleSyncSecEdgarFilings(new Request("http://localhost/sync", {
    method: "POST",
    headers: { Authorization: "Bearer test-sync-secret", "Content-Type": "application/json" },
    body: '{"mode":"write"}',
  }), { env, fetchFn, store });
  const wroteJson = await wrote.json();
  if (wrote.status !== 200) throw new Error(JSON.stringify(wroteJson));
  assertEquals(issuerRows.length, 1);
  assertEquals(saves.length, 1);
  assertEquals(saves[0].stream_key, SEC_EDGAR_STREAM_KEY);
  const symbols = inserts.flat().map((row) => String(row.symbol));
  assertEquals(symbols, ["NVDA"]);
});
