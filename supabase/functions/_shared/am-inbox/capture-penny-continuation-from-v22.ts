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
import { pennyCandidatesFromRadarRows } from "../screeners/penny-continuation-integration-v1.ts";
import { evaluateBoundedPennyContinuationV1 } from "../screeners/penny-continuation-integration-v1.ts";
import { projectPennyWorkflowHandoffsFromIntegration } from "../screeners/penny-continuation-workflow-handoff.ts";
import {
  buildPennyContinuationHandoffUpsertRowsFromBundle,
  type PennyHandoffPersistenceMeta,
} from "./capture-penny-continuation-handoffs.ts";
import type { PennyContinuationHandoffUpsertRow } from "./penny-continuation-workflow-persistence-types.ts";

export type PennyContinuationCaptureSummary = {
  enabled: boolean;
  attempted: boolean;
  penny_candidates: number;
  upsert_rows: number;
  stop_reason:
    | "disabled"
    | "session_kind_unsupported"
    | "empty_candidates"
    | "integration_rejected"
    | "no_qualified_handoffs"
    | "persisted";
  adapter_reason?: string;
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
  persistRows: (rows: readonly PennyContinuationHandoffUpsertRow[]) => Promise<number>;
}): Promise<PennyContinuationCaptureSummary> {
  if (!isPennyContinuationPublishEnabled(input.env)) {
    return {
      enabled: false,
      attempted: false,
      penny_candidates: 0,
      upsert_rows: 0,
      stop_reason: "disabled",
    };
  }

  if (input.sessionKind !== "regular") {
    return {
      enabled: true,
      attempted: false,
      penny_candidates: 0,
      upsert_rows: 0,
      stop_reason: "session_kind_unsupported",
    };
  }

  const pennyRows = filterPennyPricedRadarCandidates(input.candidates);
  if (pennyRows.length === 0) {
    return {
      enabled: true,
      attempted: true,
      penny_candidates: 0,
      upsert_rows: 0,
      stop_reason: "empty_candidates",
    };
  }

  const generationSyncMs = parseSyncedMs(input.syncedAt);
  if (generationSyncMs === null) {
    return {
      enabled: true,
      attempted: true,
      penny_candidates: pennyRows.length,
      upsert_rows: 0,
      stop_reason: "integration_rejected",
      adapter_reason: "INVALID_GENERATION_SYNC",
    };
  }

  const integration = evaluateBoundedPennyContinuationV1(
    pennyCandidatesFromRadarRows(pennyRows),
    {
      sessionDate: input.tradingDate,
      evaluationClockMs: generationSyncMs,
      generationSyncMs,
      generationSyncIso: new Date(generationSyncMs).toISOString(),
      verifiedExpectedProviderDelayMs: null,
      dataDeliveryPolicy: "near_real_time",
      observationGenerationId: input.generationId,
    },
    { includeBadges: true },
  );

  const batchRejection = integration.rejections.find((r) => r.symbol === "*");
  if (batchRejection && batchRejection.adapterReasons.length > 0) {
    return {
      enabled: true,
      attempted: true,
      penny_candidates: pennyRows.length,
      upsert_rows: 0,
      stop_reason: "integration_rejected",
      adapter_reason: batchRejection.adapterReasons[0],
    };
  }

  const bundle = projectPennyWorkflowHandoffsFromIntegration(integration);
  const meta: PennyHandoffPersistenceMeta = {
    observationGenerationId: input.generationId,
    generationSyncMs,
    generationSyncIso: new Date(generationSyncMs).toISOString(),
  };
  const rows = buildPennyContinuationHandoffUpsertRowsFromBundle(bundle, meta);
  if (rows.length === 0) {
    return {
      enabled: true,
      attempted: true,
      penny_candidates: pennyRows.length,
      upsert_rows: 0,
      stop_reason: "no_qualified_handoffs",
    };
  }

  const upserted = await input.persistRows(rows);
  return {
    enabled: true,
    attempted: true,
    penny_candidates: pennyRows.length,
    upsert_rows: upserted,
    stop_reason: "persisted",
  };
}