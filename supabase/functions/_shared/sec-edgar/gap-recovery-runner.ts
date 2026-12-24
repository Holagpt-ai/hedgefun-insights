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
  assessSecIssuerFiling,
  collectSecIssuerEvidence,
  createSecRequester,
  emptySecSummary,
  parseCompanyTickersExchangeUniverse,
  partitionSecIngestRows,
  secFilingCoverage,
  SEC_COMPANY_TICKERS_EXCHANGE_URL,
  SEC_INCLUDED_FORMS,
  toCatalystRowsFromSec,
  type CompanyTickersExchangeUniverse,
  type SecFetchResult,
  type SecSyncSummary,
} from "./ingest.ts";
import { secIssuerIdentityKey } from "./sec-filing-attribution.ts";
import { normalizeAnchorAccessions, walkLatestFilingsPages, type CheckpointAnchorLoad } from "./checkpoint.ts";
import { classifySecNonPublicationDay } from "./sec-non-publication-calendar.ts";

export type GapRecoveryRunResult =
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; status: number; error: string; details?: Record<string, unknown> };

export type GapRecoveryRunnerDeps = {
  store: GapRecoveryStore;
  secUserAgent: string;
  secFetch: (url: string) => Promise<SecFetchResult>;
  nowIso: () => string;
  nowMs: () => number;
  runId: string;
  writeEnabled: boolean;
  requestSummary?: SecSyncSummary;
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

function stampRecoveryPartition(rows: Record<string, unknown>[], partitionDate: string | null): Record<string, unknown>[] | null {
  const stamped = rows.map((row) => {
    const dated = partitionDate ?? (typeof row.event_date === "string" ? row.event_date : "");
    return { ...row, recovery_partition_date: dated };
  });
  if (stamped.some((row) => typeof row.recovery_partition_date !== "string" || row.recovery_partition_date.length === 0)) {
    return null;
  }
  return stamped;
}

async function insertAccountedFilings(
  deps: GapRecoveryRunnerDeps,
  rows: Record<string, unknown>[],
  expectedRevision: number | null,
  partitionDate: string | null,
): Promise<number | null> {
  if (rows.length === 0) return 0;
  const stamped = stampRecoveryPartition(rows, partitionDate);
  if (!stamped) return null;
  if (deps.store.insertRecoveryFilings) {
    if (expectedRevision === null) return null;
    return await deps.store.insertRecoveryFilings({
      leaseHolder: deps.runId,
      expectedRevision,
      rows: stamped,
    });
  }
  return await deps.store.insertNewRows(stamped);
}

async function persistIssuerEvidence(
  deps: GapRecoveryRunnerDeps,
  rows: readonly { issuer_identity: string }[],
  expectedRevision: number | null,
  source: "gap_recovery" | "fresh_feed_bridge",
): Promise<boolean> {
  if (rows.length === 0) return true;
  if (!deps.store.insertIssuerEvidence || !deps.store.issuerEvidencePresent || expectedRevision === null) return false;
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200);
    const wrote = await deps.store.insertIssuerEvidence({
      leaseHolder: deps.runId,
      expectedRevision,
      source,
      rows: chunk.map((row) => ({ ...row })),
    });
    if (wrote === null) return false;
  }
  const identities = [...new Set(rows.map((row) => row.issuer_identity))];
  const present = await deps.store.issuerEvidencePresent(identities);
  return present !== null && identities.every((identity) => present.has(identity));
}

const UNRESOLVED_DIAGNOSTIC_LIMIT = 25;

function unresolvedIssuerDiagnostics(
  entries: readonly { cik: string; accession_number: string; form_type: string; company_name: string | null; filing_date: string | null; accepted_at: string | null; filing_url: string | null; primary_document: string | null; sec_items: string[] | null }[],
  universe: CompanyTickersExchangeUniverse,
): Record<string, unknown> {
  const unresolved = entries.flatMap((entry) => {
    const assessment = assessSecIssuerFiling(entry, universe);
    return secFilingCoverage(assessment) === "unresolved"
      ? [{ cik: entry.cik, accession_number: entry.accession_number, reason: assessment.reason }]
      : [];
  });
  return {
    unresolved_count: unresolved.length,
    unresolved_issuers: unresolved.slice(0, UNRESOLVED_DIAGNOSTIC_LIMIT),
  };
}

async function persistBridgeFilings(
  deps: GapRecoveryRunnerDeps,
  feed: readonly { accession_number: string; form_type: string; cik: string; company_name: string | null; filing_date: string | null; accepted_at: string | null; filing_url: string | null; primary_document: string | null; sec_items: string[] | null }[],
  missing: ReadonlySet<string>,
  expectedRevision: number,
  universe: CompanyTickersExchangeUniverse,
): Promise<{ ok: true; persisted: string[] } | { ok: false; error: string; details?: Record<string, unknown> }> {
  const needed = feed.filter((entry) => missing.has(entry.accession_number));
  if (needed.length === 0) return { ok: false, error: "BRIDGE_ELIGIBLE_UNPERSISTED" };
  const summary = deps.requestSummary ?? emptySecSummary();
  const rows = toCatalystRowsFromSec(needed, universe.map, summary);
  const unresolved = unresolvedIssuerDiagnostics(needed, universe);
  if (Number(unresolved.unresolved_count) > 0) {
    return { ok: false, error: "BRIDGE_UNRESOLVED_ISSUER", details: unresolved };
  }
  const required = needed.filter((entry) => secFilingCoverage(assessSecIssuerFiling(entry, universe)) === "security");
  const existing = await deps.store.findExistingDedupeKeys(rows.map((row) => row.dedupe_key));
  if (!existing) return { ok: false, error: "DATABASE_ERROR" };
  const parts = partitionSecIngestRows(rows, existing);
  const inserted = await insertAccountedFilings(
    deps,
    parts.incoming as unknown as Record<string, unknown>[],
    expectedRevision,
    null,
  );
  if (inserted === null || inserted !== parts.incoming.length) {
    return { ok: false, error: "BRIDGE_PARTIAL_WRITE" };
  }
  const presentAccessions = await deps.store.accessionKeysPresent(needed.map((entry) => entry.accession_number));
  const presentKeys = await deps.store.findExistingDedupeKeys(rows.map((row) => row.dedupe_key));
  if (presentAccessions === null || presentKeys === null) return { ok: false, error: "DATABASE_ERROR" };
  const confirmed = confirmEligiblePersistence({
    requiredAccessions: required.map((entry) => entry.accession_number),
    expectedDedupeKeys: rows.map((row) => row.dedupe_key),
    presentAccessions,
    presentDedupeKeys: new Set(presentKeys.keys()),
    unmappedAccessions: [],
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

    const leased = await deps.store.tryAcquireLease(deps.runId, 300);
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
      const universeResult = await deps.secFetch(SEC_COMPANY_TICKERS_EXCHANGE_URL);
      if (!universeResult.ok) {
        const refusal = providerHttpRefusal(deps, universeResult);
        if (refusal) return refusal;
        return { ok: false, status: 502, error: "CIK_MAP_UNAVAILABLE" };
      }
      if (universeResult.json === null) {
        return { ok: false, status: 502, error: "CIK_MAP_UNAVAILABLE" };
      }
      const bridgeUniverse = parseCompanyTickersExchangeUniverse(universeResult.json);
      if (!bridgeUniverse.ok) {
        return {
          ok: false,
          status: 422,
          error: "ISSUER_UNIVERSE_INVALID",
          details: { reason: bridgeUniverse.reason, diagnostics: observedProviderDiagnostics(deps) },
        };
      }
      const classifyEntry = (entry: { form_type: string; cik: string; accession_number: string; company_name: string | null; filing_date: string | null; accepted_at: string | null; filing_url: string | null; primary_document: string | null; sec_items: string[] | null }) => {
        const coverage = secFilingCoverage(assessSecIssuerFiling(entry, bridgeUniverse));
        if (coverage === "security") return "eligible" as const;
        if (coverage === "issuer_only") return "issuer_only" as const;
        if (coverage === "unresolved") return "unresolved" as const;
        if (coverage === "out_of_scope") return "out_of_scope" as const;
        return "excluded" as const;
      };
      let persistedAccessions = gapAccessions;
      let persistedIssuer = new Set<string>();
      let bridgeResult = await walkFreshFeedBridge({
        fetchSec: deps.secFetch,
        recoveredAccessions: gapAccessions,
        persistedAccessions,
        persistedIssuerAccessions: persistedIssuer,
        expectedRevision: revisionForBridge,
        coverageEnd: loaded.coverage_end,
        classifyEntry,
      });
      if (bridgeResult.ok || bridgeResult.error === "BRIDGE_ELIGIBLE_UNPERSISTED" ||
        bridgeResult.error === "BRIDGE_ISSUER_EVIDENCE_UNPERSISTED") {
        const proposedAnchors = normalizeAnchorAccessions(bridgeResult.page0Accessions);
        if (!proposedAnchors) return { ok: false, status: 409, error: "FRESH_ANCHORS_INVALID" };

        // Re-fetch the feed independently against the proposed checkpoint before bridge writes.
        const validation = await walkLatestFilingsPages(deps.secFetch, proposedAnchors);
        if (!validation.ok) {
          const status = validation.httpStatus === 403 || validation.httpStatus === 429
            ? validation.httpStatus
            : 409;
          return { ok: false, status, error: validation.reason };
        }
        if (!validation.boundaryReached) {
          return { ok: false, status: 409, error: "INDEPENDENT_VALIDATION_BOUNDARY_MISSING" };
        }
        if (validation.entries.some((entry) => classifyEntry(entry) === "unresolved")) {
          return { ok: false, status: 422, error: "INDEPENDENT_VALIDATION_ISSUER_UNRESOLVED" };
        }
        const validationRows = toCatalystRowsFromSec(validation.entries, bridgeUniverse.map, emptySecSummary());
        const existing = await deps.store.findExistingDedupeKeys(validationRows.map((row) => row.dedupe_key));
        if (existing === null) return { ok: false, status: 500, error: "DATABASE_ERROR" };
      }
      for (let attempt = 0; attempt < 2 && !bridgeResult.ok; attempt += 1) {
        if (bridgeResult.error === "BRIDGE_ELIGIBLE_UNPERSISTED") {
          const persisted = await persistBridgeFilings(
            deps,
            bridgeResult.feed,
            new Set(bridgeResult.missingEligible),
            revisionForBridge,
            bridgeUniverse,
          );
          if (!persisted.ok) return { ok: false, status: 409, error: persisted.error, details: persisted.details };
          persistedAccessions = new Set([...persistedAccessions, ...persisted.persisted]);
        } else if (bridgeResult.error === "BRIDGE_ISSUER_EVIDENCE_UNPERSISTED") {
          const missing = new Set(bridgeResult.missingEligible);
          const drafts = collectSecIssuerEvidence(
            bridgeResult.feed.filter((entry) =>
              missing.has(secIssuerIdentityKey(entry.accession_number, entry.cik))
            ),
            bridgeUniverse,
          );
          if (drafts.length !== missing.size || drafts.some((row) => row.partition_date == null)) {
            return { ok: false, status: 409, error: "BRIDGE_ISSUER_EVIDENCE_UNPERSISTED" };
          }
          const saved = await persistIssuerEvidence(deps, drafts, revisionForBridge, "fresh_feed_bridge");
          if (!saved) return { ok: false, status: 500, error: "DATABASE_ERROR" };
          persistedIssuer = new Set([...persistedIssuer, ...drafts.map((row) => row.issuer_identity)]);
        } else {
          break;
        }
        const retried = evaluateFreshFeedBridge({
          entries: bridgeResult.feed.map((entry) => ({
            accession: entry.accession_number,
            form_type: entry.form_type,
            cik: entry.cik,
            eligibility: classifyEntry(entry),
          })),
          recoveredAccessions: gapAccessions,
          persistedAccessions,
          persistedIssuerAccessions: persistedIssuer,
          pagesFetched: bridgeResult.pagesFetched,
          exhaustedPageBudget: false,
          expectedRevision: revisionForBridge,
          coverageEnd: loaded.coverage_end,
        });
        if (!retried.ok) {
          bridgeResult = {
            ...retried,
            feed: bridgeResult.feed,
            pagesFetched: bridgeResult.pagesFetched,
            page0Accessions: bridgeResult.page0Accessions,
          };
          continue;
        }
        bridgeResult = {
          ...retried,
          feed: bridgeResult.feed,
          pagesFetched: bridgeResult.pagesFetched,
          page0Accessions: bridgeResult.page0Accessions,
        };
      }
      if (!bridgeResult.ok) {
        return {
          ok: false,
          status: 409,
          error: bridgeResult.error,
          details: bridgeResult.error === "BRIDGE_UNRESOLVED_ISSUER"
            ? unresolvedIssuerDiagnostics(bridgeResult.feed, bridgeUniverse)
            : { pages_fetched: bridgeResult.pagesFetched, entries_scanned: bridgeResult.feed.length },
        };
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
        independentBoundaryReached: true,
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
          independent_validation_passed: true,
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
  startedMs: number,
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
        diagnostics: partitionDiagnostics(deps, {
          summary: deps.requestSummary ?? emptySecSummary(),
          entriesParsed: 0,
          malformedEntries: 0,
          excludedForms: 0,
          mappedFilings: 0,
          outOfScope: 0,
          unresolved: 0,
          previouslyExisting: 0,
          newlyInserted: null,
          confirmedPersisted: null,
          publicationTimestampsMissing: 0,
          startedMs,
          outcome: "no_index",
        }),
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
    body: {
      mode,
      partition_date: partitionDate,
      partition_status: "no_index",
      ...evidence,
      diagnostics: partitionDiagnostics(deps, {
        summary: deps.requestSummary ?? emptySecSummary(),
        entriesParsed: 0,
        malformedEntries: 0,
        excludedForms: 0,
        mappedFilings: 0,
        outOfScope: 0,
        unresolved: 0,
        previouslyExisting: 0,
        newlyInserted: 0,
        confirmedPersisted: 0,
        publicationTimestampsMissing: 0,
        startedMs,
        outcome: "no_index",
      }),
    },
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
  const startedMs = deps.nowMs();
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
    return await completeCalendarNonPublication(deps, state, partitionDate, mode, outcomes, url, calendarClosure, null, startedMs);
  }

  const fetchResult = await deps.secFetch(url);

  if (!fetchResult.ok) {
    const refusal = providerHttpRefusal(deps, fetchResult);
    if (refusal) return refusal;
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
  if (!cikResult.ok) {
    const refusal = providerHttpRefusal(deps, cikResult);
    if (refusal) return refusal;
    return { ok: false, status: 502, error: "CIK_MAP_UNAVAILABLE" };
  }
  if (cikResult.json === null) {
    return { ok: false, status: 502, error: "CIK_MAP_UNAVAILABLE" };
  }
  const universe = parseCompanyTickersExchangeUniverse(cikResult.json);
  if (!universe.ok) {
    return {
      ok: false,
      status: 422,
      error: "ISSUER_UNIVERSE_INVALID",
      details: {
        reason: universe.reason,
        entries_parsed: parsed.entries.length,
        diagnostics: observedProviderDiagnostics(deps),
      },
    };
  }
  const summary = deps.requestSummary ?? emptySecSummary();
  const catalystRows = toCatalystRowsFromSec(parsed.entries, universe.map, summary);
  const dispositions = countIssuerDispositions(parsed.entries, universe);
  if (dispositions.unresolved > 0) {
    return {
      ok: false,
      status: 422,
      error: "ISSUER_UNRESOLVED",
      details: {
        ...unresolvedIssuerDiagnostics(parsed.entries, universe),
        diagnostics: partitionDiagnostics(deps, {
          summary,
          entriesParsed: parsed.entries.length,
          malformedEntries: parsed.malformed_lines,
          excludedForms: dispositions.excluded,
          mappedFilings: dispositions.mapped,
          issuerOnlyFilings: dispositions.issuerOnly,
          outOfScope: dispositions.outOfScope,
          unresolved: dispositions.unresolved,
          previouslyExisting: null,
          newlyInserted: null,
          confirmedPersisted: null,
          issuerEvidencePersisted: null,
          publicationTimestampsMissing: catalystRows.filter((row) => row.published_at == null).length,
          startedMs,
          outcome: "blocked",
          providerObserved: deps.requestSummary != null,
        }),
      },
    };
  }
  if (dispositions.mapped > 0 && catalystRows.length === 0) {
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
        diagnostics: partitionDiagnostics(deps, {
          summary,
          entriesParsed: parsed.entries.length,
          malformedEntries: parsed.malformed_lines,
          excludedForms: dispositions.excluded,
          mappedFilings: dispositions.mapped,
          issuerOnlyFilings: dispositions.issuerOnly,
          outOfScope: dispositions.outOfScope,
          unresolved: dispositions.unresolved,
          previouslyExisting: parts.existing.length,
          newlyInserted: null,
          confirmedPersisted: null,
          issuerEvidencePersisted: null,
          publicationTimestampsMissing: catalystRows.filter((row) => row.published_at == null).length,
          startedMs,
          outcome: "dry_run_validated",
          prospectiveInsertRows: parts.incoming.length,
          providerObserved: deps.requestSummary != null,
        }),
      },
    };
  }

  const inserted = await insertAccountedFilings(
    deps,
    parts.incoming as unknown as Record<string, unknown>[],
    state.canonical_checkpoint_revision,
    partitionDate,
  );
  if (inserted === null || inserted !== parts.incoming.length) {
    return { ok: false, status: 500, error: "DATABASE_ERROR" };
  }
  const confirmedKeys = await deps.store.findExistingDedupeKeys(dedupeKeys);
  if (!confirmedKeys) return { ok: false, status: 500, error: "DATABASE_ERROR" };
  const confirmedPersisted = dedupeKeys.filter((key) => confirmedKeys.has(key)).length;
  if (confirmedPersisted !== dedupeKeys.length) {
    return { ok: false, status: 500, error: "DATABASE_ERROR" };
  }
  const issuerRows = collectSecIssuerEvidence(parsed.entries, universe).map((row) => ({
    ...row,
    partition_date: partitionDate,
  }));
  const issuerSaved = await persistIssuerEvidence(
    deps,
    issuerRows,
    state.canonical_checkpoint_revision,
    "gap_recovery",
  );
  if (!issuerSaved) return { ok: false, status: 500, error: "DATABASE_ERROR" };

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
      issuer_evidence_expected: issuerRows.length,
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
      diagnostics: partitionDiagnostics(deps, {
        summary,
        entriesParsed: parsed.entries.length,
        malformedEntries: parsed.malformed_lines,
        excludedForms: dispositions.excluded,
        mappedFilings: dispositions.mapped,
        issuerOnlyFilings: dispositions.issuerOnly,
        outOfScope: dispositions.outOfScope,
        unresolved: dispositions.unresolved,
        previouslyExisting: parts.existing.length,
        newlyInserted: inserted,
        confirmedPersisted,
        issuerEvidencePersisted: issuerRows.length,
        publicationTimestampsMissing: catalystRows.filter((row) => row.published_at == null).length,
        startedMs,
        outcome: "completed",
        providerObserved: deps.requestSummary != null,
      }),
    },
  };
}

function countIssuerDispositions(entries: readonly { form_type: string; cik: string; company_name: string | null; accession_number: string; filing_date: string | null; accepted_at: string | null; filing_url: string | null; primary_document: string | null; sec_items: string[] | null }[], universe: CompanyTickersExchangeUniverse) {
  const counts = { excluded: 0, mapped: 0, issuerOnly: 0, outOfScope: 0, unresolved: 0 };
  for (const entry of entries) {
    const coverage = secFilingCoverage(assessSecIssuerFiling(entry, universe));
    if (coverage === "excluded_form") counts.excluded += 1;
    else if (coverage === "security") counts.mapped += 1;
    else if (coverage === "issuer_only") counts.issuerOnly += 1;
    else if (coverage === "out_of_scope") counts.outOfScope += 1;
    else counts.unresolved += 1;
  }
  return counts;
}

function providerHttpRefusal(
  deps: GapRecoveryRunnerDeps,
  fetchResult: SecFetchResult,
): GapRecoveryRunResult | null {
  if (fetchResult.ok || (fetchResult.status !== 403 && fetchResult.status !== 429)) return null;
  return {
    ok: false,
    status: fetchResult.status,
    error: fetchResult.status === 403 ? "PROVIDER_FORBIDDEN" : "PROVIDER_RATE_LIMITED",
    details: providerRefusalDetails(deps, fetchResult),
  };
}

function providerRefusalDetails(
  deps: GapRecoveryRunnerDeps,
  fetchResult: Extract<SecFetchResult, { ok: false }>,
): Record<string, unknown> {
  return {
    ...observedProviderDiagnostics(deps),
    retry_after_seconds: fetchResult.retryAfterSeconds,
    provider_refusal: fetchResult.refusal ?? null,
  };
}

function observedProviderDiagnostics(deps: GapRecoveryRunnerDeps): Record<string, unknown> {
  if (!deps.requestSummary) {
    return {
      provider_requests_attempted: null,
      provider_requests_completed: null,
      provider_http_statuses: null,
    };
  }
  return {
    provider_requests_attempted: deps.requestSummary.sec_requests,
    provider_requests_completed: deps.requestSummary.sec_requests_completed ?? 0,
    provider_http_statuses: deps.requestSummary.sec_http_statuses ?? [],
  };
}

function partitionDiagnostics(
  deps: GapRecoveryRunnerDeps,
  input: {
    summary: SecSyncSummary;
    entriesParsed: number;
    malformedEntries: number;
    excludedForms: number;
    mappedFilings: number;
    issuerOnlyFilings?: number;
    outOfScope: number;
    unresolved: number;
    previouslyExisting: number | null;
    newlyInserted: number | null;
    confirmedPersisted: number | null;
    issuerEvidencePersisted?: number | null;
    publicationTimestampsMissing: number;
    startedMs: number;
    outcome: string;
    prospectiveInsertRows?: number;
    providerObserved?: boolean;
  },
) {
  const providerObserved = input.providerObserved !== false;
  return {
    provider_requests_attempted: providerObserved ? input.summary.sec_requests : null,
    provider_requests_completed: providerObserved ? (input.summary.sec_requests_completed ?? 0) : null,
    provider_http_statuses: providerObserved ? (input.summary.sec_http_statuses ?? []) : null,
    entries_parsed: input.entriesParsed,
    malformed_entries: input.malformedEntries,
    relevant_forms: input.summary.relevant_forms_found,
    excluded_forms: input.excludedForms,
    issuer_mapped_entries: input.mappedFilings,
    issuer_only_filings: input.issuerOnlyFilings ?? 0,
    issuer_out_of_scope_entries: input.outOfScope,
    issuer_unresolved_entries: input.unresolved,
    issuer_evidence_persisted: input.issuerEvidencePersisted ?? null,
    attribution_unresolved_entries: input.summary.rows_attribution_unattributed,
    deduplicated_entries: input.summary.entries_deduplicated ?? 0,
    normalized_rows: input.summary.rows_validated,
    previously_existing_rows: input.previouslyExisting,
    newly_inserted_rows: input.newlyInserted,
    prospective_insert_rows: input.prospectiveInsertRows ?? null,
    confirmed_persisted_rows: input.confirmedPersisted,
    execution_duration_ms: Math.max(0, deps.nowMs() - input.startedMs),
    partition_completion: input.outcome,
    publication_timestamps_missing: input.publicationTimestampsMissing,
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