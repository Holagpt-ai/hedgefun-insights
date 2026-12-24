import type { CheckpointAnchorLoad } from "./checkpoint.ts";
import type { GapRecoveryState, GapRecoveryStatus } from "./gap-recovery.ts";
import {
  SEC_GAP_COVERAGE_END,
  SEC_GAP_COVERAGE_START,
  SEC_GAP_RECOVERY_ID,
} from "./gap-recovery.ts";

export type PartitionOutcomeRecord = {
  status: "completed" | "no_index" | "failed" | "dry_run_validated";
  entries_parsed?: number;
  rows_would_insert?: number;
  rows_inserted?: number;
  rows_already_present?: number;
  eligible_expected?: number;
  anchors_seen?: string[];
  error?: string;
  validated_at?: string;
  non_publication_reason?: "weekend" | "sec_holiday";
  non_publication_label?: string;
  non_publication_evidence?: string;
  calendar_authority?: string;
  observed_http_status?: number | null;
  provider_failure?: boolean;
  issuer_evidence_expected?: number;
};

export type GapRecoveryDbRow = {
  recovery_id: string;
  stream_key: string;
  coverage_start: string;
  coverage_end: string;
  next_partition_date: string;
  status: GapRecoveryStatus;
  canonical_checkpoint_revision: number | null;
  historical_anchor_accessions?: unknown;
  required_anchor_accessions: unknown;
  anchors_recovered: unknown;
  anchors_missing: unknown;
  partitions_completed: unknown;
  partition_outcomes?: unknown;
  rows_inserted: number;
  last_error: string | null;
  reconciliation_status?: unknown;
  fresh_anchor_accessions?: unknown;
  reconciled_at?: string | null;
  lease_holder: string | null;
  lease_expires_at: string | null;
};

function jsonStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is string => typeof x === "string" && x.length > 0);
}

function partitionOutcomesMap(raw: unknown): Record<string, PartitionOutcomeRecord> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, PartitionOutcomeRecord> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const st = (v as PartitionOutcomeRecord).status;
      if (st === "completed" || st === "no_index" || st === "failed" || st === "dry_run_validated") {
        out[k] = v as PartitionOutcomeRecord;
      }
    }
  }
  return out;
}

export function gapRecoveryStateFromRow(row: GapRecoveryDbRow): GapRecoveryState & {
  partition_outcomes: Record<string, PartitionOutcomeRecord>;
  lease_holder: string | null;
  lease_expires_at: string | null;
} {
  return {
    recovery_id: row.recovery_id,
    stream_key: row.stream_key,
    coverage_start: row.coverage_start,
    coverage_end: row.coverage_end,
    next_partition_date: row.next_partition_date,
    status: row.status,
    canonical_checkpoint_revision: row.canonical_checkpoint_revision,
    historical_anchor_accessions: jsonStringArray(row.historical_anchor_accessions ?? row.required_anchor_accessions),
    required_anchor_accessions: jsonStringArray(row.required_anchor_accessions),
    anchors_recovered: jsonStringArray(row.anchors_recovered),
    anchors_missing: jsonStringArray(row.anchors_missing),
    partitions_completed: jsonStringArray(row.partitions_completed),
    rows_inserted: typeof row.rows_inserted === "number" ? row.rows_inserted : 0,
    last_error: row.last_error,
    reconciliation_status: row.reconciliation_status === "reconciled" ? "reconciled" : "unreconciled",
    fresh_anchor_accessions: jsonStringArray(row.fresh_anchor_accessions),
    reconciled_at: typeof row.reconciled_at === "string" ? row.reconciled_at : null,
    partition_outcomes: partitionOutcomesMap(row.partition_outcomes),
    lease_holder: row.lease_holder,
    lease_expires_at: row.lease_expires_at,
  };
}

export function gapRecoveryRowFromState(
  state: GapRecoveryState,
  partitionOutcomes: Record<string, PartitionOutcomeRecord>,
): Record<string, unknown> {
  return {
    recovery_id: state.recovery_id,
    stream_key: state.stream_key,
    coverage_start: state.coverage_start,
    coverage_end: state.coverage_end,
    next_partition_date: state.next_partition_date,
    status: state.status,
    canonical_checkpoint_revision: state.canonical_checkpoint_revision,
    historical_anchor_accessions: state.historical_anchor_accessions,
    required_anchor_accessions: state.required_anchor_accessions,
    anchors_recovered: state.anchors_recovered,
    anchors_missing: state.anchors_missing,
    partitions_completed: state.partitions_completed,
    partition_outcomes: partitionOutcomes,
    rows_inserted: state.rows_inserted,
    last_error: state.last_error,
    reconciliation_status: state.reconciliation_status,
    fresh_anchor_accessions: state.fresh_anchor_accessions,
    reconciled_at: state.reconciled_at,
    updated_at: new Date().toISOString(),
  };
}

export type GapRecoveryLookup =
  | {
    status: "found";
    state: GapRecoveryState & {
      partition_outcomes: Record<string, PartitionOutcomeRecord>;
      lease_holder: string | null;
      lease_expires_at: string | null;
    };
  }
  | { status: "absent" }
  | { status: "database_unavailable" }
  | { status: "invalid" };

export type GapRecoveryStore = {
  lookup(): Promise<GapRecoveryLookup>;
  load(): Promise<(GapRecoveryState & {
    partition_outcomes: Record<string, PartitionOutcomeRecord>;
    lease_holder: string | null;
    lease_expires_at: string | null;
  }) | null>;
  upsert(
    state: GapRecoveryState,
    partitionOutcomes: Record<string, PartitionOutcomeRecord>,
    leaseHolder: string | null,
  ): Promise<boolean>;
  tryAcquireLease(holderId: string, ttlSeconds: number): Promise<boolean | null>;
  releaseLease(holderId: string): Promise<void>;
  findExistingDedupeKeys(keys: string[]): Promise<Map<string, string> | null>;
  insertNewRows(rows: Record<string, unknown>[]): Promise<number | null>;
  insertRecoveryFilings?(input: {
    leaseHolder: string;
    expectedRevision: number;
    rows: Record<string, unknown>[];
  }): Promise<number | null>;
  insertIssuerEvidence?(input: {
    leaseHolder: string;
    expectedRevision: number;
    source: "gap_recovery" | "fresh_feed_bridge";
    rows: Record<string, unknown>[];
  }): Promise<number | null>;
  issuerEvidencePresent?(identities: string[]): Promise<Set<string> | null>;
  loadCheckpointAnchors(): Promise<CheckpointAnchorLoad>;
  saveCheckpointCas(
    expectedRevision: number,
    nextAnchors: string[],
    anchorObservedAt: string,
    headUpdatedAt: string | null,
  ): Promise<"ok" | "conflict" | "error">;
  accessionKeysPresent(accessions: string[]): Promise<Set<string> | null>;
  accessionKeysInFilingDateRange(start: string, end: string): Promise<Set<string> | null>;
  insertRecoveryBootstrapRow(state: GapRecoveryState): Promise<boolean>;
  recordBridgeEvidence?(leaseHolder: string, evidence: Record<string, unknown>): Promise<boolean>;
  commitPartitionOutcome?(
    leaseHolder: string,
    partitionDate: string,
    input: {
      newlyInserted: number;
      alreadyPresent: number;
      expectedEligible: number;
      anchorsAccounted: string[];
      outcome: PartitionOutcomeRecord;
    },
  ): Promise<boolean>;
  countPartitionRows?(partitionDate: string): Promise<number | null>;
  extendCoverage?(leaseHolder: string, newEnd: string, expectedRevision: number): Promise<boolean>;
  reconcileCheckpointAtomic?(input: {
    leaseHolder: string;
    expectedRevision: number;
    freshAnchors: string[];
    observedAt: string;
    headUpdatedAt: string | null;
    writeAuthorized: boolean;
    independentBoundaryReached: boolean;
  }): Promise<"ok" | "conflict" | "denied" | "error">;
};

export function defaultGapRecoveryBootstrap(requiredAnchors: string[], revision: number | null): GapRecoveryState {
  return {
    recovery_id: SEC_GAP_RECOVERY_ID,
    stream_key: "issuer_direct_latest_filings",
    coverage_start: SEC_GAP_COVERAGE_START,
    coverage_end: SEC_GAP_COVERAGE_END,
    next_partition_date: SEC_GAP_COVERAGE_START,
    status: "pending",
    canonical_checkpoint_revision: revision,
    historical_anchor_accessions: [...requiredAnchors],
    required_anchor_accessions: [...requiredAnchors],
    anchors_recovered: [],
    anchors_missing: [...requiredAnchors],
    partitions_completed: [],
    rows_inserted: 0,
    last_error: null,
    reconciliation_status: "unreconciled",
    fresh_anchor_accessions: [],
    reconciled_at: null,
  };
}