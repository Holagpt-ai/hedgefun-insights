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
  anchors_seen?: string[];
  error?: string;
  validated_at?: string;
};

export type GapRecoveryDbRow = {
  recovery_id: string;
  stream_key: string;
  coverage_start: string;
  coverage_end: string;
  next_partition_date: string;
  status: GapRecoveryStatus;
  canonical_checkpoint_revision: number | null;
  required_anchor_accessions: unknown;
  anchors_recovered: unknown;
  anchors_missing: unknown;
  partitions_completed: unknown;
  partition_outcomes?: unknown;
  rows_inserted: number;
  last_error: string | null;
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
    required_anchor_accessions: jsonStringArray(row.required_anchor_accessions),
    anchors_recovered: jsonStringArray(row.anchors_recovered),
    anchors_missing: jsonStringArray(row.anchors_missing),
    partitions_completed: jsonStringArray(row.partitions_completed),
    rows_inserted: typeof row.rows_inserted === "number" ? row.rows_inserted : 0,
    last_error: row.last_error,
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
    required_anchor_accessions: state.required_anchor_accessions,
    anchors_recovered: state.anchors_recovered,
    anchors_missing: state.anchors_missing,
    partitions_completed: state.partitions_completed,
    partition_outcomes: partitionOutcomes,
    rows_inserted: state.rows_inserted,
    last_error: state.last_error,
    updated_at: new Date().toISOString(),
  };
}

export type GapRecoveryStore = {
  load(): Promise<(GapRecoveryState & {
    partition_outcomes: Record<string, PartitionOutcomeRecord>;
    lease_holder: string | null;
    lease_expires_at: string | null;
  }) | null>;
  upsert(
    state: GapRecoveryState,
    partitionOutcomes: Record<string, PartitionOutcomeRecord>,
  ): Promise<boolean>;
  tryAcquireLease(holderId: string, ttlSeconds: number): Promise<boolean | null>;
  releaseLease(holderId: string): Promise<void>;
  findExistingDedupeKeys(keys: string[]): Promise<Map<string, string> | null>;
  insertNewRows(rows: Record<string, unknown>[]): Promise<number | null>;
  loadCheckpointAnchors(): Promise<{ revision: number | null; anchors: string[] } | null>;
  saveCheckpointCas(
    expectedRevision: number,
    nextAnchors: string[],
    observedAt: string,
  ): Promise<"ok" | "conflict" | "error">;
  accessionKeysPresent(accessions: string[]): Promise<Set<string>>;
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
    required_anchor_accessions: [...requiredAnchors],
    anchors_recovered: [],
    anchors_missing: [...requiredAnchors],
    partitions_completed: [],
    rows_inserted: 0,
    last_error: null,
  };
}