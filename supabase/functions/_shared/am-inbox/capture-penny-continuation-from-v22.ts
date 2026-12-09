/**
 * Gated Radar V2.2 → Penny Continuation handoff publisher (FINAL-06).
 * Disabled by default; does not run on the scanner critical path.
 */

import {
  PENNY_MAX_ELIGIBLE_PRICE,
  PENNY_MIN_ELIGIBLE_PRICE,
} from "../config/penny-continuation.config.ts";
import {
  isPennyContinuationPublishEnabled,
  type EnvReader,
} from "../config/penny-continuation-publish.config.ts";
import type { RadarV22CandidateRow } from "../radar-v22/persistence-v2.ts";
import { evaluateBoundedPennyContinuationV1 } from "../screeners/penny-continuation-integration-v1.ts";
import { projectPennyWorkflowHandoffsFromIntegration } from "../screeners/penny-continuation-workflow-handoff.ts";
import {
  buildPennyContinuationHandoffUpsertRowsFromBundle,
  type PennyHandoffPersistenceMeta,
} from "./capture-penny-continuation-handoffs.ts";
import type { PennyContinuationHandoffUpsertRow } from "./penny-continuation-workflow-persistence-types.ts";
import { pennyHandoffRevocationSymbolsFromIntegration } from "./penny-continuation-handoff-invalidation.ts";
import {
  pennyCandidatesFromRadarRowsWithPublisherEvidence,
  summarizePennyPublisherEvidenceLimitation,
  type PennyPublisherEvidenceLimitation,
} from "./penny-continuation-publisher-evidence.ts";
import { resolvePennyDataDeliveryFromRadarFeed } from "./penny-continuation-radar-delivery-policy.ts";
import type { PennyHandoffPersistSummary } from "./penny-continuation-handoff-persist-types.ts";
import { isPennyContinuationPublishSessionKind } from "./penny-continuation-publish-session.ts";

export type PennyContinuationHandoffLifecycle = {
  revoke: (symbol: string, sourceSessionDate: string) => Promise<boolean>;
  expireStale: (asOfSessionDate: string) => Promise<number>;
};

export type PennyContinuationCaptureSummary = {
  enabled: boolean;
  attempted: boolean;
  penny_candidates: number;
  upsert_rows: number;
  persist_applied: number;
  persist_already_current: number;
  persist_rejected: number;
  persist_transport_failures: number;
  revocations_attempted: number;
  revocations_applied: number;
  expired_stale_rows: number;
  publisher_evidence_limitation: PennyPublisherEvidenceLimitation;
  stop_reason:
    | "disabled"
    | "session_kind_unsupported"
    | "empty_candidates"
    | "integration_rejected"
    | "no_qualified_handoffs"
    | "persisted"
    | "persist_rejected";
  adapter_reason?: string;
  delivery_policy?: string;
};

function parseSyncedMs(syncedAt: string): number | null {
  const ms = Date.parse(syncedAt);
  return Number.isFinite(ms) ? ms : null;
}

export function filterPennyPricedRadarCandidates(
  rows: readonly RadarV22CandidateRow[],
): RadarV22CandidateRow[] {
  const out: RadarV22CandidateRow[] = [];
  for (const row of rows) {
    const price = row.last_price;
    if (price === null || !Number.isFinite(price)) continue;
    if (price <= PENNY_MIN_ELIGIBLE_PRICE || price >= PENNY_MAX_ELIGIBLE_PRICE) continue;
    out.push(row);
  }
  return out;
}

export async function capturePennyContinuationHandoffsFromV22(input: {
  env: EnvReader;
  tradingDate: string;
  sessionKind: string;
  syncedAt: string;
  generationId: string;
  candidates: readonly RadarV22CandidateRow[];
  persistRows: (rows: readonly PennyContinuationHandoffUpsertRow[]) => Promise<PennyHandoffPersistSummary>;
  marketFeedTelemetry?: {
    marketDataFeedMode?: string | null;
    feedLatencyMs?: number | null;
    feedTelemetryStale?: boolean | null;
  };
  handoffLifecycle?: PennyContinuationHandoffLifecycle;
}): Promise<PennyContinuationCaptureSummary> {
  const emptyPersist: PennyHandoffPersistSummary = {
    attempted: 0,
    applied: 0,
    inserted: 0,
    updated: 0,
    already_current: 0,
    rejected: 0,
    transport_failures: 0,
    outcomes: [],
  };

  const baseSummary = (
    partial: Partial<PennyContinuationCaptureSummary>,
  ): PennyContinuationCaptureSummary => ({
    enabled: true,
    attempted: false,
    penny_candidates: 0,
    upsert_rows: 0,
    persist_applied: 0,
    persist_already_current: 0,
    persist_rejected: 0,
    persist_transport_failures: 0,
    revocations_attempted: 0,
    revocations_applied: 0,
    expired_stale_rows: 0,
    publisher_evidence_limitation: "none",
    stop_reason: "disabled",
    ...partial,
  });

  if (!isPennyContinuationPublishEnabled(input.env)) {
    return baseSummary({ enabled: false, stop_reason: "disabled" });
  }

  if (!isPennyContinuationPublishSessionKind(input.sessionKind)) {
    return baseSummary({ stop_reason: "session_kind_unsupported" });
  }

  const pennyRows = filterPennyPricedRadarCandidates(input.candidates);
  if (pennyRows.length === 0) {
    return baseSummary({ attempted: true, stop_reason: "empty_candidates" });
  }

  const generationSyncMs = parseSyncedMs(input.syncedAt);
  if (generationSyncMs === null) {
    return baseSummary({
      attempted: true,
      penny_candidates: pennyRows.length,
      stop_reason: "integration_rejected",
      adapter_reason: "INVALID_GENERATION_SYNC",
    });
  }

  const delivery = resolvePennyDataDeliveryFromRadarFeed({
    marketDataFeedMode: input.marketFeedTelemetry?.marketDataFeedMode ?? null,
    feedLatencyMs: input.marketFeedTelemetry?.feedLatencyMs ?? null,
    feedTelemetryStale: input.marketFeedTelemetry?.feedTelemetryStale ?? null,
    evaluationClockMs: generationSyncMs,
  });

  if (!delivery.ok) {
    return baseSummary({
      attempted: true,
      penny_candidates: pennyRows.length,
      stop_reason: "integration_rejected",
      adapter_reason: delivery.rejectReason,
    });
  }

  const publisherCandidates = pennyCandidatesFromRadarRowsWithPublisherEvidence(pennyRows);
  const evidenceLimitation = summarizePennyPublisherEvidenceLimitation(publisherCandidates);

  const integration = evaluateBoundedPennyContinuationV1(
    publisherCandidates,
    {
      sessionDate: input.tradingDate,
      evaluationClockMs: generationSyncMs,
      generationSyncMs,
      generationSyncIso: new Date(generationSyncMs).toISOString(),
      verifiedExpectedProviderDelayMs: delivery.verifiedExpectedProviderDelayMs,
      dataDeliveryPolicy: delivery.dataDeliveryPolicy,
      observationGenerationId: input.generationId,
      publisherCarryToNextAmSession: input.sessionKind === "market",
    },
    { includeBadges: true },
  );

  const batchRejection = integration.rejections.find((r) => r.symbol === "*");
  if (batchRejection && batchRejection.adapterReasons.length > 0) {
    return baseSummary({
      attempted: true,
      penny_candidates: pennyRows.length,
      publisher_evidence_limitation: evidenceLimitation,
      stop_reason: "integration_rejected",
      adapter_reason: batchRejection.adapterReasons[0],
      delivery_policy: delivery.dataDeliveryPolicy,
    });
  }

  let revocationsAttempted = 0;
  let revocationsApplied = 0;
  if (input.handoffLifecycle) {
    const revokeSymbols = pennyHandoffRevocationSymbolsFromIntegration(integration);
    for (const symbol of revokeSymbols) {
      revocationsAttempted += 1;
      const revoked = await input.handoffLifecycle.revoke(symbol, input.tradingDate);
      if (revoked) revocationsApplied += 1;
    }
  }

  const bundle = projectPennyWorkflowHandoffsFromIntegration(integration);
  const meta: PennyHandoffPersistenceMeta = {
    observationGenerationId: input.generationId,
    generationSyncMs,
    generationSyncIso: new Date(generationSyncMs).toISOString(),
  };
  const rows = buildPennyContinuationHandoffUpsertRowsFromBundle(bundle, meta);

  let persistSummary = emptyPersist;
  if (rows.length > 0) {
    persistSummary = await input.persistRows(rows);
  }

  let expiredStaleRows = 0;
  if (input.handoffLifecycle) {
    expiredStaleRows = await input.handoffLifecycle.expireStale(input.tradingDate);
  }

  const sharedFields = {
    attempted: true,
    penny_candidates: pennyRows.length,
    upsert_rows: rows.length,
    persist_applied: persistSummary.applied,
    persist_already_current: persistSummary.already_current,
    persist_rejected: persistSummary.rejected,
    persist_transport_failures: persistSummary.transport_failures,
    revocations_attempted: revocationsAttempted,
    revocations_applied: revocationsApplied,
    expired_stale_rows: expiredStaleRows,
    publisher_evidence_limitation: evidenceLimitation,
    delivery_policy: delivery.dataDeliveryPolicy,
  };

  if (rows.length === 0) {
    return baseSummary({
      ...sharedFields,
      stop_reason: "no_qualified_handoffs",
    });
  }

  if (persistSummary.applied === 0) {
    return baseSummary({
      ...sharedFields,
      stop_reason: "persist_rejected",
    });
  }

  return baseSummary({
    ...sharedFields,
    stop_reason: "persisted",
  });
}