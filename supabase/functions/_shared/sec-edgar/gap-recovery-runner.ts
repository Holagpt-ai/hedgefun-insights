import {
  classifyDailyIndexHttpStatus,
  parseEdgarDailyMasterIndex,
  partitionDateInRecoveryWindow,
} from "./daily-index.ts";
import {
  edgarDailyIndexUrl,
  listRecoveryPartitionDates,
  recordPartitionComplete,
  type GapRecoveryState,
  type SecGapRecoveryMode,
  validateRecoveryPartitionDate,
} from "./gap-recovery.ts";
import {
  defaultGapRecoveryBootstrap,
  type GapRecoveryStore,
  type PartitionOutcomeRecord,
} from "./gap-recovery-store.ts";
import {
  createSecRequester,
  emptySecSummary,
  parseCompanyTickersExchangeJson,
  partitionSecIngestRows,
  SEC_COMPANY_TICKERS_EXCHANGE_URL,
  toCatalystRowsFromSec,
  type SecFetchResult,
  type SecSyncSummary,
} from "./ingest.ts";
import { normalizeAnchorAccessions } from "./checkpoint.ts";

export type GapRecoveryRunResult =
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; status: number; error: string };

export type GapRecoveryRunnerDeps = {
  store: GapRecoveryStore;
  secUserAgent: string;
  secFetch: (url: string) => Promise<SecFetchResult>;
  nowIso: () => string;
  nowMs: () => number;
  runId: string;
  writeEnabled: boolean;
};

async function loadOrBootstrapState(deps: GapRecoveryRunnerDeps): Promise<{
  state: GapRecoveryState;
  outcomes: Record<string, PartitionOutcomeRecord>;
} | null> {
  const loaded = await deps.store.load();
  if (loaded) {
    return { state: loaded, outcomes: loaded.partition_outcomes };
  }
  const checkpoint = await deps.store.loadCheckpointAnchors();
  if (!checkpoint) return null;
  const anchors = normalizeAnchorAccessions(checkpoint.anchors) ?? [];
  const state = defaultGapRecoveryBootstrap(anchors, checkpoint.revision);
  return { state, outcomes: {} };
}

function accessionsInEntries(entries: readonly { accession_number: string }[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const e of entries) {
    if (!seen.has(e.accession_number)) {
      seen.add(e.accession_number);
      out.push(e.accession_number);
    }
  }
  return out;
}

export async function runSecGapRecoveryPartition(
  deps: GapRecoveryRunnerDeps,
  mode: SecGapRecoveryMode,
  partitionDate: string,
  authorizeCheckpointAdvance: boolean,
): Promise<GapRecoveryRunResult> {
  if (mode === "status") {
    const loaded = await deps.store.load();
    const checkpoint = await deps.store.loadCheckpointAnchors();
    return {
      ok: true,
      body: {
        mode,
        recovery: loaded,
        checkpoint_anchors: checkpoint?.anchors ?? [],
        checkpoint_revision: checkpoint?.revision ?? null,
      },
    };
  }

  const boot = await loadOrBootstrapState(deps);
  if (!boot) {
    return { ok: false, status: 500, error: "DATABASE_ERROR" };
  }
  let { state, outcomes } = boot;

  if (!validateRecoveryPartitionDate(partitionDate, state)) {
    return { ok: false, status: 400, error: "VALIDATION_ERROR" };
  }
  if (!partitionDateInRecoveryWindow(partitionDate, state.coverage_start, state.coverage_end)) {
    return { ok: false, status: 400, error: "VALIDATION_ERROR" };
  }

  if (mode === "reconcile_checkpoint") {
    if (!authorizeCheckpointAdvance) {
      return { ok: false, status: 400, error: "AUTHORIZATION_REQUIRED" };
    }
    if (state.status !== "completed") {
      return { ok: false, status: 409, error: "RECOVERY_INCOMPLETE" };
    }
    if (state.anchors_missing.length > 0) {
      return { ok: false, status: 409, error: "ANCHORS_MISSING" };
    }
    const revision = state.canonical_checkpoint_revision;
    if (revision === null) {
      return { ok: false, status: 409, error: "CHECKPOINT_REVISION_UNKNOWN" };
    }
    const present = await deps.store.accessionKeysPresent(state.required_anchor_accessions);
    const missing = state.required_anchor_accessions.filter((a) => !present.has(a));
    if (missing.length > 0) {
      return { ok: false, status: 409, error: "ANCHORS_NOT_PERSISTED" };
    }
    const cas = await deps.store.saveCheckpointCas(
      revision,
      state.required_anchor_accessions,
      deps.nowIso(),
    );
    if (cas !== "ok") {
      return { ok: false, status: cas === "conflict" ? 409 : 500, error: "CHECKPOINT_CONFLICT" };
    }
    return {
      ok: true,
      body: {
        mode,
        reconciled: true,
        revision_advanced_from: revision,
        anchors: state.required_anchor_accessions,
      },
    };
  }

  const leased = await deps.store.tryAcquireLease(deps.runId, 120);
  if (leased === null) return { ok: false, status: 500, error: "DATABASE_ERROR" };
  if (!leased) return { ok: false, status: 409, error: "RECOVERY_LEASE_BUSY" };

  try {
    if (state.status === "pending") {
      state = { ...state, status: "running" };
    }

    const url = edgarDailyIndexUrl(partitionDate);
    const fetchResult = await deps.secFetch(url);

    if (!fetchResult.ok) {
      const kind = classifyDailyIndexHttpStatus(fetchResult.status ?? 500);
      if (kind === "no_index") {
        const outcome: PartitionOutcomeRecord = {
          status: mode === "dry_run" ? "dry_run_validated" : "no_index",
          entries_parsed: 0,
          rows_would_insert: 0,
          rows_inserted: 0,
          anchors_seen: [],
          validated_at: deps.nowIso(),
        };
        outcomes = { ...outcomes, [partitionDate]: outcome };
        if (mode === "write") {
          state = recordPartitionComplete(state, partitionDate, 0, []);
          await deps.store.upsert(state, outcomes);
        }
        return {
          ok: true,
          body: {
            mode,
            partition_date: partitionDate,
            daily_index_url: url,
            partition_status: "no_index",
            dry_run: mode === "dry_run",
            outcome,
            state_status: mode === "write" ? state.status : state.status,
          },
        };
      }
      state = { ...state, last_error: fetchResult.reason, status: "failed" };
      outcomes = {
        ...outcomes,
        [partitionDate]: { status: "failed", error: fetchResult.reason },
      };
      await deps.store.upsert(state, outcomes);
      return { ok: false, status: 502, error: fetchResult.reason };
    }

    const parsed = parseEdgarDailyMasterIndex(fetchResult.text);
    if (parsed.lines_scanned === 0 && parsed.entries.length === 0) {
      outcomes = {
        ...outcomes,
        [partitionDate]: {
          status: "failed",
          error: "empty_or_unparsed_index",
          validated_at: deps.nowIso(),
        },
      };
      await deps.store.upsert({ ...state, last_error: "empty_or_unparsed_index" }, outcomes);
      return { ok: false, status: 422, error: "EMPTY_INDEX" };
    }

    const cikResult = await deps.secFetch(SEC_COMPANY_TICKERS_EXCHANGE_URL);
    if (!cikResult.ok || cikResult.json === null) {
      state = { ...state, status: "failed", last_error: cikResult.ok ? "CIK_MAP_PARSE" : cikResult.reason };
      await deps.store.upsert(state, outcomes);
      return { ok: false, status: 502, error: "CIK_MAP_UNAVAILABLE" };
    }
    const cikMap = parseCompanyTickersExchangeJson(cikResult.json);
    const summary: SecSyncSummary = emptySecSummary();
    const catalystRows = toCatalystRowsFromSec(parsed.entries, cikMap, summary);
    const dedupeKeys = catalystRows.map((r) => r.dedupe_key);
    const existing = await deps.store.findExistingDedupeKeys(dedupeKeys);
    if (!existing) {
      return { ok: false, status: 500, error: "DATABASE_ERROR" };
    }
    const parts = partitionSecIngestRows(catalystRows, existing);
    const anchorsSeen = accessionsInEntries(parsed.entries);
    const requiredSet = new Set(state.required_anchor_accessions);
    const anchorsHitInPartition = anchorsSeen.filter((a) => requiredSet.has(a));

    if (mode === "dry_run") {
      const outcome: PartitionOutcomeRecord = {
        status: "dry_run_validated",
        entries_parsed: parsed.entries.length,
        rows_would_insert: parts.incoming.length,
        rows_inserted: 0,
        anchors_seen: anchorsHitInPartition,
        validated_at: deps.nowIso(),
      };
      outcomes = { ...outcomes, [partitionDate]: outcome };
      await deps.store.upsert(state, outcomes);
      return {
        ok: true,
        body: {
          mode: "dry_run",
          partition_date: partitionDate,
          daily_index_url: url,
          partition_status: "dry_run_validated",
          summary: sanitizeSummary(summary),
          rows_would_insert: parts.incoming.length,
          rows_skipped_existing: parts.existing.length,
          anchors_seen_in_partition: anchorsHitInPartition,
          required_anchors_remaining: state.anchors_missing.length,
          lines_scanned: parsed.lines_scanned,
        },
      };
    }

    if (mode !== "write") {
      return { ok: false, status: 400, error: "UNSUPPORTED_MODE" };
    }
    if (!deps.writeEnabled) {
      return { ok: false, status: 409, error: "WRITE_DISABLED" };
    }

    const inserted = parts.incoming.length > 0
      ? await deps.store.insertNewRows(parts.incoming as unknown as Record<string, unknown>[])
      : 0;
    if (inserted === null) {
      return { ok: false, status: 500, error: "DATABASE_ERROR" };
    }

    state = recordPartitionComplete(state, partitionDate, inserted, anchorsHitInPartition);
    outcomes = {
      ...outcomes,
      [partitionDate]: {
        status: "completed",
        entries_parsed: parsed.entries.length,
        rows_inserted: inserted,
        anchors_seen: anchorsHitInPartition,
        validated_at: deps.nowIso(),
      },
    };
    await deps.store.upsert(state, outcomes);

    return {
      ok: true,
      body: {
        mode: "write",
        partition_date: partitionDate,
        partition_status: "completed",
        rows_inserted: inserted,
        summary: sanitizeSummary(summary),
        state_status: state.status,
        anchors_recovered: state.anchors_recovered,
        anchors_missing: state.anchors_missing,
        partitions_remaining: listRecoveryPartitionDates(state.coverage_start, state.coverage_end)
          .filter((d) => !state.partitions_completed.includes(d)).length,
      },
    };
  } finally {
    await deps.store.releaseLease(deps.runId);
  }
}

function sanitizeSummary(summary: SecSyncSummary) {
  return {
    feed_entries_read: summary.feed_entries_read,
    relevant_forms_found: summary.relevant_forms_found,
    rows_validated: summary.rows_validated,
    sec_requests: summary.sec_requests,
  };
}

export function buildGapRecoverySecFetch(userAgent: string, summary: SecSyncSummary) {
  return createSecRequester(userAgent, summary, { retryRateLimit: false });
}