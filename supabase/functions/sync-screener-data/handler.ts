// Injectable Screener sync runner — used by the Edge entrypoint and Deno tests.

import {
  authorizeScreenerSync,
  type EnvReader,
} from "../_shared/screeners/auth.ts";
import {
  fetchJsonBounded,
  type FetchLike,
  parseTickersPayload,
  ProviderUnavailableError,
} from "../_shared/screeners/provider.ts";
import {
  buildNewerGenerationLiveAbortDetail,
  buildPriorGenerationRetentionAbortDetail,
  buildSessionKindDriftAbortDetail,
} from "../_shared/screeners/generation-abort-diagnostics.ts";
import { assessScreenerPublishSessionKind } from "../_shared/screeners/screener-publish-session-guard.ts";
import {
  classifyFinalizeError,
  logFinalizeFailure,
  logFinalizeStageEnter,
  logFinalizeStageExit,
  logFinalizeStageTimings,
  shouldPersistFinalizeStageMarker,
  type FinalizeStage,
} from "../_shared/screeners/sync-finalize-diagnostics.ts";
import { finalizeStageEnterExitWithMarkerAfterWork } from "../_shared/screeners/sync-finalize-boundary-completion.ts";
import { releaseFinalizeLeaseCas } from "../_shared/screeners/sync-finalize-lease-release.ts";
import {
  prepareStagedFinalizeRetry,
  releaseExpiredFinalizeLeasesBeforeAbort,
} from "../_shared/screeners/sync-finalize-recovery.ts";
import { reconcileStrandedPublishedGeneration } from "../_shared/screeners/sync-staging-post-publish-reconcile.ts";
import { shouldPreservePriorScreenerGeneration } from "../_shared/screeners/generation-preserve.ts";
import {
  isDegradedGappersPublishEnabled,
  omitGappersRowsForDegradedPublication,
  publishedTabCountsFromRows,
} from "../_shared/screeners/screener-degraded-gappers-publish.ts";
import {
  isExtendedSyncSession,
  resolveScannerObservationSessionFields,
  resolveSyncSessionKind,
} from "../_shared/screeners/session-sync-context.ts";
import {
  loadEquityCalendarExceptions,
  read23x5Activation,
  resolveEquitySession,
} from "../_shared/markets/equity-session-control.ts";
import {
  allHaveProviderAsOf,
  finalizeMainUniverseSelections,
  normalizeSymbol,
  type PolygonTicker,
  SCREENER_ROW_LIMIT,
  selectForTab,
  selectGainersLosersFromUniverse,
  selectMainUniverseTabs,
} from "../_shared/screeners/selection.ts";
import {
  accumulateRadarDiagnostic,
  createEmptyRadarRejectionSummary,
  formatRadarRejectionLog,
} from "../_shared/screeners/diagnostics.ts";
import {
  createSessionVolumeCache,
  volumeContextFromOpts,
} from "../_shared/screeners/session-volume.ts";
import {
  attachRvol20dToRows,
  easternTradingDateFromMs,
  type GenerationMeta,
  mapNewHighsLows,
  mapTabRows,
  type ScreenerResultRow,
} from "../_shared/screeners/rows.ts";
import {
  loadVolumeBaselines,
  loadVolumeBaselinesForSymbols,
} from "../_shared/screeners/load-volume-baselines.ts";
import { loadRadarPreviousCloseOverlay } from "../_shared/screeners/load-radar-previous-close-overlay.ts";
import {
  loadRadarIntradayMetricOverlay,
  type RadarIntradayOverlayDbClient,
} from "../_shared/screeners/load-radar-intraday-metric-overlay.ts";
import { attachPersistedRvol5mToRows } from "../_shared/screeners/attach-rvol-5m-to-published-rows.ts";
import {
  loadSymbolFreeFloatBySymbols,
  type FloatStoreDb,
} from "../_shared/market-data/symbol-free-float-store.ts";
import { overlayVerifiedFloatOnScreenerRows } from "../_shared/screeners/overlay-verified-float.ts";
import { overlayVerifiedPreviousCloseOnUniverse } from "../_shared/screeners/normalized-market-snapshot.ts";
import type { VolumeBaselineQuote } from "../_shared/screeners/volume-baseline.ts";
import {
  buildTabEvaluationEvidence,
  type TabEvaluationEvidenceMap,
} from "../_shared/screeners/evaluation-evidence.ts";
import {
  POLICY_EXCLUSION_EVIDENCE_UNAVAILABLE,
  parseStatePolicyExclusionFields,
  validatePolicyExclusionEvidence,
  type PolicyExclusionEvidence,
} from "../_shared/screeners/baseline-coverage.ts";
import {
  finalizeNhlSelections,
  isValidBaselineQuote,
  type NhlBaselineQuote,
  type NhlBaselineStatus,
  selectNewHighsLows,
} from "../_shared/screeners/new-highs-lows.ts";
import { captureDayTradeQualificationFromSync } from "../_shared/day-trade/capture-from-sync.ts";
import type { QualificationDb } from "../_shared/day-trade/persist-qualification-lifecycle.ts";
import { buildTabEvaluationEvidenceFromChunkAccums } from "../_shared/screeners/evaluation-evidence-chunk.ts";
import { buildStagedJobFromUniverse } from "../_shared/screeners/sync-orchestrator.ts";
import {
  MemorySyncStagingStore,
  type SyncStagingStore,
} from "../_shared/screeners/sync-staging-memory.ts";
import {
  createSupabaseSyncStagingStore,
} from "../_shared/screeners/sync-staging-supabase.ts";
import {
  assertFrozenBaselineStillValid,
  createFrozenNhlBaselineSnapshot,
  quotesFromSnapshot,
} from "../_shared/screeners/nhl-baseline-snapshot.ts";
import type { StagedGenerationJob } from "../_shared/screeners/sync-staging-types.ts";
import {
  createContinueInvoker,
  handleStagedSyncStart,
  parseStagedSyncBody,
  StagedSyncBodyParseError,
  type StagedChunkContext,
} from "./sync-staged-handler.ts";

const BASE = "https://api.polygon.io";
export const REPLACE_GENERATION_RPC = "replace_screener_results_generation_v1";

function publishSymbolsFromRows(rows: ScreenerResultRow[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const row of rows) {
    const sym = row.symbol.trim().toUpperCase();
    if (!sym || seen.has(sym)) continue;
    seen.add(sym);
    out.push(sym);
  }
  return out;
}

/** Optional Radar read — must never block atomic scanner publication. */
async function attachOptionalPublishRvol5m(
  sb: DbClient,
  rows: ScreenerResultRow[],
): Promise<ScreenerResultRow[]> {
  try {
    const donors = await loadRadarIntradayMetricOverlay(
      sb as unknown as RadarIntradayOverlayDbClient,
      {
      symbols: publishSymbolsFromRows(rows),
      startedAtMs: Date.now(),
    });
    return attachPersistedRvol5mToRows(rows, donors);
  } catch {
    return attachPersistedRvol5mToRows(rows, []);
  }
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export type DbSelectResult = {
  data: Array<Record<string, unknown>> | null;
  error: { message: string } | null;
};

export type DbQuery = {
  eq: (col: string, value: string) => DbQuery;
  in: (col: string, values: string[]) => DbQuery;
  limit: (n: number) => DbQuery;
  range: (from: number, to: number) => DbQuery;
  then: <R1 = DbSelectResult, R2 = never>(
    onfulfilled?: ((value: DbSelectResult) => R1 | PromiseLike<R1>) | null,
    onrejected?: ((reason: unknown) => R2 | PromiseLike<R2>) | null,
  ) => Promise<R1 | R2>;
};

export type DbUpdateResult = {
  data: Array<Record<string, unknown>> | null;
  error: { message: string } | null;
};

export type DbUpdateQuery = {
  eq: (col: string, value: string) => DbUpdateQuery;
  select: (cols: string) => DbUpdateQuery;
  then: <R1 = DbUpdateResult, R2 = never>(
    onfulfilled?: ((value: DbUpdateResult) => R1 | PromiseLike<R1>) | null,
    onrejected?: ((reason: unknown) => R2 | PromiseLike<R2>) | null,
  ) => Promise<R1 | R2>;
};

export type DbClient = {
  from: (table: string) => {
    select: (cols: string) => DbQuery;
    update: (values: Record<string, unknown>) => DbUpdateQuery;
  };
  rpc: (
    fn: string,
    args: {
      p_rows: ScreenerResultRow[];
      p_sync_run_id: string;
      p_synced_at: string;
      p_nhl_baseline_status: NhlBaselineStatus;
      p_tab_evaluation_evidence?: TabEvaluationEvidenceMap;
    },
  ) => Promise<{ data: number | null; error: { message: string } | null }>;
};

export type SyncDeps = {
  env: EnvReader;
  fetch: FetchLike;
  createClient: (url: string, key: string) => DbClient;
  nowIso: () => string;
  /** Injectable for deterministic tests; defaults to Date.now(). */
  nowMs?: () => number;
  /** Injectable for deterministic tests; defaults to crypto.randomUUID(). */
  newSyncRunId?: () => string;
  /** Batch 190: inject in-memory staging for Deno tests. */
  stagingStore?: SyncStagingStore;
};

function isStagedSyncEnabled(env: EnvReader): boolean {
  const v = (env("SCREENER_SYNC_STAGED") ?? "0").trim().toLowerCase();
  return v === "1" || v === "chain" || v === "memory";
}

function resolveStagingStore(
  mode: string,
  sb: DbClient,
  deps: SyncDeps,
): SyncStagingStore | null {
  if (deps.stagingStore) return deps.stagingStore;
  if (mode === "memory") return new MemorySyncStagingStore();
  if (mode === "1" || mode === "chain") {
    return createSupabaseSyncStagingStore(
      sb as unknown as import("../_shared/screeners/sync-staging-supabase.ts").StagingTableClient,
    );
  }
  return null;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/** Load company names from stocks for the bounded selected-symbol set only. */
async function loadNameMapFromStocks(
  sb: DbClient,
  symbols: string[],
): Promise<Record<string, string>> {
  const nameMap: Record<string, string> = {};
  if (symbols.length === 0) return nameMap;

  const { data: stockRows } = await sb
    .from("stocks")
    .select("symbol, name")
    .in("symbol", symbols);
  for (const s of stockRows ?? []) {
    const symbol = typeof s.symbol === "string" ? s.symbol : "";
    const name = typeof s.name === "string" ? s.name : "";
    if (symbol && name) nameMap[symbol] = name;
  }
  return nameMap;
}

const BASELINE_PAGE = 1000;
const STATE_SELECT_WITH_POLICY =
  "current_generation_id,status,symbol_count,policy_min_sessions,policy_excluded_count";
const STATE_SELECT_BASE = "current_generation_id,status,symbol_count";
const FEED_EVIDENCE_SELECT = "tab_evaluation_evidence";

function unavailableBaseline(status: NhlBaselineStatus = "unavailable"): {
  status: NhlBaselineStatus;
  quotes: Map<string, NhlBaselineQuote>;
  policyExclusions: PolicyExclusionEvidence;
  baselineGenerationId: string;
  declaredSymbolCount: number;
} {
  return {
    status,
    quotes: new Map(),
    policyExclusions: POLICY_EXCLUSION_EVIDENCE_UNAVAILABLE,
    baselineGenerationId: "",
    declaredSymbolCount: 0,
  };
}

function chunkContextFromJob(job: StagedGenerationJob): StagedChunkContext {
  const snap = job.nhlBaselineSnapshot;
  if (snap) {
    return {
      nhlBaselines: quotesFromSnapshot(snap),
      policyExclusions: snap.policyExclusions,
    };
  }
  return {
    nhlBaselines: new Map(),
    policyExclusions: POLICY_EXCLUSION_EVIDENCE_UNAVAILABLE,
  };
}

async function loadNhlBaselineIdentity(sb: DbClient): Promise<{
  baselineGenerationId: string;
  status: NhlBaselineStatus;
} | null> {
  try {
    const stateRes = await sb
      .from("screener_52w_baseline_state")
      .select("current_generation_id,status")
      .eq("state_key", "current")
      .limit(1);
    if (stateRes.error || !stateRes.data || stateRes.data.length === 0) return null;
    const row = stateRes.data[0];
    const status = row.status;
    if (
      status !== "available" &&
      status !== "initializing" &&
      status !== "unavailable" &&
      status !== "empty"
    ) {
      return null;
    }
    return {
      baselineGenerationId: typeof row.current_generation_id === "string"
        ? row.current_generation_id
        : "",
      status: status === "empty" ? "initializing" : status,
    };
  } catch {
    return null;
  }
}

async function validateJobBaselineDrift(
  job: StagedGenerationJob,
  sb: DbClient,
  store: SyncStagingStore,
): Promise<Response | null> {
  const snap = job.nhlBaselineSnapshot;
  if (!snap || !snap.baselineGenerationId) return null;
  const live = await loadNhlBaselineIdentity(sb);
  if (!live) {
    await store.failJob(job.id, "nhl_baseline_identity_unavailable", Date.now());
    return json({ error: "nhl_baseline_identity_unavailable", generation_id: job.id }, 503);
  }
  const check = assertFrozenBaselineStillValid(snap, live);
  if (check.ok) return null;
  await store.failJob(job.id, check.reason, Date.now());
  return json({ error: check.reason, generation_id: job.id }, 409);
}

async function loadPolicyExclusions(
  sb: DbClient,
  generationId: string,
  policyMinSessions: unknown,
  policyExcludedCount: unknown,
): Promise<PolicyExclusionEvidence> {
  const declared = parseStatePolicyExclusionFields({
    policy_min_sessions: policyMinSessions,
    policy_excluded_count: policyExcludedCount,
  });
  if (!declared) return POLICY_EXCLUSION_EVIDENCE_UNAVAILABLE;

  const rows: Array<Record<string, unknown>> = [];
  let from = 0;
  while (true) {
    const page = await sb
      .from("screener_52w_baseline_exclusions")
      .select(
        "generation_id,symbol,reason,sessions_observed,min_sessions",
      )
      .eq("generation_id", generationId)
      .range(from, from + BASELINE_PAGE - 1);
    if (page.error || !page.data) {
      return POLICY_EXCLUSION_EVIDENCE_UNAVAILABLE;
    }
    for (const item of page.data) {
      rows.push(item);
    }
    if (page.data.length < BASELINE_PAGE) break;
    from += BASELINE_PAGE;
  }

  return validatePolicyExclusionEvidence({
    generationId,
    policyMinSessions: declared.min_sessions,
    policyExcludedCount: declared.excluded_count,
    rows,
  });
}

async function loadCurrentFeedGenerationRow(
  sb: DbClient,
  columns: string,
): Promise<{ data: Record<string, unknown> | null; error: { message: string } | null }> {
  try {
    const res = await sb
      .from("screener_feed_state")
      .select(columns)
      .eq("state_key", "current")
      .limit(1);
    if (res.error || !res.data || res.data.length === 0) {
      return { data: null, error: res.error ?? { message: "missing_feed_state" } };
    }
    return { data: res.data[0], error: null };
  } catch {
    return { data: null, error: { message: "feed_state_query_failed" } };
  }
}

export type TabEvaluationEvidencePersistenceResult =
  | { mode: "atomic_rpc" }
  | { mode: "legacy_patch"; persisted: true }
  | { mode: "legacy_patch"; persisted: false; reason: string };

/** After 4-arg RPC only — never overwrites a newer generation. */
export async function persistTabEvaluationEvidenceAfterLegacyRpc(
  sb: DbClient,
  input: {
    syncRunId: string;
    expectedRowsInserted: number;
    tabEvaluationEvidence: TabEvaluationEvidenceMap;
  },
): Promise<TabEvaluationEvidencePersistenceResult> {
  const rowRes = await loadCurrentFeedGenerationRow(
    sb,
    "sync_run_id,rows_inserted",
  );
  const row = rowRes.data;
  if (!row) {
    return {
      mode: "legacy_patch",
      persisted: false,
      reason: "no_matching_generation",
    };
  }
  const feedSyncRunId = typeof row.sync_run_id === "string" ? row.sync_run_id : null;
  const feedRowsInserted = typeof row.rows_inserted === "number"
    ? row.rows_inserted
    : null;
  if (!feedSyncRunId || feedSyncRunId !== input.syncRunId) {
    return {
      mode: "legacy_patch",
      persisted: false,
      reason: "generation_sync_run_mismatch",
    };
  }
  if (
    feedRowsInserted === null ||
    !Number.isInteger(feedRowsInserted) ||
    feedRowsInserted !== input.expectedRowsInserted
  ) {
    return {
      mode: "legacy_patch",
      persisted: false,
      reason: "generation_row_count_mismatch",
    };
  }

  const patch = await sb
    .from("screener_feed_state")
    .update({ tab_evaluation_evidence: input.tabEvaluationEvidence })
    .eq("state_key", "current")
    .eq("sync_run_id", input.syncRunId)
    .eq("rows_inserted", String(input.expectedRowsInserted))
    .select("sync_run_id,rows_inserted");
  if (patch.error) {
    const patchMsg = String(patch.error.message ?? "").toLowerCase();
    if (patchMsg.includes("tab_evaluation_evidence")) {
      return {
        mode: "legacy_patch",
        persisted: false,
        reason: "evidence_column_unavailable",
      };
    }
    return {
      mode: "legacy_patch",
      persisted: false,
      reason: patch.error.message,
    };
  }
  const patched = patch.data ?? [];
  if (patched.length !== 1) {
    return {
      mode: "legacy_patch",
      persisted: false,
      reason: "patch_no_matching_row",
    };
  }
  const patchedRow = patched[0];
  const patchedRunId = typeof patchedRow.sync_run_id === "string"
    ? patchedRow.sync_run_id
    : null;
  const patchedRowsInserted = typeof patchedRow.rows_inserted === "number"
    ? patchedRow.rows_inserted
    : null;
  if (
    patchedRunId !== input.syncRunId ||
    patchedRowsInserted !== input.expectedRowsInserted
  ) {
    return {
      mode: "legacy_patch",
      persisted: false,
      reason: "patch_return_mismatch",
    };
  }
  return { mode: "legacy_patch", persisted: true };
}

async function loadCurrentFeedEvidenceContext(
  sb: DbClient,
): Promise<{
  evidence: TabEvaluationEvidenceMap | null;
  syncedAt: string | null;
}> {
  try {
    const rowRes = await loadCurrentFeedGenerationRow(
      sb,
      `${FEED_EVIDENCE_SELECT},synced_at`,
    );
    if (rowRes.error || !rowRes.data) {
      return { evidence: null, syncedAt: null };
    }
    const row = rowRes.data;
    const syncedAt = typeof row.synced_at === "string" ? row.synced_at : null;
    const raw = row.tab_evaluation_evidence;
    if (raw === null || raw === undefined) {
      return { evidence: null, syncedAt };
    }
    if (typeof raw !== "object" || Array.isArray(raw)) {
      return { evidence: null, syncedAt };
    }
    return { evidence: raw as TabEvaluationEvidenceMap, syncedAt };
  } catch {
    return { evidence: null, syncedAt: null };
  }
}

export async function loadNhlBaseline(sb: DbClient): Promise<{
  status: NhlBaselineStatus;
  quotes: Map<string, NhlBaselineQuote>;
  policyExclusions: PolicyExclusionEvidence;
  baselineGenerationId: string;
  declaredSymbolCount: number;
}> {
  try {
    let stateRes = await sb
      .from("screener_52w_baseline_state")
      .select(STATE_SELECT_WITH_POLICY)
      .eq("state_key", "current")
      .limit(1);
    if (stateRes.error) {
      stateRes = await sb
        .from("screener_52w_baseline_state")
        .select(STATE_SELECT_BASE)
        .eq("state_key", "current")
        .limit(1);
    }
    if (stateRes.error || !stateRes.data || stateRes.data.length === 0) {
      return unavailableBaseline("initializing");
    }
    const row = stateRes.data[0];
    const status = row.status;
    const generationId = row.current_generation_id;
    if (status === "unavailable") {
      return unavailableBaseline("unavailable");
    }
    if (status === "empty") {
      return unavailableBaseline("initializing");
    }
    if (
      status !== "available" || typeof generationId !== "string" ||
      !generationId
    ) {
      return unavailableBaseline("initializing");
    }

    const declaredSymbolCount = Number(row.symbol_count);
    if (
      !Number.isInteger(declaredSymbolCount) || declaredSymbolCount <= 0
    ) {
      return unavailableBaseline("initializing");
    }

    const quotes = new Map<string, NhlBaselineQuote>();
    let loadedRowCount = 0;
    let from = 0;
    while (true) {
      const page = await sb
        .from("screener_52w_baselines")
        .select("symbol,high_52w,low_52w,sessions_observed")
        .eq("generation_id", generationId)
        .range(from, from + BASELINE_PAGE - 1);
      if (page.error || !page.data) {
        return unavailableBaseline("unavailable");
      }
      loadedRowCount += page.data.length;
      for (const item of page.data) {
        const candidate: NhlBaselineQuote = {
          symbol: typeof item.symbol === "string" ? item.symbol : "",
          high_52w: Number(item.high_52w),
          low_52w: Number(item.low_52w),
          sessions_observed: Number(item.sessions_observed),
        };
        if (!isValidBaselineQuote(candidate)) continue;
        const sym = candidate.symbol;
        quotes.set(sym, candidate);
      }
      if (page.data.length < BASELINE_PAGE) break;
      from += BASELINE_PAGE;
    }
    // Fail closed if pagination did not return every declared row. Individual
    // symbols that fail isValidBaselineQuote (e.g. mixed split-adjustment
    // extrema) are omitted so NHL stays honest for the rest of the universe.
    if (loadedRowCount !== declaredSymbolCount) {
      return unavailableBaseline("initializing");
    }
    if (quotes.size === 0) {
      return unavailableBaseline("initializing");
    }

    // Exclusion evidence is independent of quote validity. Malformed or
    // missing evidence must not invalidate an otherwise valid baseline.
    const policyExclusions = await loadPolicyExclusions(
      sb,
      generationId,
      row.policy_min_sessions,
      row.policy_excluded_count,
    );
    return {
      status: "available",
      quotes,
      policyExclusions,
      baselineGenerationId: generationId,
      declaredSymbolCount,
    };
  } catch {
    return unavailableBaseline("unavailable");
  }
}

function selectedSymbolUnion(...groups: PolygonTicker[][]): string[] {
  const set = new Set<string>();
  for (const group of groups) {
    for (const t of group) {
      const s = normalizeSymbol(t?.ticker);
      if (s) set.add(s);
    }
  }
  return [...set].sort();
}

function providerAsOfBounds(
  rows: ScreenerResultRow[],
): { min: string | null; max: string | null } {
  if (rows.length === 0) return { min: null, max: null };
  let min = rows[0].provider_as_of;
  let max = rows[0].provider_as_of;
  for (const r of rows) {
    if (r.provider_as_of < min) min = r.provider_as_of;
    if (r.provider_as_of > max) max = r.provider_as_of;
  }
  return { min, max };
}

function createFinalizeStageTimer(initialStage: FinalizeStage) {
  let stage = initialStage;
  let clock = performance.now();
  const timingsMs: Partial<Record<FinalizeStage, number>> = {};
  return {
    advance(next: FinalizeStage) {
      timingsMs[stage] = (timingsMs[stage] ?? 0) + (performance.now() - clock);
      stage = next;
      clock = performance.now();
    },
    timingsMs,
  };
}

async function finalizeStagedScreenerGeneration(
  generationId: string,
  deps: SyncDeps,
  store: SyncStagingStore,
  sb: DbClient,
): Promise<Response> {
  const wallNowMs = (deps.nowMs ?? (() => Date.now()))();
  let stage: FinalizeStage = "load_job";
  const finalizeTimer = createFinalizeStageTimer(stage);
  const markBoundary = async (next: FinalizeStage, syncRunId?: string) => {
    logFinalizeStageEnter({
      generationId,
      stage: next,
      syncRunId,
      action: "finalize",
    });
    if (!shouldPersistFinalizeStageMarker(next)) return;
    try {
      await store.noteFinalizeStage({
        jobId: generationId,
        stage: next,
        nowMs: wallNowMs,
      });
    } catch {
      /* diagnostic only — never change publish outcome */
    }
  };
  try {
  await markBoundary("load_job");
  const peek = await store.getPreflight(generationId);
  if (!peek) {
    return json({ error: "generation_not_found" }, 404);
  }
  if (peek.status === "published") {
    return json({
      ok: true,
      staged: true,
      already_published: true,
      sync_run_id: peek.observation.syncRunId,
      generation_id: peek.id,
    });
  }
  if (peek.nextChunkIndex < peek.totalChunks) {
    return json({ error: "chunks_incomplete" }, 409);
  }
  finalizeTimer.advance("baseline_drift");
  stage = "baseline_drift";
  const drift = await validateJobBaselineDrift(peek, sb, store);
  if (drift) return drift;

  finalizeTimer.advance("preflight");
  stage = "preflight";
  const prep = await prepareStagedFinalizeRetry(
    store,
    sb,
    peek,
    wallNowMs,
    async (job) => {
      if (!job.finalizeLeaseToken) return false;
      const done = await store.completePublish({
        jobId: job.id,
        finalizeLeaseToken: job.finalizeLeaseToken,
        expectedStateVersion: job.stateVersion,
        nowMs: wallNowMs,
      });
      return done.ok;
    },
  );
  if (prep.reconciledComplete) {
    const reconciled = await store.getPreflight(generationId);
    if (reconciled?.status === "published") {
      return json({
        ok: true,
        staged: true,
        recovered: "complete_publish",
        generation_id: reconciled.id,
        sync_run_id: reconciled.observation.syncRunId,
      });
    }
  }

  finalizeTimer.advance("claim_finalize_lease");
  stage = "claim_finalize_lease";
  const finalizeLease = (deps.newSyncRunId ?? (() => crypto.randomUUID()))();
  const claimed = await store.claimWork({
    jobId: generationId,
    leaseToken: finalizeLease,
    nowMs: wallNowMs,
    mode: "finalize",
  });
  if (!claimed.ok) {
    return json({ error: claimed.reason }, 409);
  }
  const job = claimed.job;
  await markBoundary("claim_finalize_lease");

  const snap = job.nhlBaselineSnapshot;
  if (!snap) {
    await store.failJob(job.id, "nhl_baseline_snapshot_missing", wallNowMs);
    return json({
      error: "nhl_baseline_snapshot_missing",
      generation_id: job.id,
    }, 409);
  }
  const nhlBaseline = {
    status: snap.status,
    quotes: quotesFromSnapshot(snap),
    policyExclusions: snap.policyExclusions,
    baselineGenerationId: snap.baselineGenerationId,
    declaredSymbolCount: snap.declaredSymbolCount,
  };

  const { observation } = job;
  const nowMs = observation.nowMs;
  const syncedAt = observation.syncedAt;
  const syncRunId = observation.syncRunId;
  const extendedTabOpts = {
    extendedSession: observation.extendedSession,
    observationSessionFields: observation.observationSessionFields,
    nowMs,
    sessionVolumeCache: createSessionVolumeCache({
      nowMs,
      observationSessionVolume: observation.observationSessionFields,
      extendedSession: observation.extendedSession,
    }),
  };

  console.log(
    `[sync-screener-data] staged ${formatRadarRejectionLog(job.merged.radar)}`,
  );

  finalizeTimer.advance("merge_selections");
  stage = "merge_selections";
  const mergeSelections = await finalizeStageEnterExitWithMarkerAfterWork({
    generationId,
    syncRunId,
    stage: "merge_selections",
    wallNowMs,
    store,
    work: () => {
      const mainTabSelections = finalizeMainUniverseSelections(
        job.merged.mainQualified,
        extendedTabOpts,
      );
      const providerGainersLosers = [...job.gainers, ...job.losers];
      const gainersLosersFromFullSnapshot = providerGainersLosers.length === 0;
      const gainersLosersUniverse = gainersLosersFromFullSnapshot
        ? job.allTickers
        : providerGainersLosers;
      const gainersLosersPick = selectGainersLosersFromUniverse(
        gainersLosersUniverse,
        undefined,
        extendedTabOpts,
      );
      return {
        mainTabSelections,
        dayTradeSelected: mainTabSelections.day_trade_radar,
        gapperSelected: mainTabSelections.gappers,
        volumeSpikeSelected: mainTabSelections.volume_spikes,
        unusualSelected: mainTabSelections.unusual_volume,
        gainersLosersSelected: gainersLosersPick.selected,
        gainersLosersVolumeActiveCount:
          gainersLosersFromFullSnapshot &&
            (observation.extendedSession || observation.observationSessionFields)
            ? job.merged.primaryAccum.volumeActive
            : undefined,
        gainersLosersUniverse,
        gainersLosersPick,
      };
    },
    exitDetail: (picked) =>
      `gl_universe=${picked.gainersLosersUniverse.length} gl_selected=${picked.gainersLosersSelected.length}`,
  });
  const {
    dayTradeSelected,
    gapperSelected,
    volumeSpikeSelected,
    unusualSelected,
    gainersLosersSelected,
    gainersLosersVolumeActiveCount,
    gainersLosersUniverse,
    gainersLosersPick,
  } = mergeSelections;

  const volumeCtx = volumeContextFromOpts(extendedTabOpts);
  const nhlSelected = nhlBaseline.status === "available"
    ? finalizeNhlSelections(
      job.merged.nhlCandidates,
      SCREENER_ROW_LIMIT,
      volumeCtx,
    )
    : [];
  const nhlTickers = nhlSelected.map((item) => item.ticker);

  const selectedAll = [
    ...dayTradeSelected,
    ...gapperSelected,
    ...volumeSpikeSelected,
    ...gainersLosersSelected,
    ...unusualSelected,
    ...nhlTickers,
  ];
  if (!allHaveProviderAsOf(selectedAll, nowMs)) {
    return json({ error: "provider_freshness_unavailable" }, 503);
  }

  const selectedSymbols = selectedSymbolUnion(
    dayTradeSelected,
    gapperSelected,
    volumeSpikeSelected,
    gainersLosersSelected,
    unusualSelected,
    nhlTickers,
  );

  finalizeTimer.advance("load_volume_baselines");
  stage = "load_volume_baselines";
  const volumeBaselines = await finalizeStageEnterExitWithMarkerAfterWork({
    generationId,
    syncRunId,
    stage: "load_volume_baselines",
    wallNowMs,
    store,
    work: () => loadVolumeBaselinesForSymbols(sb, selectedSymbols),
    exitDetail: (map) => `symbols=${selectedSymbols.length} loaded=${map.size}`,
  });
  finalizeTimer.advance("load_names");
  stage = "load_names";
  const nameMap = await loadNameMapFromStocks(sb, selectedSymbols);
  const getName = (ticker: string) => nameMap[ticker] ?? ticker;

  finalizeTimer.advance("build_rows");
  stage = "build_rows";
  await markBoundary("build_rows", syncRunId);
  const meta: GenerationMeta = {
    syncedAt,
    syncRunId,
    nowMs,
    extendedSession: observation.extendedSession,
    observationSessionFields: observation.observationSessionFields,
    sessionVolumeCache: extendedTabOpts.sessionVolumeCache,
  };

  const dayTradeRows = mapTabRows(
    "day_trade_radar",
    dayTradeSelected,
    getName,
    meta,
  );
  const gapperRows = mapTabRows("gappers", gapperSelected, getName, meta);
  const volumeSpikeRows = mapTabRows(
    "volume_spikes",
    volumeSpikeSelected,
    getName,
    meta,
  );
  const gainersLosersRows = mapTabRows(
    "gainers_losers",
    gainersLosersSelected,
    getName,
    meta,
  );
  const unusualVolumeRows = mapTabRows(
    "unusual_volume",
    unusualSelected,
    getName,
    meta,
  );
  const nhlRows = mapNewHighsLows(nhlSelected, getName, meta);

  let allRows = [
    ...dayTradeRows,
    ...gapperRows,
    ...volumeSpikeRows,
    ...gainersLosersRows,
    ...unusualVolumeRows,
    ...nhlRows,
  ];
  allRows = attachRvol20dToRows(
    allRows,
    volumeBaselines,
    easternTradingDateFromMs(nowMs),
  );
  allRows = await attachOptionalPublishRvol5m(sb, allRows);
  logFinalizeStageExit({
    generationId: job.id,
    syncRunId,
    stage: "build_rows",
    detail: `rows=${allRows.length}`,
  });

  finalizeTimer.advance("build_evidence");
  stage = "build_evidence";
  await markBoundary("build_evidence", syncRunId);
  const tabEvaluationEvidence = buildTabEvaluationEvidenceFromChunkAccums({
    universe: job.allTickers,
    gappersAccum: job.merged.gappersAccum,
    primaryAccum: job.merged.primaryAccum,
    nhlAccum: job.merged.nhlEvidenceAccum,
    nhlBaselineStatus: nhlBaseline.status,
    nhlBaselines: nhlBaseline.quotes,
    dayTradeSelected,
    gapperSelected,
    volumeSpikeSelected,
    gainersLosersUniverse,
    gainersLosersSelected,
    gainersLosersQualifiedCount: gainersLosersPick.qualifiedCount,
    gainersLosersVolumeActiveCount,
    unusualSelected,
    nhlSelected,
    extendedSession: observation.extendedSession,
    observationSessionFields: observation.observationSessionFields,
    nowMs,
    sessionVolumeCache: extendedTabOpts.sessionVolumeCache,
  });
  logFinalizeStageExit({
    generationId: job.id,
    syncRunId,
    stage: "build_evidence",
  });

  finalizeTimer.advance("preserve_check");
  stage = "preserve_check";
  await markBoundary("preserve_check", syncRunId);
  const allowDegradedGappersPublish = isDegradedGappersPublishEnabled();
  const priorFeed = await loadCurrentFeedEvidenceContext(sb);
  if (
    shouldPreservePriorScreenerGeneration({
      priorEvidence: priorFeed.evidence,
      nextEvidence: tabEvaluationEvidence,
      nowMs,
      priorSyncedAt: priorFeed.syncedAt,
      allowDegradedGappersPublish: allowDegradedGappersPublish,
    })
  ) {
    await store.abortJob(
      job.id,
      wallNowMs,
      buildPriorGenerationRetentionAbortDetail({
        priorEvidence: priorFeed.evidence,
        nextEvidence: tabEvaluationEvidence,
        priorSyncedAt: priorFeed.syncedAt,
        candidateGenerationId: job.id,
        candidateSyncRunId: syncRunId,
        candidateGappersAccum: job.merged.gappersAccum,
      }),
    );
    logFinalizeStageExit({
      generationId: job.id,
      syncRunId,
      stage: "preserve_check",
      detail: "prior_retained",
    });
    return json({
      ok: true,
      preserved: true,
      reason: "prior_generation_retained",
      sync_run_id: syncRunId,
      tickers_scanned: job.allTickers.length,
      staged: true,
      generation_id: job.id,
    });
  }
  logFinalizeStageExit({
    generationId: job.id,
    syncRunId,
    stage: "preserve_check",
    detail: "publish_candidate",
  });

  const sessionDrift = assessScreenerPublishSessionKind({
    observationSessionKind: observation.sessionKind,
    publishNowMs: wallNowMs,
  });
  if (sessionDrift.refuse) {
    await store.abortJob(
      job.id,
      wallNowMs,
      buildSessionKindDriftAbortDetail({
        candidateGenerationId: job.id,
        candidateSyncRunId: syncRunId,
        observationSessionKind: sessionDrift.observation_session_kind,
        publishSessionKind: sessionDrift.publish_session_kind,
        publishNowMs: wallNowMs,
        observationNowMs: nowMs,
      }),
    );
    logFinalizeStageExit({
      generationId: job.id,
      syncRunId,
      stage: "preserve_check",
      detail: "session_kind_drift",
    });
    return json({
      ok: true,
      preserved: true,
      reason: "session_kind_drift",
      sync_run_id: syncRunId,
      tickers_scanned: job.allTickers.length,
      staged: true,
      generation_id: job.id,
      observation_session_kind: sessionDrift.observation_session_kind,
      publish_session_kind: sessionDrift.publish_session_kind,
    });
  }

  const publishRows = omitGappersRowsForDegradedPublication(
    allRows,
    tabEvaluationEvidence,
    allowDegradedGappersPublish,
  );
  const floatBySymbolStaged = await loadSymbolFreeFloatBySymbols(
    sb as unknown as FloatStoreDb,
    publishRows.map((r) => r.symbol),
  );
  const publishRowsWithFloat = overlayVerifiedFloatOnScreenerRows(
    publishRows,
    floatBySymbolStaged,
    wallNowMs,
  );

  let evidencePersistence: TabEvaluationEvidencePersistenceResult = {
    mode: "atomic_rpc",
  };
  let rowsInserted = job.publishRowsInserted;
  let publishVersion = job.stateVersion;

  if (rowsInserted === null) {
    finalizeTimer.advance("atomic_publish");
    stage = "atomic_publish";
    await markBoundary("atomic_publish", syncRunId);
    const atomicPublish = await store.publishStagedGeneration({
      jobId: job.id,
      finalizeLeaseToken: finalizeLease,
      expectedStateVersion: publishVersion,
      syncRunId,
      syncedAt,
      nhlBaselineStatus: nhlBaseline.status,
      tabEvaluationEvidence,
      rows: publishRowsWithFloat,
      nowMs: wallNowMs,
    });

    if (atomicPublish.ok) {
      rowsInserted = atomicPublish.rowsInserted;
      publishVersion = atomicPublish.job.stateVersion;
      evidencePersistence = { mode: "atomic_rpc" };
      logFinalizeStageExit({
        generationId: job.id,
        syncRunId,
        stage: "atomic_publish",
        detail: `rows_inserted=${rowsInserted}`,
      });
    } else if (atomicPublish.reason === "newer_generation_live") {
      logFinalizeStageExit({
        generationId: job.id,
        syncRunId,
        stage: "atomic_publish",
        detail: "newer_generation_live",
      });
      await store.abortJob(
        job.id,
        wallNowMs,
        buildNewerGenerationLiveAbortDetail({
          candidateGenerationId: job.id,
          candidateSyncRunId: syncRunId,
        }),
      );
      return json({
        ok: true,
        preserved: true,
        reason: "newer_generation_live",
        sync_run_id: syncRunId,
        staged: true,
        generation_id: job.id,
      });
    } else {
      const reason = atomicPublish.reason === "staging_rpc_missing"
        ? "staged_publish_rpc_unavailable"
        : atomicPublish.reason;
      logFinalizeStageExit({
        generationId: job.id,
        syncRunId,
        stage: "atomic_publish",
        detail: reason,
      });
      console.error(
        `[sync-screener-data] staged atomic_publish_failed reason=${reason}`,
      );
      await store.failJob(job.id, reason, wallNowMs);
      const status = reason === "staged_publish_rpc_unavailable" ? 503 : 409;
      return json({ error: reason, generation_id: job.id }, status);
    }
  } else if (rowsInserted !== publishRowsWithFloat.length) {
    await store.failJob(job.id, "publish_rows_replay_mismatch", wallNowMs);
    return json({ error: "database_error" }, 500);
  }

  finalizeTimer.advance("complete_publish");
  stage = "complete_publish";
  await markBoundary("complete_publish", syncRunId);
  const completed = await store.completePublish({
    jobId: job.id,
    finalizeLeaseToken: finalizeLease,
    expectedStateVersion: publishVersion,
    nowMs: wallNowMs,
  });
  if (!completed.ok) {
    logFinalizeStageExit({
      generationId: job.id,
      syncRunId,
      stage: "complete_publish",
      detail: completed.reason,
    });
    console.error(
      `[sync-screener-data] staged publish_complete_rejected reason=${completed.reason}`,
    );
    return json({
      ok: true,
      staged: true,
      publish_rpc_ok: true,
      publish_state_pending: true,
      sync_run_id: syncRunId,
      generation_id: job.id,
    });
  }

  logFinalizeStageExit({
    generationId: job.id,
    syncRunId,
    stage: "complete_publish",
    detail: "published",
  });

  const sessionDate = easternTradingDateFromMs(nowMs);
  const dayTradeSymbols = dayTradeSelected.map((t) => String(t.ticker ?? ""));
  try {
    await captureDayTradeQualificationFromSync({
      db: sb as unknown as QualificationDb,
      sessionDate,
      syncRunId,
      dayTradeSymbols,
      allTickers: job.allTickers,
      volumeBaselines,
    });
  } catch {
    console.log("[sync-screener-data] day_trade_qualification_lifecycle_capture_failed");
  }

  finalizeTimer.advance("response");
  stage = "response";
  logFinalizeStageTimings({
    generationId: job.id,
    syncRunId,
    timingsMs: finalizeTimer.timingsMs,
  });
  const bounds = providerAsOfBounds(publishRows);
  return json({
    ok: true,
    staged: true,
    generation_id: job.id,
    sync_run_id: syncRunId,
    tickers_scanned: job.allTickers.length,
    rows_inserted: rowsInserted,
    tab_evaluation_evidence_persistence: evidencePersistence,
    nhl_baseline_status: nhlBaseline.status,
    tabs: publishedTabCountsFromRows(publishRows),
    provider_as_of_min: bounds.min,
    provider_as_of_max: bounds.max,
    synced_at: syncedAt,
  });
  } catch (e) {
    const classification = classifyFinalizeError(e, stage);
    let syncRunId: string | undefined;
    try {
      const failedJob = await store.getPreflight(generationId);
      syncRunId = failedJob?.observation.syncRunId;
      logFinalizeFailure({
        generationId,
        syncRunId,
        classification,
      });
      if (
        failedJob?.publishRowsInserted === null &&
        failedJob.finalizeLeaseToken
      ) {
        await releaseFinalizeLeaseCas(store, {
          jobId: generationId,
          nowMs: wallNowMs,
          expectedStateVersion: failedJob.stateVersion,
          expectedFinalizeLeaseToken: failedJob.finalizeLeaseToken,
          authorization: "in_process_finalize_exception",
        });
      }
    } catch {
      try {
        logFinalizeFailure({
          generationId,
          syncRunId,
          classification,
        });
      } catch {
        /* preserve original failure response */
      }
    }
    return json({
      ok: false,
      error: "finalize_failed",
      stage: classification.stage,
      reason: classification.code,
      generation_id: generationId,
      sync_run_id: syncRunId,
    }, 503);
  }
}

async function handleStagedSyncScreenerData(
  req: Request,
  deps: SyncDeps,
  stagedMode: string,
): Promise<Response> {
  let parsedBody;
  try {
    parsedBody = await parseStagedSyncBody(req);
  } catch (e) {
    if (e instanceof StagedSyncBodyParseError) {
      return json({ error: e.reason }, 400);
    }
    throw e;
  }
  const supabaseUrl = deps.env("SUPABASE_URL") ?? "";
  const serviceRole = deps.env("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !serviceRole) {
    return json({ error: "misconfigured" }, 500);
  }
  const sb = deps.createClient(supabaseUrl, serviceRole);
  const store = resolveStagingStore(stagedMode, sb, deps);
  if (!store) {
    return json({ error: "staging_misconfigured" }, 500);
  }

  const functionUrl = `${supabaseUrl}/functions/v1/sync-screener-data`;
  const nowMs = (deps.nowMs ?? (() => Date.now()))();
  if (parsedBody.action === "cron") {
    await releaseExpiredFinalizeLeasesBeforeAbort(store, nowMs);
    await store.abortExpired(nowMs);
    const unlocked = await reconcileStrandedPublishedGeneration(store, nowMs);
    if (unlocked.ok) {
      console.log(
        `[sync-screener-data] reconciled_stranded_publish job_id=${unlocked.jobId}`,
      );
    }
  }
  const stagedDeps = {
    ...deps,
    stagingStore: store,
    invokeContinue: createContinueInvoker(deps, functionUrl, store),
    finalizeStagedGeneration: (generationId: string) =>
      finalizeStagedScreenerGeneration(generationId, deps, store, sb),
  };

  if (parsedBody.action === "continue" || parsedBody.action === "finalize") {
    const job = await store.getPreflight(parsedBody.generation_id);
    if (!job) {
      return json({ error: "generation_not_found" }, 404);
    }
    const drift = await validateJobBaselineDrift(job, sb, store);
    if (drift) return drift;
    return handleStagedSyncStart(
      stagedDeps,
      parsedBody,
      null,
      chunkContextFromJob(job),
    );
  }

  const resume = await store.findResumableJob(nowMs);
  if (resume && parsedBody.action === "cron") {
    const drift = await validateJobBaselineDrift(resume, sb, store);
    if (drift) return drift;
    const resumeBody = resume.nextChunkIndex >= resume.totalChunks
      ? { action: "finalize" as const, generation_id: resume.id }
      : { action: "continue" as const, generation_id: resume.id };
    return handleStagedSyncStart(
      stagedDeps,
      resumeBody,
      null,
      chunkContextFromJob(resume),
    );
  }

  // Batch 215: session gate for NEW generations only. Expired-job cleanup,
  // stranded-publish reconcile and in-flight resume above always run, so a
  // generation that crosses into a closed session still finishes and the
  // prior published generation is never touched.
  if (parsedBody.action === "cron") {
    const exceptions = await loadEquityCalendarExceptions(sb);
    const session = resolveEquitySession({
      nowMs,
      exceptions,
      activation: read23x5Activation(deps.env),
    });
    if (session && !session.scanEligible) {
      console.log(
        `[sync-screener-data] cron_session_skip phase=${session.phase} reason=${session.skipReason} ` +
          `et_date=${session.etDate} calendar=${exceptions === null ? "unavailable" : session.calendarSource}`,
      );
      return json({
        ok: true,
        skipped: true,
        reason: "session_closed",
        phase: session.phase,
        skip_reason: session.skipReason,
        et_date: session.etDate,
        trade_date: session.tradeDate,
        holiday_name: session.holidayName,
        calendar: exceptions === null ? "unavailable" : session.calendarSource,
      });
    }
  }

  const nhlBaseline = await loadNhlBaseline(sb);
  const frozenSnapshot = createFrozenNhlBaselineSnapshot({
    baselineGenerationId: nhlBaseline.baselineGenerationId,
    status: nhlBaseline.status,
    declaredSymbolCount: nhlBaseline.declaredSymbolCount,
    quotes: nhlBaseline.quotes,
    policyExclusions: nhlBaseline.policyExclusions,
    frozenAtMs: nowMs,
  });
  const chunkContext: StagedChunkContext = {
    nhlBaselines: nhlBaseline.quotes,
    policyExclusions: nhlBaseline.policyExclusions,
  };

  const apiKey = deps.env("POLYGON_API_KEY") ?? "";
  if (!apiKey) {
    return json({ error: "misconfigured" }, 500);
  }
  const headers = { Authorization: `Bearer ${apiKey}` };
  let allTickers: PolygonTicker[];
  let gainers: PolygonTicker[];
  let losers: PolygonTicker[];
  try {
    const [snapBody, gainBody, lossBody] = await Promise.all([
      fetchJsonBounded(
        `${BASE}/v2/snapshot/locale/us/markets/stocks/tickers?include_otc=false`,
        { headers },
        { fetchImpl: deps.fetch },
      ),
      fetchJsonBounded(
        `${BASE}/v2/snapshot/locale/us/markets/stocks/gainers?include_otc=false`,
        { headers },
        { fetchImpl: deps.fetch },
      ),
      fetchJsonBounded(
        `${BASE}/v2/snapshot/locale/us/markets/stocks/losers?include_otc=false`,
        { headers },
        { fetchImpl: deps.fetch },
      ),
    ]);
    allTickers = parseTickersPayload(snapBody) as PolygonTicker[];
    gainers = parseTickersPayload(gainBody) as PolygonTicker[];
    losers = parseTickersPayload(lossBody) as PolygonTicker[];
  } catch (e) {
    if (!(e instanceof ProviderUnavailableError)) {
      console.error("[sync-screener-data] provider error");
    }
    return json({ error: "provider_unavailable" }, 503);
  }

  const sessionKind = resolveSyncSessionKind(nowMs);
  const observationSessionFields = resolveScannerObservationSessionFields(nowMs, null);
  if (observationSessionFields) {
    const previousCloseOverlay = await loadRadarPreviousCloseOverlay(sb);
    if (previousCloseOverlay.size > 0) {
      allTickers = overlayVerifiedPreviousCloseOnUniverse(
        allTickers,
        previousCloseOverlay,
      );
    }
  }

  const syncedAt = deps.nowIso();
  const syncRunId = (deps.newSyncRunId ?? (() => crypto.randomUUID()))();
  const startJob = buildStagedJobFromUniverse(
    allTickers,
    gainers,
    losers,
    nowMs,
    syncedAt,
    syncRunId,
  );
  startJob.nhlBaselineLoaded = nhlBaseline.status === "available";
  startJob.nhlBaselineSnapshot = frozenSnapshot;

  return handleStagedSyncStart(
    stagedDeps,
    parsedBody,
    startJob,
    chunkContext,
  );
}

/**
 * Full Screener sync request handler with injectable dependencies.
 * Auth runs before any provider or database work.
 * Required provider evidence + selected-row freshness must succeed
 * before any database read or mutation.
 */
export async function handleSyncScreenerData(
  req: Request,
  deps: SyncDeps,
): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Method Not Allowed" }, 405);
  }

  const auth = await authorizeScreenerSync(
    req.headers.get("Authorization"),
    deps.env,
  );
  if (!auth.ok) {
    return json({ error: auth.error }, auth.status);
  }

  if (isStagedSyncEnabled(deps.env)) {
    const stagedMode = (deps.env("SCREENER_SYNC_STAGED") ?? "0").trim()
      .toLowerCase();
    return handleStagedSyncScreenerData(req, deps, stagedMode);
  }

  const apiKey = deps.env("POLYGON_API_KEY") ?? "";
  const supabaseUrl = deps.env("SUPABASE_URL") ?? "";
  const serviceRole = deps.env("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!apiKey || !supabaseUrl || !serviceRole) {
    return json({ error: "misconfigured" }, 500);
  }

  const headers = { Authorization: `Bearer ${apiKey}` };

  // ── Required provider evidence (fail closed — zero DB work) ─────────────
  let allTickers: PolygonTicker[];
  let gainers: PolygonTicker[];
  let losers: PolygonTicker[];
  try {
    const [snapBody, gainBody, lossBody] = await Promise.all([
      fetchJsonBounded(
        `${BASE}/v2/snapshot/locale/us/markets/stocks/tickers?include_otc=false`,
        { headers },
        { fetchImpl: deps.fetch },
      ),
      fetchJsonBounded(
        `${BASE}/v2/snapshot/locale/us/markets/stocks/gainers?include_otc=false`,
        { headers },
        { fetchImpl: deps.fetch },
      ),
      fetchJsonBounded(
        `${BASE}/v2/snapshot/locale/us/markets/stocks/losers?include_otc=false`,
        { headers },
        { fetchImpl: deps.fetch },
      ),
    ]);
    allTickers = parseTickersPayload(snapBody) as PolygonTicker[];
    gainers = parseTickersPayload(gainBody) as PolygonTicker[];
    losers = parseTickersPayload(lossBody) as PolygonTicker[];
  } catch (e) {
    if (!(e instanceof ProviderUnavailableError)) {
      console.error("[sync-screener-data] provider error");
    }
    return json({ error: "provider_unavailable" }, 503);
  }

  // ── Volume-first tab selection before enrichment / freshness / DB ───────
  const nowMs = (deps.nowMs ?? (() => Date.now()))();
  const sessionKind = resolveSyncSessionKind(nowMs);
  const extendedSession = isExtendedSyncSession(sessionKind);
  const observationSessionFields = resolveScannerObservationSessionFields(nowMs, null);

  if (observationSessionFields) {
    const sbEarly = deps.createClient(supabaseUrl, serviceRole);
    const previousCloseOverlay = await loadRadarPreviousCloseOverlay(sbEarly);
    if (previousCloseOverlay.size > 0) {
      allTickers = overlayVerifiedPreviousCloseOnUniverse(allTickers, previousCloseOverlay);
    }
  }

  const sessionVolumeCache = createSessionVolumeCache({
    nowMs,
    observationSessionVolume: observationSessionFields,
    extendedSession,
  });
  const radarSummary = createEmptyRadarRejectionSummary();
  for (const t of allTickers) {
    accumulateRadarDiagnostic(radarSummary, t, nowMs, {
      syncSessionKind: sessionKind,
    });
  }
  console.log(`[sync-screener-data] ${formatRadarRejectionLog(radarSummary)}`);

  const extendedTabOpts = {
    extendedSession,
    observationSessionFields,
    nowMs,
    sessionVolumeCache,
  };
  const mainTabSelections = selectMainUniverseTabs(
    allTickers,
    extendedTabOpts,
  );
  const dayTradeSelected = mainTabSelections.day_trade_radar;
  const gapperSelected = mainTabSelections.gappers;
  const volumeSpikeSelected = mainTabSelections.volume_spikes;
  const unusualSelected = mainTabSelections.unusual_volume;
  const providerGainersLosers = [...gainers, ...losers];
  const gainersLosersUniverse = providerGainersLosers.length > 0
    ? providerGainersLosers
    : allTickers;
  const gainersLosersPick = selectGainersLosersFromUniverse(
    gainersLosersUniverse,
    undefined,
    extendedTabOpts,
  );
  const gainersLosersSelected = gainersLosersPick.selected;

  const selectedAll = [
    ...dayTradeSelected,
    ...gapperSelected,
    ...volumeSpikeSelected,
    ...gainersLosersSelected,
    ...unusualSelected,
  ];

  const syncedAt = deps.nowIso();
  const syncRunId = (deps.newSyncRunId ?? (() => crypto.randomUUID()))();

  // Selected rows must carry verifiable Polygon observation timestamps.
  if (!allHaveProviderAsOf(selectedAll, nowMs)) {
    return json({ error: "provider_freshness_unavailable" }, 503);
  }

  // ── Database reads begin only after freshness evidence is verified ──────
  const sb = deps.createClient(supabaseUrl, serviceRole);
  const [nhlBaseline, volumeBaselines] = await Promise.all([
    loadNhlBaseline(sb),
    loadVolumeBaselines(sb),
  ]);
  const nhlSelected = nhlBaseline.status === "available"
    ? selectNewHighsLows(
      allTickers,
      nhlBaseline.quotes,
      undefined,
      extendedSession,
      nowMs,
      observationSessionFields,
      sessionVolumeCache,
    )
    : [];
  const nhlTickers = nhlSelected.map((item) => item.ticker);
  if (!allHaveProviderAsOf(nhlTickers, nowMs)) {
    return json({ error: "provider_freshness_unavailable" }, 503);
  }

  const selectedSymbols = selectedSymbolUnion(
    dayTradeSelected,
    gapperSelected,
    volumeSpikeSelected,
    gainersLosersSelected,
    unusualSelected,
    nhlTickers,
  );

  const nameMap = await loadNameMapFromStocks(sb, selectedSymbols);
  const getName = (ticker: string) => nameMap[ticker] ?? ticker;

  const meta: GenerationMeta = {
    syncedAt,
    syncRunId,
    nowMs,
    extendedSession,
    observationSessionFields,
    sessionVolumeCache,
  };

  const dayTradeRows = mapTabRows(
    "day_trade_radar",
    dayTradeSelected,
    getName,
    meta,
  );
  const gapperRows = mapTabRows("gappers", gapperSelected, getName, meta);
  const volumeSpikeRows = mapTabRows(
    "volume_spikes",
    volumeSpikeSelected,
    getName,
    meta,
  );
  const gainersLosersRows = mapTabRows(
    "gainers_losers",
    gainersLosersSelected,
    getName,
    meta,
  );
  const unusualVolumeRows = mapTabRows(
    "unusual_volume",
    unusualSelected,
    getName,
    meta,
  );
  const nhlRows = mapNewHighsLows(nhlSelected, getName, meta);

  let allRows = [
    ...dayTradeRows,
    ...gapperRows,
    ...volumeSpikeRows,
    ...gainersLosersRows,
    ...unusualVolumeRows,
    ...nhlRows,
  ];

  allRows = attachRvol20dToRows(
    allRows,
    volumeBaselines,
    easternTradingDateFromMs(nowMs),
  );
  allRows = await attachOptionalPublishRvol5m(sb, allRows);

  const tabEvaluationEvidence = buildTabEvaluationEvidence({
    universe: allTickers,
    dayTradeSelected,
    gapperSelected,
    volumeSpikeSelected,
    gainersLosersUniverse,
    gainersLosersSelected,
    gainersLosersQualifiedCount: gainersLosersPick.qualifiedCount,
    unusualSelected,
    nhlBaselineStatus: nhlBaseline.status,
    nhlBaselines: nhlBaseline.quotes,
    nhlSelected,
    nhlPolicyExclusions: nhlBaseline.policyExclusions,
    extendedSession,
    observationSessionFields,
    nowMs,
    sessionVolumeCache,
  });

  const nhlEvidence = tabEvaluationEvidence.new_highs_lows;
  if (
    nhlEvidence &&
    nhlEvidence.status === "not_evaluated" &&
    typeof nhlEvidence.unresolved_count === "number" &&
    nhlEvidence.unresolved_count > 0
  ) {
    console.log(
      `[sync-screener-data] nhl_unresolved count=${nhlEvidence.unresolved_count}` +
        (nhlEvidence.unresolved_symbols?.length
          ? ` sample=${JSON.stringify(nhlEvidence.unresolved_symbols)}`
          : ""),
    );
  }

  const allowDegradedGappersPublishLegacy = isDegradedGappersPublishEnabled();
  const priorFeed = await loadCurrentFeedEvidenceContext(sb);
  if (
    shouldPreservePriorScreenerGeneration({
      priorEvidence: priorFeed.evidence,
      nextEvidence: tabEvaluationEvidence,
      nowMs,
      priorSyncedAt: priorFeed.syncedAt,
      allowDegradedGappersPublish: allowDegradedGappersPublishLegacy,
    })
  ) {
    return json({
      ok: true,
      preserved: true,
      reason: "prior_generation_retained",
      sync_run_id: syncRunId,
      tickers_scanned: allTickers.length,
      session_kind: sessionKind,
      synced_at: syncedAt,
    });
  }

  const publishWallMs = Date.now();
  const sessionDriftLegacy = assessScreenerPublishSessionKind({
    observationSessionKind: sessionKind,
    publishNowMs: publishWallMs,
  });
  if (sessionDriftLegacy.refuse) {
    return json({
      ok: true,
      preserved: true,
      reason: "session_kind_drift",
      sync_run_id: syncRunId,
      tickers_scanned: allTickers.length,
      session_kind: sessionKind,
      observation_session_kind: sessionDriftLegacy.observation_session_kind,
      publish_session_kind: sessionDriftLegacy.publish_session_kind,
      synced_at: syncedAt,
    });
  }

  const publishRowsLegacy = omitGappersRowsForDegradedPublication(
    allRows,
    tabEvaluationEvidence,
    allowDegradedGappersPublishLegacy,
  );
  const floatBySymbol = await loadSymbolFreeFloatBySymbols(
    sb as unknown as FloatStoreDb,
    publishRowsLegacy.map((r) => r.symbol),
  );
  const publishRowsWithFloat = overlayVerifiedFloatOnScreenerRows(
    publishRowsLegacy,
    floatBySymbol,
    nowMs,
  );
  const rpcBase = {
    p_rows: publishRowsWithFloat,
    p_sync_run_id: syncRunId,
    p_synced_at: syncedAt,
    p_nhl_baseline_status: nhlBaseline.status,
  };
  let evidencePersistence: TabEvaluationEvidencePersistenceResult = {
    mode: "atomic_rpc",
  };
  let legacyEvidenceRpcFallback = false;
  let rpcResult = await sb.rpc(REPLACE_GENERATION_RPC, {
    ...rpcBase,
    p_tab_evaluation_evidence: tabEvaluationEvidence,
  });
  if (rpcResult.error) {
    const message = String(rpcResult.error.message ?? "").toLowerCase();
    const missingEvidenceRpc =
      message.includes("p_tab_evaluation_evidence") ||
      message.includes("could not find the function") ||
      message.includes("function public.replace_screener_results_generation_v1(");
    if (missingEvidenceRpc) {
      rpcResult = await sb.rpc(REPLACE_GENERATION_RPC, rpcBase);
      legacyEvidenceRpcFallback = !rpcResult.error;
    }
  }
  const { data: rowsInserted, error: rpcError } = rpcResult;
  if (rpcError) {
    console.error("[sync-screener-data] replace generation failed");
    return json({ error: "database_error" }, 500);
  }
  if (
    typeof rowsInserted !== "number" ||
    !Number.isInteger(rowsInserted) ||
    rowsInserted < 0 ||
    rowsInserted !== publishRowsLegacy.length
  ) {
    console.error("[sync-screener-data] replace generation count mismatch");
    return json({ error: "database_error" }, 500);
  }

  if (legacyEvidenceRpcFallback) {
    evidencePersistence = await persistTabEvaluationEvidenceAfterLegacyRpc(sb, {
      syncRunId,
      expectedRowsInserted: rowsInserted,
      tabEvaluationEvidence,
    });
    if (
      evidencePersistence.mode === "legacy_patch" &&
      !evidencePersistence.persisted
    ) {
      console.error(
        `[sync-screener-data] evidence legacy patch failed: ${evidencePersistence.reason}`,
      );
    }
  }

  const bounds = providerAsOfBounds(publishRowsLegacy);

  const sessionDate = easternTradingDateFromMs(nowMs);
  const dayTradeSymbols = dayTradeSelected.map((t) => String(t.ticker ?? ""));
  try {
    await captureDayTradeQualificationFromSync({
      db: sb as unknown as QualificationDb,
      sessionDate,
      syncRunId,
      dayTradeSymbols,
      allTickers,
      volumeBaselines,
    });
  } catch {
    console.log("[sync-screener-data] day_trade_qualification_lifecycle_capture_failed");
  }

  return json({
    ok: true,
    sync_run_id: syncRunId,
    tickers_scanned: allTickers.length,
    rows_inserted: rowsInserted,
    tab_evaluation_evidence_persistence: evidencePersistence,
    nhl_baseline_status: nhlBaseline.status,
    tabs: publishedTabCountsFromRows(publishRowsLegacy),
    provider_as_of_min: bounds.min,
    provider_as_of_max: bounds.max,
    synced_at: syncedAt,
  });
}
