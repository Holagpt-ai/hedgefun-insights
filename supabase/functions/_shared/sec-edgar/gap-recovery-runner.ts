import {
  classifyDailyIndexHttpStatus,
  parseEdgarDailyMasterIndex,
  partitionDateInRecoveryWindow,
  validateDailyIndexMaterial,
} from "./daily-index.ts";
import { confirmEligiblePersistence, evaluateFreshFeedBridge, walkFreshFeedBridge } from "./gap-recovery-bridge.ts";
import { historicalAnchorsStillMissing } from "./gap-recovery-reconcile.ts";
import {
  edgarDailyIndexUrl,
  latestFinalizedDailyIndexDate,
  listRecoveryPartitionDates,
  nextMissingPartitionDate,
  recordPartitionComplete,
  type GapRecoveryState,
  type SecGapRecoveryMode,
  validateRecoveryPartitionDate,
} from "./gap-recovery.ts";
import {
  clearGapRecoveryLookupContext,
  setGapRecoveryLookupContext,
} from "./gap-recovery-lookup-batching.ts";
import {
  type GapRecoveryStore,
  type PartitionOutcomeRecord,
} from "./gap-recovery-store.ts";
import {
  createSecRequester,
  emptySecSummary,
  parseCompanyTickersExchangeJson,
  partitionSecIngestRows,
  SEC_COMPANY_TICKERS_EXCHANGE_URL,
  SEC_INCLUDED_FORMS,
  toCatalystRowsFromSec,
  type SecFetchResult,
  type SecSyncSummary,
} from "./ingest.ts";
import { normalizeAnchorAccessions, type CheckpointAnchorLoad } from "./checkpoint.ts";
import { classifySecNonPublicationDay } from "./sec-non-publication-calendar.ts";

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

function checkpointReadFailure(load: CheckpointAnchorLoad): GapRecoveryRunResult | null {
  if (!load.ok && load.status === "database_error") {
    return { ok: false, status: 500, error: "DATABASE_ERROR" };
  }
  if (!load.ok && load.status === "invalid") {
    return { ok: false, status: 422, error: "CHECKPOINT_INVALID" };
  }
  return null;
}

async function insertAccountedFilings(
  deps: GapRecoveryRunnerDeps,
  rows: Record<string, unknown>[],
  expectedRevision: number | null,
): Promise<number | null> {
  if (rows.length === 0) return 0;
  if (deps.store.insertRecoveryFilings) {
    if (expectedRevision === null) return null;
    return await deps.store.insertRecoveryFilings({
      leaseHolder: deps.runId,
      expectedRevision,
      rows,
    });
  }
  return await deps.store.insertNewRows(rows);
}

async function persistBridgeFilings(
  deps: GapRecoveryRunnerDeps,
  feed: readonly { accession_number: string; form_type: string; cik: string; company_name: string | null; filing_date: string | null; accepted_at: string | null; filing_url: string | null; primary_document: string | null; sec_items: string[] | null }[],
  missing: ReadonlySet<string>,
  expectedRevision: number,
): Promise<{ ok: true; persisted: string[] } | { ok: false; error: string }> {
  const needed = feed.filter((entry) => missing.has(entry.accession_number));
  if (needed.length === 0) return { ok: false, error: "BRIDGE_ELIGIBLE_UNPERSISTED" };
  const cikResult = await deps.secFetch(SEC_COMPANY_TICKERS_EXCHANGE_URL);
  if (!cikResult.ok) return { ok: false, error: "CIK_MAP_UNAVAILABLE" };
  const summary = emptySecSummary();
  const rows = toCatalystRowsFromSec(needed, parseCompanyTickersExchangeJson(cikResult.json), summary);
  const produced = new Set(rows.map((row) => row.provider_article_id));
  const unmapped = needed
    .filter((entry) => SEC_INCLUDED_FORMS.has(entry.form_type) && !produced.has(entry.accession_number))
    .map((entry) => entry.accession_number);
  if (unmapped.length > 0) return { ok: false, error: "BRIDGE_PARTIAL_MAPPING" };
  const existing = await deps.store.findExistingDedupeKeys(rows.map((row) => row.dedupe_key));
  if (!existing) return { ok: false, error: "DATABASE_ERROR" };
  const parts = partitionSecIngestRows(rows, existing);
  const inserted = await insertAccountedFilings(
    deps,
    parts.incoming as unknown as Record<string, unknown>[],
    expectedRevision,
  );
  if (inserted === null || inserted !== parts.incoming.length) {
    return { ok: false, error: "BRIDGE_PARTIAL_WRITE" };
  }
  const presentAccessions = await deps.store.accessionKeysPresent(needed.map((entry) => entry.accession_number));
  const presentKeys = await deps.store.findExistingDedupeKeys(rows.map((row) => row.dedupe_key));
  if (presentAccessions === null || presentKeys === null) return { ok: false, error: "DATABASE_ERROR" };
  const confirmed = confirmEligiblePersistence({
    requiredAccessions: needed.map((entry) => entry.accession_number),
    expectedDedupeKeys: rows.map((row) => row.dedupe_key),
    presentAccessions,
    presentDedupeKeys: new Set(presentKeys.keys()),
    unmappedAccessions: unmapped,
  });
  if (!confirmed.ok) return { ok: false, error: confirmed.error };
  return { ok: true, persisted: confirmed.persisted };
}

async function persistState(
  deps: GapRecoveryRunnerDeps,
  state: GapRecoveryState,
  outcomes: Record<string, PartitionOutcomeRecord>,
): Promise<boolean> {
  if (deps.store.commitPartitionOutcome) {
    const completed = state.partitions_completed;
    const date = completed[completed.length - 1];
    const outcome = date ? outcomes[date] : undefined;
    if (date && (outcome?.status === "completed" || outcome?.status === "no_index")) {
      return await deps.store.commitPartitionOutcome(deps.runId, date, {
        newlyInserted: outcome.rows_inserted ?? 0,
        alreadyPresent: outcome.rows_already_present ?? 0,
        expectedEligible: outcome.eligible_expected ?? 0,
        anchorsAccounted: outcome.anchors_seen ?? [],
        outcome,
      });
    }
  }
  return await deps.store.upsert(state, outcomes, deps.runId);
}

export async function runSecGapRecoveryPartition(
  deps: GapRecoveryRunnerDeps,
  mode: SecGapRecoveryMode,
  partitionDate: string,
  authorizeCheckpointAdvance: boolean,
): Promise<GapRecoveryRunResult> {
  if (mode === "status") {
    const looked = await deps.store.lookup();
    if (looked.status === "database_unavailable") {
      return { ok: false, status: 503, error: "RECOVERY_STATE_UNAVAILABLE" };
    }
    if (looked.status === "invalid") {
      return { ok: false, status: 422, error: "RECOVERY_STATE_INVALID" };
    }
    const loaded = looked.status === "found" ? looked.state : null;
    const checkpoint = await deps.store.loadCheckpointAnchors();
    const failed = checkpointReadFailure(checkpoint);
    if (failed) return failed;
    if (!checkpoint.ok || checkpoint.status !== "valid") {
      return {
        ok: true,
        body: {
          mode,
          recovery: loaded,
          checkpoint_status: "missing",
          checkpoint_anchors: [],
          checkpoint_revision: null,
          read_only: true,
        },
      };
    }
    return {
      ok: true,
      body: {
        mode,
        recovery: loaded,
        checkpoint_status: "valid",
        checkpoint_anchors: checkpoint.anchors,
        checkpoint_revision: checkpoint.revision,
        read_only: true,
      },
    };
  }

  if (mode === "dry_run") {
    const looked = await deps.store.lookup();
    if (looked.status === "database_unavailable") {
      return { ok: false, status: 503, error: "RECOVERY_STATE_UNAVAILABLE" };
    }
    if (looked.status === "invalid") return { ok: false, status: 422, error: "RECOVERY_STATE_INVALID" };
    if (looked.status !== "found") return { ok: false, status: 409, error: "RECOVERY_NOT_INITIALIZED" };
    const persisted = looked.state;
    if (!validateRecoveryPartitionDate(partitionDate, persisted)) {
      return { ok: false, status: 400, error: "VALIDATION_ERROR" };
    }
    if (partitionDate > latestFinalizedDailyIndexDate(deps.nowMs())) {
      return { ok: false, status: 422, error: "PARTITION_NOT_FINALIZED" };
    }
    return await executePartitionFetch(deps, persisted, partitionDate, "dry_run", persisted.partition_outcomes);
  }

  if (mode === "reconcile_checkpoint") {
    if (!authorizeCheckpointAdvance) {
      return { ok: false, status: 400, error: "AUTHORIZATION_REQUIRED" };
    }
    const lookedUp = await deps.store.lookup();
    if (lookedUp.status === "database_unavailable") {
      return { ok: false, status: 503, error: "RECOVERY_STATE_UNAVAILABLE" };
    }
    if (lookedUp.status !== "found") return { ok: false, status: 409, error: "RECOVERY_NOT_INITIALIZED" };
    let loaded = lookedUp.state;

    const leased = await deps.store.tryAcquireLease(deps.runId, 120);
    if (leased === null) return { ok: false, status: 500, error: "DATABASE_ERROR" };
    if (!leased) return { ok: false, status: 409, error: "RECOVERY_LEASE_BUSY" };

    try {
      const reloaded = await deps.store.lookup();
      if (reloaded.status !== "found") return { ok: false, status: 503, error: "RECOVERY_STATE_UNAVAILABLE" };
      loaded = reloaded.state;
      if (loaded.status !== "completed") {
        return { ok: false, status: 409, error: "RECOVERY_INCOMPLETE" };
      }
      if (loaded.reconciliation_status === "reconciled") {
        return { ok: false, status: 409, error: "ALREADY_RECONCILED" };
      }

      const historical = loaded.historical_anchor_accessions.length > 0
        ? loaded.historical_anchor_accessions
        : loaded.required_anchor_accessions;
      setGapRecoveryLookupContext({ partition_date: null });
      let historicalPresent: Set<string> | null;
      let gapAccessions: Set<string> | null;
      try {
        historicalPresent = await deps.store.accessionKeysPresent(historical);
        gapAccessions = await deps.store.accessionKeysInFilingDateRange(
          loaded.coverage_start,
          loaded.coverage_end,
        );
      } finally {
        clearGapRecoveryLookupContext();
      }
      if (historicalPresent === null || gapAccessions === null) {
        return { ok: false, status: 500, error: "DATABASE_ERROR" };
      }
      const historicalMissing = historicalAnchorsStillMissing(historical, historicalPresent, loaded.anchors_recovered);
      if (historicalMissing.length > 0) {
        return { ok: false, status: 409, error: "HISTORICAL_ANCHORS_UNACCOUNTED" };
      }
      const revision = loaded.canonical_checkpoint_revision;
      if (revision === null) {
        return { ok: false, status: 409, error: "CHECKPOINT_REVISION_UNKNOWN" };
      }
      const observedAt = deps.nowIso();
      if (!deps.writeEnabled) {
        return { ok: false, status: 409, error: "WRITE_DISABLED" };
      }
      const revisionForBridge = loaded.canonical_checkpoint_revision;
      if (revisionForBridge === null) {
        return { ok: false, status: 409, error: "CHECKPOINT_REVISION_UNKNOWN" };
      }
      const bridge = await walkFreshFeedBridge({
        fetchSec: deps.secFetch,
        recoveredAccessions: gapAccessions,
        persistedAccessions: gapAccessions,
        expectedRevision: revisionForBridge,
        coverageEnd: loaded.coverage_end,
      });
      let bridgeResult = bridge;
      if (!bridgeResult.ok && bridgeResult.error === "BRIDGE_ELIGIBLE_UNPERSISTED") {
        const persisted = await persistBridgeFilings(
          deps,
          bridgeResult.feed,
          new Set(bridgeResult.missingEligible),
          revisionForBridge,
        );
        if (!persisted.ok) return { ok: false, status: 409, error: persisted.error };
        const persistedAccessions = new Set([...gapAccessions, ...persisted.persisted]);
        const retried = evaluateFreshFeedBridge({
          entries: bridgeResult.feed.map((entry) => ({
            accession: entry.accession_number,
            form_type: entry.form_type,
          })),
          recoveredAccessions: gapAccessions,
          persistedAccessions,
          pagesFetched: bridgeResult.pagesFetched,
          exhaustedPageBudget: false,
          expectedRevision: revisionForBridge,
          coverageEnd: loaded.coverage_end,
        });
        if (!retried.ok) return { ok: false, status: 409, error: retried.error };
        bridgeResult = {
          ...retried,
          feed: bridgeResult.feed,
          pagesFetched: bridgeResult.pagesFetched,
          page0Accessions: bridgeResult.page0Accessions,
        };
      }
      if (!bridgeResult.ok) {
        return { ok: false, status: 409, error: bridgeResult.error };
      }
      if (!deps.store.recordBridgeEvidence) {
        return { ok: false, status: 500, error: "BRIDGE_RPC_UNAVAILABLE" };
      }
      const recorded = await deps.store.recordBridgeEvidence(deps.runId, bridgeResult.evidence);
      if (!recorded) return { ok: false, status: 409, error: "BRIDGE_EVIDENCE_REJECTED" };
      if (!deps.store.reconcileCheckpointAtomic) {
        return { ok: false, status: 500, error: "RECONCILE_RPC_UNAVAILABLE" };
      }
      const freshAnchors = normalizeAnchorAccessions(bridgeResult.page0Accessions);
      if (!freshAnchors) return { ok: false, status: 409, error: "FRESH_ANCHORS_INVALID" };
      const headUpdatedAt = bridgeResult.feed.find((entry) => entry.accepted_at)?.accepted_at ?? null;
      const atomic = await deps.store.reconcileCheckpointAtomic({
        leaseHolder: deps.runId,
        expectedRevision: revision,
        freshAnchors,
        observedAt,
        headUpdatedAt,
        writeAuthorized: authorizeCheckpointAdvance && deps.writeEnabled,
      });
      if (atomic === "denied") return { ok: false, status: 409, error: "WRITE_DISABLED" };
      if (atomic === "conflict") return { ok: false, status: 409, error: "CHECKPOINT_CONFLICT" };
      if (atomic !== "ok") return { ok: false, status: 500, error: "RECOVERY_PERSIST_FAILED" };

      return {
        ok: true,
        body: {
          mode,
          reconciled: true,
          revision_advanced_from: revision,
          historical_anchors_preserved: historical,
          fresh_anchors: freshAnchors,
          overlap_accessions: freshAnchors.filter((accession) => gapAccessions.has(accession)),
          reconciliation_plan_validated: true,
          independent_ingestion_dry_run_required: true,
          post_reconcile_ingestion_would_reach_anchors: false,
          ingestion_paused_preserved: true,
        },
      };
    } finally {
      await deps.store.releaseLease(deps.runId);
    }
  }

  if (mode === "extend_coverage") {
    if (!deps.writeEnabled) return { ok: false, status: 409, error: "WRITE_DISABLED" };
    if (!deps.store.extendCoverage) return { ok: false, status: 500, error: "EXTEND_RPC_UNAVAILABLE" };
    const looked = await deps.store.lookup();
    if (looked.status === "database_unavailable") return { ok: false, status: 503, error: "RECOVERY_STATE_UNAVAILABLE" };
    if (looked.status !== "found") return { ok: false, status: 409, error: "RECOVERY_NOT_INITIALIZED" };
    if (looked.state.canonical_checkpoint_revision === null) {
      return { ok: false, status: 409, error: "CHECKPOINT_REVISION_UNKNOWN" };
    }
    const leased = await deps.store.tryAcquireLease(deps.runId, 120);
    if (leased === null) return { ok: false, status: 500, error: "DATABASE_ERROR" };
    if (!leased) return { ok: false, status: 409, error: "RECOVERY_LEASE_BUSY" };
    try {
      const extended = await deps.store.extendCoverage(
        deps.runId,
        partitionDate,
        looked.state.canonical_checkpoint_revision,
      );
      if (!extended) return { ok: false, status: 409, error: "COVERAGE_EXTENSION_REJECTED" };
      return { ok: true, body: { mode, coverage_end: partitionDate, ingestion_paused_preserved: true } };
    } finally {
      await deps.store.releaseLease(deps.runId);
    }
  }

  if (mode !== "write") {
    return { ok: false, status: 400, error: "UNSUPPORTED_MODE" };
  }
  if (!deps.writeEnabled) {
    return { ok: false, status: 409, error: "WRITE_DISABLED" };
  }

  const writeLookup = await deps.store.lookup();
  if (writeLookup.status === "database_unavailable") {
    return { ok: false, status: 503, error: "RECOVERY_STATE_UNAVAILABLE" };
  }
  if (writeLookup.status === "invalid") return { ok: false, status: 422, error: "RECOVERY_STATE_INVALID" };
  if (writeLookup.status !== "found") {
    return { ok: false, status: 409, error: "RECOVERY_NOT_INITIALIZED" };
  }
  let loaded = writeLookup.state;

  if (!validateRecoveryPartitionDate(partitionDate, loaded)) {
    return { ok: false, status: 400, error: "VALIDATION_ERROR" };
  }
  if (partitionDate > latestFinalizedDailyIndexDate(deps.nowMs())) {
    return { ok: false, status: 422, error: "PARTITION_NOT_FINALIZED" };
  }

  const leased = await deps.store.tryAcquireLease(deps.runId, 120);
  if (leased === null) return { ok: false, status: 500, error: "DATABASE_ERROR" };
  if (!leased) return { ok: false, status: 409, error: "RECOVERY_LEASE_BUSY" };

  try {
    const writeReload = await deps.store.lookup();
    if (writeReload.status !== "found") return { ok: false, status: 503, error: "RECOVERY_STATE_UNAVAILABLE" };
    loaded = writeReload.state;
    let state = loaded;
    let outcomes = loaded.partition_outcomes;
    if (state.status === "pending") {
      state = { ...state, status: "running" };
    }
    return await executePartitionFetch(deps, state, partitionDate, "write", outcomes);
  } finally {
    await deps.store.releaseLease(deps.runId);
  }
}

async function completeCalendarNonPublication(
  deps: GapRecoveryRunnerDeps,
  state: GapRecoveryState,
  partitionDate: string,
  mode: "dry_run" | "write",
  outcomes: Record<string, PartitionOutcomeRecord> | null,
  url: string,
  calendar: NonNullable<ReturnType<typeof classifySecNonPublicationDay>>,
  observedHttpStatus: number | null,
): Promise<GapRecoveryRunResult> {
  const evidence = {
    non_publication_reason: calendar.reason,
    non_publication_label: calendar.label,
    non_publication_evidence: calendar.evidence,
    calendar_authority: "https://www.sec.gov/about/opm-status",
    observed_http_status: observedHttpStatus,
    provider_failure: false,
  };
  if (mode === "dry_run") {
    return {
      ok: true,
      body: {
        mode: "dry_run",
        partition_date: partitionDate,
        partition_status: "non_publication_calendar_preview",
        daily_index_url: url,
        persisted: false,
        ...evidence,
      },
    };
  }
  const nextOutcomes = {
    ...(outcomes ?? {}),
    [partitionDate]: {
      status: "no_index" as const,
      entries_parsed: 0,
      rows_inserted: 0,
      anchors_seen: [],
      ...evidence,
    },
  };
  const next = recordPartitionComplete(state, partitionDate, 0, []);
  const ok = await persistState(deps, next, nextOutcomes);
  if (!ok) return { ok: false, status: 500, error: "RECOVERY_PERSIST_FAILED" };
  return {
    ok: true,
    body: { mode, partition_date: partitionDate, partition_status: "no_index", ...evidence },
  };
}

async function executePartitionFetch(
  deps: GapRecoveryRunnerDeps,
  state: GapRecoveryState,
  partitionDate: string,
  mode: "dry_run" | "write",
  outcomes: Record<string, PartitionOutcomeRecord> | null,
): Promise<GapRecoveryRunResult> {
  setGapRecoveryLookupContext({ partition_date: partitionDate });
  try {
    return await executePartitionFetchInner(deps, state, partitionDate, mode, outcomes);
  } finally {
    clearGapRecoveryLookupContext();
  }
}

async function executePartitionFetchInner(
  deps: GapRecoveryRunnerDeps,
  state: GapRecoveryState,
  partitionDate: string,
  mode: "dry_run" | "write",
  outcomes: Record<string, PartitionOutcomeRecord> | null,
): Promise<GapRecoveryRunResult> {
  if (state.partitions_completed.includes(partitionDate)) {
    const existing = outcomes?.[partitionDate];
    return {
      ok: true,
      body: {
        mode,
        partition_date: partitionDate,
        partition_status: existing?.status ?? "completed",
        replay: "idempotent",
        persisted: false,
        rows_inserted: 0,
      },
    };
  }
  if (mode === "write") {
    const next = nextMissingPartitionDate(state);
    if (next !== partitionDate) {
      return { ok: false, status: 409, error: "PARTITION_OUT_OF_ORDER" };
    }
  }

  const url = edgarDailyIndexUrl(partitionDate);
  const calendarClosure = classifySecNonPublicationDay(partitionDate);
  if (calendarClosure) {
    return await completeCalendarNonPublication(deps, state, partitionDate, mode, outcomes, url, calendarClosure, null);
  }

  const fetchResult = await deps.secFetch(url);

  if (!fetchResult.ok) {
    if (fetchResult.status === 403) {
      return { ok: false, status: 403, error: "PROVIDER_FORBIDDEN" };
    }
    if (fetchResult.status === 429) {
      return { ok: false, status: 429, error: "PROVIDER_RATE_LIMITED" };
    }
    const kind = classifyDailyIndexHttpStatus(fetchResult.status ?? 500);
    if (kind === "no_index") {
      return { ok: false, status: 422, error: "INDEX_NOT_PUBLISHED" };
    }
    if (mode === "write") {
      await persistState(deps, { ...state, status: "failed", last_error: fetchResult.reason }, outcomes ?? {});
    }
    return { ok: false, status: 502, error: fetchResult.reason };
  }

  const parsed = parseEdgarDailyMasterIndex(fetchResult.text);
  const integrity = validateDailyIndexMaterial(parsed);
  if (integrity) {
    if (mode === "write") {
      await persistState(deps, { ...state, status: "failed", last_error: integrity }, outcomes ?? {});
    }
    return { ok: false, status: 422, error: "EMPTY_INDEX" };
  }

  const cikResult = await deps.secFetch(SEC_COMPANY_TICKERS_EXCHANGE_URL);
  if (!cikResult.ok || cikResult.json === null) {
    return { ok: false, status: 502, error: "CIK_MAP_UNAVAILABLE" };
  }
  const cikMap = parseCompanyTickersExchangeJson(cikResult.json);
  const summary: SecSyncSummary = emptySecSummary();
  const catalystRows = toCatalystRowsFromSec(parsed.entries, cikMap, summary);
  if (summary.relevant_forms_found > 0 && catalystRows.length === 0) {
    return { ok: false, status: 422, error: "NORMALIZATION_EMPTY" };
  }
  const dedupeKeys = catalystRows.map((r) => r.dedupe_key);
  const existing = await deps.store.findExistingDedupeKeys(dedupeKeys);
  if (!existing) return { ok: false, status: 500, error: "DATABASE_ERROR" };
  const parts = partitionSecIngestRows(catalystRows, existing);
  const anchorsSeen = accessionsInEntries(parsed.entries);
  const historical = state.historical_anchor_accessions.length > 0
    ? state.historical_anchor_accessions
    : state.required_anchor_accessions;
  const requiredSet = new Set(historical);
  const anchorsHitInPartition = anchorsSeen.filter((a) => requiredSet.has(a));

  if (mode === "dry_run") {
    return {
      ok: true,
      body: {
        mode: "dry_run",
        partition_date: partitionDate,
        partition_status: "dry_run_validated",
        daily_index_url: url,
        persisted: false,
        summary: sanitizeSummary(summary),
        rows_would_insert: parts.incoming.length,
        rows_skipped_existing: parts.existing.length,
        anchors_seen_in_partition: anchorsHitInPartition,
        lines_scanned: parsed.lines_scanned,
      },
    };
  }

  const inserted = await insertAccountedFilings(
    deps,
    parts.incoming as unknown as Record<string, unknown>[],
    state.canonical_checkpoint_revision,
  );
  if (inserted === null || inserted !== parts.incoming.length) {
    return { ok: false, status: 500, error: "DATABASE_ERROR" };
  }

  state = recordPartitionComplete(state, partitionDate, inserted, anchorsHitInPartition);
  const historicalPresent = await deps.store.accessionKeysPresent(historical);
  if (historicalPresent === null) {
    return { ok: false, status: 500, error: "DATABASE_ERROR" };
  }
  const recoveredSet = new Set(state.anchors_recovered);
  state = {
    ...state,
    anchors_missing: historical.filter((a) => !historicalPresent.has(a) && !recoveredSet.has(a)),
  };
  const nextOutcomes = {
    ...(outcomes ?? {}),
    [partitionDate]: {
      status: "completed" as const,
      entries_parsed: parsed.entries.length,
      rows_inserted: inserted,
      rows_already_present: parts.existing.length,
      eligible_expected: parts.incoming.length + parts.existing.length,
      anchors_seen: anchorsHitInPartition,
      validated_at: deps.nowIso(),
    },
  };
  const ok = await persistState(deps, state, nextOutcomes);
  if (!ok) return { ok: false, status: 500, error: "RECOVERY_PERSIST_FAILED" };

  return {
    ok: true,
    body: {
      mode: "write",
      partition_date: partitionDate,
      partition_status: "completed",
      rows_inserted: inserted,
      state_status: state.status,
      anchors_missing: state.anchors_missing,
      partitions_remaining: listRecoveryPartitionDates(state.coverage_start, state.coverage_end)
        .filter((d) => !state.partitions_completed.includes(d)).length,
    },
  };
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