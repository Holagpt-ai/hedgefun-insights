import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  buildLatestFilingsAtomUrl,
  SEC_COMPANY_TICKERS_EXCHANGE_URL,
  SEC_LATEST_FILINGS_ATOM_URL,
  secDedupeKey,
} from "../_shared/sec-edgar/ingest.ts";
import {
  applyCheckpointCas,
  SEC_EDGAR_STREAM_KEY,
  type CheckpointSaveRequest,
  type SecEdgarCheckpoint,
} from "../_shared/sec-edgar/checkpoint.ts";
import { applySecSyncRunOutcome } from "../_shared/sec-edgar/sync-outcome.ts";
import {
  handleSyncSecEdgarFilings,
  resetSecEdgarCikCacheForTests,
  type SecEdgarStore,
  type SecSyncControl,
} from "./handler.ts";

const SYNC_SECRET = "test-sync-secret";
const NVDA_ACC = "0001045810-26-000001";
const ALPHA_ACC = "0000002222-26-000100";
const OLD_ACC = "0001045810-26-000099";

function entryXml(form: string, name: string, cik: string, acc: string): string {
  return `
  <entry>
    <title>${form} - ${name} (${cik}) (Filer)</title>
    <link rel="alternate" type="text/html" href="https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${acc.replaceAll("-", "")}/${acc}-index.htm" />
    <id>urn:tag:sec.gov,2008:accession-number=${acc}</id>
    <updated>2026-09-07T13:17:00-04:00</updated>
    <summary type="html">Filed: 2026-09-07 AccNo: ${acc}</summary>
    <category scheme="https://www.sec.gov/" term="${form}" />
  </entry>`;
}

function feedXml(entries: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?><feed xmlns="http://www.w3.org/2005/Atom">${entries}</feed>`;
}

const PAGE0 = feedXml(
  entryXml("8-K", "NVIDIA CORP", "0001045810", NVDA_ACC) +
    entryXml("4", "IGNORE FORM", "0001045810", "0001045810-26-000003"),
);
const PAGE1 = feedXml(entryXml("10-Q", "ALPHA CLASS INC", "0000002222", ALPHA_ACC));
const PAGE2 = feedXml(entryXml("8-K/A", "NVIDIA CORP", "0001045810", OLD_ACC));

const CIK_JSON = JSON.stringify({
  fields: ["cik", "name", "ticker", "exchange"],
  data: [
    [1045810, "NVIDIA CORP", "NVDA", "Nasdaq"],
    [2222, "ALPHA CLASS INC", "ALPHA", "NYSE"],
  ],
});

function envMap(extra: Record<string, string | undefined> = {}) {
  const base: Record<string, string | undefined> = {
    SYNC_SECRET,
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "service-role",
    SEC_USER_AGENT: "Stocksist/1.0 test@example.com",
    SEC_EDGAR_WRITE_ENABLED: extra.SEC_EDGAR_WRITE_ENABLED,
    ...extra,
  };
  return (key: string) => base[key];
}

function fetchByStart(pages: Record<number, string | "error"> = { 0: PAGE0 }) {
  const urls: string[] = [];
  const fetchFn: typeof fetch = (input) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    urls.push(url);
    if (url === SEC_COMPANY_TICKERS_EXCHANGE_URL) {
      return Promise.resolve(new Response(CIK_JSON, { status: 200 }));
    }
    let start = 0;
    try {
      start = Number(new URL(url).searchParams.get("start") ?? "0");
    } catch {
      start = 0;
    }
    const page = pages[start];
    if (page === "error") return Promise.resolve(new Response("down", { status: 500 }));
    if (typeof page === "string") return Promise.resolve(new Response(page, { status: 200 }));
    return Promise.resolve(new Response("unexpected", { status: 500 }));
  };
  return { urls, fetchFn };
}

function memoryStore(
  opts: {
    existing?: string[];
    existingStates?: Record<string, string>;
    checkpoint?: SecEdgarCheckpoint | null;
    insertFails?: boolean;
    saveFails?: boolean;
    conflictOnSave?: boolean;
    loadFails?: boolean;
    loadInconsistent?: boolean;
    loadFrozenAbsent?: boolean;
    leaseBusy?: boolean;
    ingestionPaused?: boolean;
    failurePauseThreshold?: number;
    sharedControl?: SecSyncControl;
    shared?: { row: SecEdgarCheckpoint | null };
  } = {},
): SecEdgarStore & {
  control: SecSyncControl;
  inserts: Record<string, unknown>[][];
  saves: SecEdgarCheckpoint[];
  loads: number;
  finds: number;
  runs: number;
  current(): SecEdgarCheckpoint | null;
} {
  const inserts: Record<string, unknown>[][] = [];
  const saves: SecEdgarCheckpoint[] = [];
  const box = opts.shared ?? { row: opts.checkpoint ?? null };
  let loads = 0;
  let finds = 0;
  let runs = 0;
  const controlBox: SecSyncControl = opts.sharedControl ?? {
    consecutive_failures: 0,
    ingestion_paused: opts.ingestionPaused === true,
    failure_pause_threshold: opts.failurePauseThreshold ?? 3,
    last_success_at: null,
  };
  return {
    control: controlBox,
    inserts,
    saves,
    get loads() {
      return loads;
    },
    get finds() {
      return finds;
    },
    get runs() {
      return runs;
    },
    current: () => box.row,
    findExistingDedupeKeys: async (keys) => {
      finds += 1;
      const map = new Map<string, string>();
      for (const k of keys) {
        if ((opts.existing ?? []).includes(k)) {
          map.set(k, opts.existingStates?.[k] ?? "provider_reported");
        }
      }
      return map;
    },
    tryAcquireLease: async () => (opts.leaseBusy ? false : true),
    releaseLease: async () => {},
    loadSyncControl: async () => ({ ...controlBox }),
    recordSyncRun: async () => {
      runs += 1;
    },
    noteSyncRunOutcome: async (success) => {
      const out = applySecSyncRunOutcome(
        {
          consecutive_failures: controlBox.consecutive_failures,
          ingestion_paused: controlBox.ingestion_paused,
          failure_pause_threshold: controlBox.failure_pause_threshold,
        },
        success,
      );
      controlBox.consecutive_failures = out.consecutive_failures;
      controlBox.ingestion_paused = out.ingestion_paused;
      return out;
    },
    insertNewRows: async (rows) => {
      if (opts.insertFails) return null;
      inserts.push(rows);
      return rows.length;
    },
    loadCheckpoint: async () => {
      loads += 1;
      if (opts.loadFails) return { ok: false, reason: "DATABASE_ERROR" };
      if (opts.loadInconsistent) return { ok: false, reason: "CHECKPOINT_INCONSISTENT" };
      if (opts.loadFrozenAbsent) return { ok: true, checkpoint: null };
      return { ok: true, checkpoint: box.row };
    },
    saveCheckpoint: async (request) => {
      if (opts.saveFails) return { ok: false, reason: "CHECKPOINT_WRITE_FAILED" };
      if (opts.conflictOnSave) return { ok: false, reason: "CHECKPOINT_CONFLICT" };
      const applied = applyCheckpointCas(box.row, request);
      if (!applied.ok) return applied;
      box.row = applied.checkpoint;
      saves.push(applied.checkpoint);
      return applied;
    },
  };
}

function checkpoint(accessions: string[], revision = 0): SecEdgarCheckpoint {
  return {
    stream_key: SEC_EDGAR_STREAM_KEY,
    anchor_accessions: accessions,
    revision,
    anchor_observed_at: "2026-09-07T00:00:00.000Z",
    last_success_at: "2026-09-07T00:00:00.000Z",
    head_updated_at: null,
    pages_fetched: 1,
  };
}

async function invoke(
  body: string | null,
  opts: {
    env?: Record<string, string | undefined>;
    store?: ReturnType<typeof memoryStore>;
    fetch?: ReturnType<typeof fetchByStart>;
    auth?: string;
    loadGapRecoveryState?: () => Promise<import("../_shared/sec-edgar/gap-recovery.ts").GapRecoveryState | null>;
  } = {},
) {
  resetSecEdgarCikCacheForTests();
  const fetch = opts.fetch ?? fetchByStart();
  const store = opts.store ?? memoryStore();
  const req = new Request("http://localhost/sync-sec-edgar-filings", {
    method: "POST",
    headers: {
      Authorization: opts.auth ?? `Bearer ${SYNC_SECRET}`,
      "Content-Type": "application/json",
    },
    body,
  });
  const res = await handleSyncSecEdgarFilings(req, {
    env: envMap(opts.env),
    fetchFn: fetch.fetchFn,
    store,
    loadGapRecoveryState: opts.loadGapRecoveryState,
  });
  const json = await res.json();
  return { res, json, store, fetch };
}

Deno.test("no mode defaults to dry_run and performs zero writes", async () => {
  const { res, json, store } = await invoke(null);
  assertEquals(res.status, 200);
  assertEquals(json.mode, "dry_run");
  assertEquals(json.checkpoint_status, "absent");
  assertEquals(json.rows_upserted, 0);
  assertEquals(store.inserts.length, 0);
  assertEquals(store.saves.length, 0);
  assert(json.rows_would_insert >= 1);
});

Deno.test("dry_run compares existing keys and does not insert or create checkpoint", async () => {
  const existing = [secDedupeKey(NVDA_ACC, "NVDA")];
  const { res, json, store } = await invoke('{"mode":"dry_run"}', {
    store: memoryStore({ existing }),
  });
  assertEquals(res.status, 200);
  assertEquals(json.mode, "dry_run");
  assertEquals(json.rows_existing, 1);
  assertEquals(json.rows_would_insert, 0);
  assertEquals(store.inserts.length, 0);
  assertEquals(store.saves.length, 0);
});

Deno.test("write requested with switch false returns WRITE_DISABLED", async () => {
  const { res, json, store } = await invoke('{"mode":"write"}', {
    env: { SEC_EDGAR_WRITE_ENABLED: "false" },
  });
  assertEquals(res.status, 409);
  assertEquals(json.error, "WRITE_DISABLED");
  assertEquals(store.inserts.length, 0);
  assertEquals(store.saves.length, 0);
  assertEquals(store.loads, 0);
});

Deno.test("write without checkpoint bootstraps from page 0 only", async () => {
  const fetch = fetchByStart({ 0: PAGE0, 100: PAGE1 });
  const { res, json, store } = await invoke('{"mode":"write"}', {
    env: { SEC_EDGAR_WRITE_ENABLED: "true" },
    fetch,
  });
  assertEquals(res.status, 200);
  assertEquals(json.mode, "write");
  assertEquals(json.checkpoint_status, "bootstrapped");
  assertEquals(json.pages_fetched, 1);
  assertEquals(store.inserts.length, 1);
  assertEquals(store.saves.length, 1);
  assertEquals(store.saves[0]?.revision, 0);
  assertEquals(store.saves[0]?.anchor_accessions.includes(NVDA_ACC), true);
  assertEquals(store.saves[0]?.anchor_accessions.includes("0001045810-26-000003"), true);
  assertEquals(fetch.urls.filter((u) => u.includes("browse-edgar")).length, 1);
});

Deno.test("previous anchor on page 0 fetches one page and reaches boundary", async () => {
  const { res, json, store } = await invoke('{"mode":"write"}', {
    env: { SEC_EDGAR_WRITE_ENABLED: "true" },
    store: memoryStore({ checkpoint: checkpoint([NVDA_ACC]) }),
    fetch: fetchByStart({ 0: PAGE0, 100: PAGE1 }),
  });
  assertEquals(res.status, 200);
  assertEquals(json.checkpoint_status, "boundary_reached");
  assertEquals(json.checkpoint_boundary_reached, true);
  assertEquals(json.pages_fetched, 1);
  assertEquals(store.saves[0]?.anchor_accessions[0], NVDA_ACC);
  assertEquals(store.saves[0]?.revision, 1);
});

Deno.test("previous anchor on page 2 walks start=0,100,200", async () => {
  const fetch = fetchByStart({ 0: PAGE0, 100: PAGE1, 200: PAGE2 });
  const { res, json } = await invoke('{"mode":"write"}', {
    env: { SEC_EDGAR_WRITE_ENABLED: "true" },
    store: memoryStore({ checkpoint: checkpoint([OLD_ACC]) }),
    fetch,
  });
  assertEquals(res.status, 200);
  assertEquals(json.checkpoint_boundary_reached, true);
  assertEquals(json.pages_fetched, 3);
  const starts = fetch.urls
    .filter((u) => u.includes("browse-edgar"))
    .map((u) => new URL(u).searchParams.get("start"));
  assertEquals(starts, ["0", "100", "200"]);
});

Deno.test("anchor not reached by max pages is CHECKPOINT_GAP with zero writes", async () => {
  const pages: Record<number, string> = {};
  for (let i = 0; i < 20; i += 1) {
    pages[i * 100] = feedXml(entryXml("8-K", "NVIDIA CORP", "0001045810", `0001045810-26-${String(i).padStart(6, "0")}`));
  }
  const store = memoryStore({ checkpoint: checkpoint(["0009999999-26-000001"]) });
  const { res, json } = await invoke('{"mode":"write"}', {
    env: { SEC_EDGAR_WRITE_ENABLED: "true" },
    store,
    fetch: fetchByStart(pages),
  });
  assertEquals(res.status, 409);
  assertEquals(json.error, "CHECKPOINT_GAP");
  assertEquals(store.inserts.length, 0);
  assertEquals(store.saves.length, 0);
});

Deno.test("provider error on page 2 writes nothing and does not advance checkpoint", async () => {
  const store = memoryStore({ checkpoint: checkpoint([OLD_ACC]) });
  const { res, json } = await invoke('{"mode":"write"}', {
    env: { SEC_EDGAR_WRITE_ENABLED: "true" },
    store,
    fetch: fetchByStart({ 0: PAGE0, 100: "error" }),
  });
  assertEquals(res.status, 502);
  assertEquals(json.error, "PROVIDER_ERROR");
  assertEquals(store.inserts.length, 0);
  assertEquals(store.saves.length, 0);
});

Deno.test("Catalyst insertion failure does not advance checkpoint", async () => {
  const store = memoryStore({ insertFails: true });
  const { res, json } = await invoke('{"mode":"write"}', {
    env: { SEC_EDGAR_WRITE_ENABLED: "true" },
    store,
  });
  assertEquals(res.status, 500);
  assertEquals(json.error, "DATABASE_ERROR");
  assertEquals(store.saves.length, 0);
});

Deno.test("checkpoint update failure after insert returns CHECKPOINT_WRITE_FAILED", async () => {
  const store = memoryStore({ saveFails: true });
  const { res, json } = await invoke('{"mode":"write"}', {
    env: { SEC_EDGAR_WRITE_ENABLED: "true" },
    store,
  });
  assertEquals(res.status, 500);
  assertEquals(json.error, "CHECKPOINT_WRITE_FAILED");
  assertEquals(store.inserts.length, 1);
  assertEquals(store.saves.length, 0);
});

Deno.test("successful write inserts rows and advances checkpoint to current page-0 accessions", async () => {
  const store = memoryStore();
  const { res, json } = await invoke('{"mode":"write"}', {
    env: { SEC_EDGAR_WRITE_ENABLED: "true" },
    store,
  });
  assertEquals(res.status, 200);
  assert(json.rows_upserted >= 1);
  assertEquals(store.saves[0]?.anchor_accessions.includes(NVDA_ACC), true);
  assertEquals(store.saves[0]?.anchor_accessions.includes("0001045810-26-000003"), true);
});

Deno.test("dry-run may read checkpoint but never writes events or checkpoint", async () => {
  const store = memoryStore({ checkpoint: checkpoint([NVDA_ACC]) });
  const { res, json } = await invoke('{"mode":"dry_run"}', { store });
  assertEquals(res.status, 200);
  assertEquals(json.checkpoint_present, true);
  assertEquals(json.checkpoint_boundary_reached, true);
  assertEquals(store.inserts.length, 0);
  assertEquals(store.saves.length, 0);
});

Deno.test("unauthorized request performs zero SEC and DB work", async () => {
  const fetch = fetchByStart();
  const store = memoryStore();
  const { res, json } = await invoke('{"mode":"write"}', {
    env: { SEC_EDGAR_WRITE_ENABLED: "true" },
    fetch,
    store,
    auth: "Bearer wrong",
  });
  assertEquals(res.status, 403);
  assertEquals(json.error, "AUTH_FAILED");
  assertEquals(fetch.urls.length, 0);
  assertEquals(store.loads, 0);
  assertEquals(store.finds, 0);
  assertEquals(store.inserts.length, 0);
  assertEquals(store.saves.length, 0);
});

Deno.test("repeated write is dedupe-safe", async () => {
  const existing = [secDedupeKey(NVDA_ACC, "NVDA")];
  const store = memoryStore({ existing, checkpoint: checkpoint([NVDA_ACC]) });
  const { res, json } = await invoke('{"mode":"write"}', {
    env: { SEC_EDGAR_WRITE_ENABLED: "true" },
    store,
  });
  assertEquals(res.status, 200);
  assertEquals(store.inserts.length, 0);
  assertEquals(json.rows_existing, 1);
  assertEquals(store.saves.length, 1);
});

Deno.test("caller cannot override paging or checkpoint configuration", async () => {
  const fetch = fetchByStart();
  const { res } = await invoke(
    '{"mode":"dry_run","start":500,"owner":"include","count":10}',
    { fetch },
  );
  assertEquals(res.status, 400);
  assertEquals(fetch.urls.length, 0);

  const ok = await invoke('{"mode":"dry_run"}', { fetch: fetchByStart() });
  assertEquals(ok.res.status, 200);
  assertEquals(
    ok.fetch.urls.filter((u) => u.includes("browse-edgar")).every((u) =>
      u === buildLatestFilingsAtomUrl(0) || u === SEC_LATEST_FILINGS_ATOM_URL
    ),
    true,
  );
  assertEquals(ok.fetch.urls.some((u) => u.includes("owner=include")), false);
});

Deno.test("holiday has no special disable behavior", async () => {
  const { res, json } = await invoke('{"mode":"dry_run"}');
  assertEquals(res.status, 200);
  assertEquals(json.mode, "dry_run");
  assertEquals(json.error, undefined);
});

Deno.test("invalid loaded checkpoint is inconsistent and does not invent placeholders", async () => {
  const { res, json, store } = await invoke('{"mode":"write"}', {
    env: { SEC_EDGAR_WRITE_ENABLED: "true" },
    store: memoryStore({ loadInconsistent: true }),
  });
  assertEquals(res.status, 409);
  assertEquals(json.error, "CHECKPOINT_INCONSISTENT");
  assertEquals(store.inserts.length, 0);
  assertEquals(store.saves.length, 0);
  assertEquals(store.current(), null);

  const emptyAnchors = await invoke('{"mode":"write"}', {
    env: { SEC_EDGAR_WRITE_ENABLED: "true" },
    store: memoryStore({
      checkpoint: { ...checkpoint([NVDA_ACC]), anchor_accessions: [] },
    }),
  });
  assertEquals(emptyAnchors.res.status, 409);
  assertEquals(emptyAnchors.json.error, "CHECKPOINT_INCONSISTENT");
  assertEquals(emptyAnchors.store.inserts.length, 0);
  assertEquals(emptyAnchors.store.saves.length, 0);
});

Deno.test("CAS update from revision 4 succeeds and stale expected 4 is rejected", async () => {
  const shared = { row: checkpoint([NVDA_ACC], 4) };
  const store = memoryStore({
    checkpoint: shared.row,
    shared,
  });
  const { res, json } = await invoke('{"mode":"write"}', {
    env: { SEC_EDGAR_WRITE_ENABLED: "true" },
    store,
  });
  assertEquals(res.status, 200);
  assertEquals(store.saves[0]?.revision, 5);
  assertEquals(store.current()?.revision, 5);
  const newerAnchors = store.current()?.anchor_accessions ?? [];
  assertEquals(newerAnchors.includes(NVDA_ACC), true);

  const stale: CheckpointSaveRequest = {
    expectedRevision: 4,
    nextCheckpoint: checkpoint(["0009999999-26-000001"], 5),
  };
  const staleResult = applyCheckpointCas(store.current(), stale);
  assertEquals(staleResult.ok, false);
  if (!staleResult.ok) assertEquals(staleResult.reason, "CHECKPOINT_CONFLICT");
  assertEquals(store.current()?.revision, 5);
  assertEquals(store.current()?.anchor_accessions, newerAnchors);
  assertEquals(json.rows_upserted >= 1, true);
});

Deno.test("competing bootstrap insert-if-absent is rejected", async () => {
  const shared = { row: null as SecEdgarCheckpoint | null };
  const first = memoryStore({ shared });
  const second = memoryStore({ shared, loadFrozenAbsent: true });
  const a = await invoke('{"mode":"write"}', {
    env: { SEC_EDGAR_WRITE_ENABLED: "true" },
    store: first,
  });
  assertEquals(a.res.status, 200);
  assertEquals(first.saves[0]?.revision, 0);
  assertEquals(shared.row?.revision, 0);

  const b = await invoke('{"mode":"write"}', {
    env: { SEC_EDGAR_WRITE_ENABLED: "true" },
    store: second,
  });
  assertEquals(b.res.status, 409);
  assertEquals(b.json.error, "CHECKPOINT_CONFLICT");
  assertEquals(second.saves.length, 0);
  assertEquals(shared.row?.revision, 0);
  assertEquals(b.store.inserts.length, 1);
});

Deno.test("checkpoint conflict after Catalyst insert remains dedupe-safe", async () => {
  const store = memoryStore({ conflictOnSave: true });
  const { res, json } = await invoke('{"mode":"write"}', {
    env: { SEC_EDGAR_WRITE_ENABLED: "true" },
    store,
  });
  assertEquals(res.status, 409);
  assertEquals(json.error, "CHECKPOINT_CONFLICT");
  assertEquals(store.inserts.length, 1);
  assertEquals(store.saves.length, 0);
  assertEquals(store.current(), null);
});

Deno.test("attribution_invalidated dedupe keys are skipped and counted", async () => {
  const key = secDedupeKey(NVDA_ACC, "NVDA");
  const store = memoryStore({
    existing: [key],
    existingStates: { [key]: "attribution_invalidated" },
    checkpoint: checkpoint([NVDA_ACC]),
  });
  const { res, json } = await invoke('{"mode":"write"}', {
    env: { SEC_EDGAR_WRITE_ENABLED: "true" },
    store,
  });
  assertEquals(res.status, 200);
  assertEquals(json.rows_skipped_invalidated, 1);
  assertEquals(json.rows_existing, 1);
  assertEquals(store.inserts.length, 0);
});

Deno.test("lease busy returns LEASE_BUSY without SEC fetch", async () => {
  const fetch = fetchByStart();
  const store = memoryStore({ leaseBusy: true });
  const { res, json } = await invoke('{"mode":"dry_run"}', { fetch, store });
  assertEquals(res.status, 409);
  assertEquals(json.error, "LEASE_BUSY");
  assertEquals(fetch.urls.length, 0);
  assertEquals(store.runs, 1);
});

Deno.test("ingestion paused blocks write mode before provider calls", async () => {
  const fetch = fetchByStart();
  const store = memoryStore({ ingestionPaused: true });
  const { res, json } = await invoke('{"mode":"write"}', {
    env: { SEC_EDGAR_WRITE_ENABLED: "true" },
    fetch,
    store,
  });
  assertEquals(res.status, 409);
  assertEquals(json.error, "INGESTION_PAUSED");
  assertEquals(fetch.urls.length, 0);
  assertEquals(store.loads, 0);
});

Deno.test("gap recovery running blocks recurring sync", async () => {
  const fetch = fetchByStart();
  const { res, json } = await invoke('{"mode":"dry_run"}', {
    fetch,
    loadGapRecoveryState: async () => ({
      recovery_id: "issuer_direct_oct26_dec03_v1",
      stream_key: SEC_EDGAR_STREAM_KEY,
      coverage_start: "2026-10-26",
      coverage_end: "2026-12-03",
      next_partition_date: "2026-10-26",
      status: "running",
      canonical_checkpoint_revision: 1,
      historical_anchor_accessions: [],
      required_anchor_accessions: [],
      anchors_recovered: [],
      anchors_missing: [],
      partitions_completed: [],
      rows_inserted: 0,
      last_error: null,
      reconciliation_status: "unreconciled" as const,
      fresh_anchor_accessions: [],
      reconciled_at: null,
    }),
  });
  assertEquals(res.status, 409);
  assertEquals(json.error, "RECOVERY_IN_PROGRESS");
  assertEquals(fetch.urls.length, 0);
});

Deno.test("successful run records telemetry fields", async () => {
  const { res, json, store } = await invoke('{"mode":"dry_run"}');
  assertEquals(res.status, 200);
  assertEquals(json.run_status, "ok");
  assert(typeof json.run_id === "string" && json.run_id.length > 0);
  assert(json.duration_ms >= 0);
  assertEquals(store.runs, 1);
});

Deno.test("three qualifying failures auto-pause ingestion", async () => {
  const store = memoryStore();
  const fetch = fetchByStart({ 0: "error" });
  for (let i = 0; i < 3; i++) {
    const { res } = await invoke('{"mode":"write"}', {
      env: { SEC_EDGAR_WRITE_ENABLED: "true" },
      store,
      fetch,
    });
    assertEquals(res.status, 502);
  }
  assertEquals(store.control.ingestion_paused, true);
  assertEquals(store.control.consecutive_failures, 3);
});

Deno.test("successful run resets failures but leaves pause latched", async () => {
  const store = memoryStore({
    sharedControl: {
      consecutive_failures: 2,
      ingestion_paused: true,
      failure_pause_threshold: 3,
      last_success_at: null,
    },
  });
  const { res, json } = await invoke('{"mode":"dry_run"}', { store });
  assertEquals(res.status, 200);
  assertEquals(json.consecutive_failures, 0);
  assertEquals(json.ingestion_paused, true);
  assertEquals(store.control.consecutive_failures, 0);
  assertEquals(store.control.ingestion_paused, true);
});

Deno.test("lease busy does not increment consecutive failures", async () => {
  const store = memoryStore({ leaseBusy: true });
  await invoke('{"mode":"write"}', {
    env: { SEC_EDGAR_WRITE_ENABLED: "true" },
    store,
  });
  assertEquals(store.control.consecutive_failures, 0);
  assertEquals(store.control.ingestion_paused, false);
});
