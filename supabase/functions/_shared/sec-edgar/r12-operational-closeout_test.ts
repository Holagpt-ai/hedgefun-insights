import { evaluateFreshFeedBridge } from "./gap-recovery-bridge.ts";
import { runSecGapRecoveryPartition } from "./gap-recovery-runner.ts";
import { defaultGapRecoveryBootstrap } from "./gap-recovery-store.ts";
import {
  classifySecIssuerFiling,
  createSecRequester,
  emptySecSummary,
  parseCompanyTickersExchangeUniverse,
  toCatalystRowsFromSec,
  type SecFeedEntry,
} from "./ingest.ts";

const mappedEntry = (accession: string, form = "8-K"): SecFeedEntry => ({
  form_type: form,
  cik: "0000320193",
  company_name: "Apple Inc.",
  accession_number: accession,
  filing_date: "2026-10-28",
  accepted_at: null,
  filing_url: null,
  primary_document: null,
  sec_items: null,
});

Deno.test("request counters record attempts, completions, and only observed statuses", async () => {
  const summary = emptySecSummary();
  let calls = 0;
  const secFetch = createSecRequester("Stocksist/1.0 test@example.com", summary, {
    nowMs: () => 0,
    sleepFn: async () => {},
    retryRateLimit: false,
    fetchFn: () => {
      calls += 1;
      if (calls === 1) return Promise.reject(Object.assign(new Error("down"), { name: "AbortError" }));
      return Promise.resolve(new Response("ok", { status: 200 }));
    },
  });
  const result = await secFetch("https://www.sec.gov/example");
  if (!result.ok || result.status !== 200) throw new Error("the completed request should succeed");
  if (summary.sec_requests !== 2 || summary.sec_requests_completed !== 1) {
    throw new Error(`attempted ${summary.sec_requests}, completed ${summary.sec_requests_completed}`);
  }
  if (JSON.stringify(summary.sec_http_statuses) !== JSON.stringify([null, 200])) {
    throw new Error("a failed attempt must not receive an invented HTTP status");
  }
});

Deno.test("issuer exclusions distinguish out of scope, unresolved listings, and ambiguous attribution", () => {
  const universe = parseCompanyTickersExchangeUniverse({
    data: [
      [320193, "Apple Inc.", "AAPL", "Nasdaq"],
      [70858, "Bank of America", "BAC", "NYSE"],
      [70858, "Bank of America", "BOA", "NYSE"],
    ],
  });
  if (!universe.ok) throw new Error("a populated ticker map should validate");
  if (classifySecIssuerFiling(mappedEntry("0000320193-26-000028"), universe) !== "mapped") {
    throw new Error("a single listed ticker should map");
  }
  const outsider = { ...mappedEntry("0000000001-26-000001"), cik: "0000000001" };
  if (classifySecIssuerFiling(outsider, universe) !== "out_of_scope") {
    throw new Error("a CIK absent from the exchange universe is out of scope");
  }
  const listedWithoutTicker = { ...mappedEntry("0000070858-26-000099"), cik: "0000070858", form_type: "8-K" };
  if (classifySecIssuerFiling({ ...listedWithoutTicker, cik: "0000099999" }, { ok: true, map: universe.map, ciksSeen: new Set(["0000099999"]) }) !== "unresolved") {
    throw new Error("a CIK seen without a usable ticker stays unresolved");
  }
  if (classifySecIssuerFiling(listedWithoutTicker, universe) !== "unresolved") {
    throw new Error("ambiguous common-share attribution must not pick a ticker");
  }
  const rows = toCatalystRowsFromSec([mappedEntry("0000320193-26-000028")], universe.map, emptySecSummary());
  if (rows.length !== 1 || rows[0].published_at != null || rows[0].event_time != null) {
    throw new Error("a daily-index filing must keep a null publication timestamp");
  }
  if (rows[0].facts.publication_timestamp_status !== "unavailable") {
    throw new Error("missing publication time must be recorded without inventing one");
  }
});

Deno.test("out-of-scope filings do not block the bridge and unresolved issuers fail closed", () => {
  const reached = evaluateFreshFeedBridge({
    entries: [
      { accession: "0000000001-26-000001", form_type: "8-K", cik: "0000000001", eligibility: "out_of_scope" },
      { accession: "0000320193-24-000123", form_type: "10-Q", cik: "0000320193", eligibility: "eligible" },
    ],
    recoveredAccessions: new Set(["0000320193-24-000123"]),
    persistedAccessions: new Set(["0000320193-24-000123"]),
    pagesFetched: 1,
    exhaustedPageBudget: false,
    expectedRevision: 15,
    coverageEnd: "2026-12-03",
  });
  if (!reached.ok) throw new Error(reached.error);
  if (reached.evidence.eligible_required !== 0 || reached.evidence.out_of_scope_filings !== 1) {
    throw new Error("an out-of-scope included form must not be required before the boundary");
  }
  const blocked = evaluateFreshFeedBridge({
    entries: [
      { accession: "0000070858-26-000099", form_type: "8-K", cik: "0000070858", eligibility: "unresolved" },
      { accession: "0000320193-24-000123", form_type: "10-Q", cik: "0000320193", eligibility: "eligible" },
    ],
    recoveredAccessions: new Set(["0000320193-24-000123"]),
    persistedAccessions: new Set(["0000320193-24-000123"]),
    pagesFetched: 1,
    exhaustedPageBudget: false,
    expectedRevision: 15,
    coverageEnd: "2026-12-03",
  });
  if (blocked.ok || blocked.error !== "BRIDGE_UNRESOLVED_ISSUER") {
    throw new Error("an unresolved in-scope issuer must not be treated as recovered");
  }
});

Deno.test("dry-run diagnostics count the shared provider requests", async () => {
  const summary = emptySecSummary();
  const state = defaultGapRecoveryBootstrap(["0000320193-24-000123"], 15);
  state.status = "running";
  state.next_partition_date = "2026-10-28";
  state.partitions_completed = [];
  const store = {
    state,
    async lookup() {
      return {
        status: "found" as const,
        state: { ...this.state, partition_outcomes: {}, lease_holder: "worker-a", lease_expires_at: "2026-12-13T18:00:00.000Z" },
      };
    },
    async load() {
      return (await this.lookup()).state;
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
  };
  const index = [
    "CIK|Company Name|Form Type|Date Filed|File Name",
    "320193|Apple Inc.|8-K|20261028|edgar/data/320193/000032019326000028/0000320193-26-000028.txt",
    "1|Private Issuer|8-K|20261028|edgar/data/1/000000000126000001/0000000001-26-000001.txt",
    "320193|Apple Inc.|4|20261028|edgar/data/320193/000032019326000099/0000320193-26-000099.txt",
  ].join("\n");
  const result = await runSecGapRecoveryPartition({
    store,
    secUserAgent: "test",
    requestSummary: summary,
    secFetch: createSecRequester("Stocksist/1.0 test@example.com", summary, {
      nowMs: () => 0,
      sleepFn: async () => {},
      retryRateLimit: false,
      fetchFn: (url) => {
        if (String(url).includes("company_tickers_exchange")) {
          return Promise.resolve(new Response(JSON.stringify({ data: [[320193, "Apple Inc.", "AAPL", "Nasdaq"]] }), { status: 200 }));
        }
        return Promise.resolve(new Response(index, { status: 200 }));
      },
    }),
    nowIso: () => "2026-12-13T15:00:00.000Z",
    nowMs: () => Date.parse("2026-12-13T15:00:00.000Z"),
    runId: "worker-a",
    writeEnabled: true,
  }, "dry_run", "2026-10-28", false);
  if (!result.ok) throw new Error(result.error);
  const diagnostics = result.body.diagnostics as Record<string, unknown>;
  if (diagnostics.provider_requests_attempted !== 2 || diagnostics.provider_requests_completed !== 2) {
    throw new Error(`requests attempted ${diagnostics.provider_requests_attempted}`);
  }
  if (JSON.stringify(diagnostics.provider_http_statuses) !== JSON.stringify([200, 200])) {
    throw new Error("dry-run should report the observed provider statuses");
  }
  if (diagnostics.issuer_mapped_entries !== 1 || diagnostics.issuer_out_of_scope_entries !== 1 || diagnostics.excluded_forms !== 1) {
    throw new Error(`mapping split mapped=${diagnostics.issuer_mapped_entries} out=${diagnostics.issuer_out_of_scope_entries} excluded=${diagnostics.excluded_forms}`);
  }
  if (diagnostics.newly_inserted_rows !== null || diagnostics.confirmed_persisted_rows !== null) {
    throw new Error("dry-run must not report inserted rows");
  }
  if (diagnostics.publication_timestamps_missing !== diagnostics.normalized_rows) {
    throw new Error("daily-index rows without an acceptance time stay untimestamped");
  }
  if (diagnostics.partition_completion !== "dry_run_validated") throw new Error(String(diagnostics.partition_completion));
});

Deno.test("ticker-map validation rejects empty, malformed, and invalid rows", () => {
  const valid = parseCompanyTickersExchangeUniverse({ data: [[320193, "Apple Inc.", "AAPL", "Nasdaq"]] });
  if (!valid.ok) throw new Error("a normal exchange row should validate");
  const empty = parseCompanyTickersExchangeUniverse({ data: [] });
  const malformed = parseCompanyTickersExchangeUniverse({ fields: ["cik"] });
  const missing = parseCompanyTickersExchangeUniverse(null);
  const invalid = parseCompanyTickersExchangeUniverse({ data: ["not-a-row", [320193, "Apple Inc."]] });
  if (empty.ok || empty.reason !== "empty") throw new Error("an empty ticker map is not a validated universe");
  if (malformed.ok || malformed.reason !== "malformed") throw new Error("unexpected JSON must not become an empty universe");
  if (missing.ok || missing.reason !== "missing") throw new Error("missing provider material must stay distinct");
  if (invalid.ok || invalid.reason !== "invalid_rows") throw new Error("invalid ticker-map rows must reject the universe");
  if (classifySecIssuerFiling({ ...mappedEntry("0000000001-26-000001"), cik: "0000000001" }, valid) !== "out_of_scope") {
    throw new Error("a CIK absent from a valid universe is out of scope");
  }
});

Deno.test("an invalid issuer universe does not complete a partition or reconciliation", async () => {
  let writes = 0;
  let reconciles = 0;
  const state = defaultGapRecoveryBootstrap(["0000320193-24-000123"], 15);
  state.status = "running";
  state.coverage_start = "2026-10-28";
  state.coverage_end = "2026-10-28";
  state.next_partition_date = "2026-10-28";
  state.partitions_completed = [];
  state.anchors_recovered = ["0000320193-24-000123"];
  state.anchors_missing = [];
  const store = {
    state,
    async lookup() {
      return {
        status: "found" as const,
        state: { ...this.state, partition_outcomes: {}, lease_holder: "worker-a", lease_expires_at: "2026-12-13T18:00:00.000Z" },
      };
    },
    async load() {
      return (await this.lookup()).state;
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
      writes += 1;
      return 0;
    },
    async loadCheckpointAnchors() {
      return { ok: true as const, status: "valid" as const, revision: 15, anchors: ["0000320193-24-000123"] };
    },
    async saveCheckpointCas() {
      return "ok" as const;
    },
    async accessionKeysPresent() {
      return new Set(["0000320193-24-000123"]);
    },
    async accessionKeysInFilingDateRange() {
      return new Set<string>();
    },
    async reconcileCheckpointAtomic() {
      reconciles += 1;
      return "ok" as const;
    },
  };
  const index = [
    "CIK|Company Name|Form Type|Date Filed|File Name",
    "1|Private Issuer|8-K|20261028|edgar/data/1/000000000126000001/0000000001-26-000001.txt",
  ].join("\n");
  const deps = {
    store,
    secUserAgent: "test",
    secFetch: async (url: string) => {
      if (url.includes("company_tickers_exchange")) return { ok: true as const, status: 200, json: { data: [] }, text: "" };
      return { ok: true as const, status: 200, json: null, text: index };
    },
    nowIso: () => "2026-12-13T15:00:00.000Z",
    nowMs: () => Date.parse("2026-12-13T15:00:00.000Z"),
    runId: "worker-a",
    writeEnabled: true,
  };
  const partition = await runSecGapRecoveryPartition(deps, "write", "2026-10-28", false);
  if (partition.ok || partition.error !== "ISSUER_UNIVERSE_INVALID" || writes !== 0) {
    throw new Error("an empty ticker map must not complete the partition");
  }
  store.state.status = "completed";
  store.state.anchors_missing = [];
  const reconcile = await runSecGapRecoveryPartition(deps, "reconcile_checkpoint", "", true);
  if (reconcile.ok || reconcile.error !== "ISSUER_UNIVERSE_INVALID" || reconciles !== 0) {
    throw new Error(`an invalid universe must not reconcile, got ${reconcile.ok ? "ok" : reconcile.error}`);
  }
});

Deno.test("unresolved issuers return the blocking CIK, accession, and reason", async () => {
  const state = defaultGapRecoveryBootstrap(["0000320193-24-000123"], 15);
  state.status = "running";
  state.next_partition_date = "2026-10-28";
  const store = {
    state,
    async lookup() {
      return {
        status: "found" as const,
        state: { ...this.state, partition_outcomes: {}, lease_holder: "worker-a", lease_expires_at: "2026-12-13T18:00:00.000Z" },
      };
    },
    async load() {
      return (await this.lookup()).state;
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
  };
  const index = [
    "CIK|Company Name|Form Type|Date Filed|File Name",
    "70858|Bank of America|8-K|20261028|edgar/data/70858/000007085826000099/0000070858-26-000099.txt",
  ].join("\n");
  const result = await runSecGapRecoveryPartition({
    store,
    secUserAgent: "test",
    secFetch: async (url: string) => {
      if (url.includes("company_tickers_exchange")) {
        return {
          ok: true as const,
          status: 200,
          json: { data: [[70858, "Bank of America", "", "NYSE"]] },
          text: "",
        };
      }
      return { ok: true as const, status: 200, json: null, text: index };
    },
    nowIso: () => "2026-12-13T15:00:00.000Z",
    nowMs: () => Date.parse("2026-12-13T15:00:00.000Z"),
    runId: "worker-a",
    writeEnabled: true,
  }, "dry_run", "2026-10-28", false);
  if (result.ok || result.error !== "ISSUER_UNRESOLVED") throw new Error(result.ok ? "unresolved issuer completed" : result.error);
  const issuers = result.details?.unresolved_issuers as { cik: string; accession_number: string; reason: string }[];
  if (!issuers || issuers.length !== 1 || issuers[0].cik !== "0000070858" || issuers[0].accession_number !== "0000070858-26-000099" || issuers[0].reason !== "NO_USABLE_TICKER") {
    throw new Error(`missing unresolved evidence: ${JSON.stringify(result.details)}`);
  }
  const diagnostics = result.details?.diagnostics as { entries_parsed?: number; issuer_unresolved_entries?: number; provider_requests_attempted?: number | null };
  if (diagnostics?.entries_parsed !== 1 || diagnostics.issuer_unresolved_entries !== 1 || diagnostics.provider_requests_attempted !== null) {
    throw new Error(`blocked diagnostics must report the parsed index without inventing provider status: ${JSON.stringify(result.details)}`);
  }
});
