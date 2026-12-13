/**
 * Bounded checkpoint-gap recovery (Oct 26 – Dec 3 2026 window).
 * Does not advance canonical checkpoint until owner reconciliation succeeds.
 */

export const SEC_GAP_RECOVERY_ID = "issuer_direct_oct26_dec03_v1";
export const SEC_GAP_COVERAGE_START = "2026-10-26";
export const SEC_GAP_COVERAGE_END = "2026-12-03";
/** Original Oct 26–Dec 3 window (inclusive). Later dates are an explicit extension. */
export const SEC_GAP_ORIGINAL_PARTITION_COUNT = 39;

export type GapRecoveryStatus = "pending" | "running" | "paused" | "completed" | "failed";

export type GapRecoveryReconciliationStatus = "unreconciled" | "reconciled";

export type GapRecoveryState = {
  recovery_id: string;
  stream_key: string;
  coverage_start: string;
  coverage_end: string;
  next_partition_date: string;
  status: GapRecoveryStatus;
  canonical_checkpoint_revision: number | null;
  /** Preserved gap checkpoint anchors (evidence); not written back as feed anchors. */
  historical_anchor_accessions: string[];
  required_anchor_accessions: string[];
  anchors_recovered: string[];
  anchors_missing: string[];
  partitions_completed: string[];
  rows_inserted: number;
  last_error: string | null;
  reconciliation_status: GapRecoveryReconciliationStatus;
  fresh_anchor_accessions: string[];
  reconciled_at: string | null;
};

export function listRecoveryPartitionDates(startIso: string, endIso: string): string[] {
  const out: string[] = [];
  const start = new Date(`${startIso}T12:00:00.000Z`);
  const end = new Date(`${endIso}T12:00:00.000Z`);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start > end) return out;
  const cur = new Date(start);
  while (cur <= end) {
    out.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

export function initialGapRecoveryState(input: {
  requiredAnchors: readonly string[];
  canonicalRevision: number | null;
}): GapRecoveryState {
  return {
    recovery_id: SEC_GAP_RECOVERY_ID,
    stream_key: "issuer_direct_latest_filings",
    coverage_start: SEC_GAP_COVERAGE_START,
    coverage_end: SEC_GAP_COVERAGE_END,
    next_partition_date: SEC_GAP_COVERAGE_START,
    status: "pending",
    canonical_checkpoint_revision: input.canonicalRevision,
    historical_anchor_accessions: [...input.requiredAnchors],
    required_anchor_accessions: [...input.requiredAnchors],
    anchors_recovered: [],
    anchors_missing: [],
    partitions_completed: [],
    rows_inserted: 0,
    last_error: null,
    reconciliation_status: "unreconciled",
    fresh_anchor_accessions: [],
    reconciled_at: null,
  };
}

export function recoveryBlocksRecurringIngestion(state: GapRecoveryState | null): boolean {
  if (!state) return false;
  if (state.status === "pending" || state.status === "running" || state.status === "failed" || state.status === "paused") {
    return true;
  }
  if (state.status === "completed" && state.reconciliation_status !== "reconciled") {
    return true;
  }
  return false;
}

/** SEC daily index for UTC date D is not final until the next calendar day. */
export function latestFinalizedDailyIndexDate(nowMs: number): string {
  const d = new Date(nowMs);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function isWeekendUtc(isoDate: string): boolean {
  const day = new Date(`${isoDate}T12:00:00.000Z`).getUTCDay();
  return day === 0 || day === 6;
}

export const SEC_GAP_RECOVERY_MODES = [
  "dry_run",
  "write",
  "reconcile_checkpoint",
  "extend_coverage",
  "status",
] as const;

export type SecGapRecoveryMode = (typeof SEC_GAP_RECOVERY_MODES)[number];

export function parseSecGapRecoveryMode(raw: unknown): SecGapRecoveryMode | null {
  if (typeof raw !== "string") return null;
  const mode = raw.trim() as SecGapRecoveryMode;
  return SEC_GAP_RECOVERY_MODES.includes(mode) ? mode : null;
}

export function isRealCalendarDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [year, month, day] = iso.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day;
}

export function validateRecoveryPartitionDate(
  partitionDate: string,
  state: Pick<GapRecoveryState, "coverage_start" | "coverage_end">,
): boolean {
  return isRealCalendarDate(partitionDate) &&
    isRealCalendarDate(state.coverage_start) &&
    isRealCalendarDate(state.coverage_end) &&
    partitionDate >= state.coverage_start &&
    partitionDate <= state.coverage_end;
}

export function accountHistoricalAnchors(input: {
  historical: readonly string[];
  recovered: readonly string[];
  present: ReadonlySet<string>;
  accounted: readonly string[];
}): { recovered: string[]; missing: string[] } | { error: "ANCHOR_NOT_HISTORICAL" } {
  const historical = new Set(input.historical);
  for (const accession of input.accounted) {
    if (input.historical.length > 0 && !historical.has(accession)) return { error: "ANCHOR_NOT_HISTORICAL" };
  }
  const recovered = new Set(input.recovered.filter((accession) => historical.has(accession)));
  for (const accession of input.accounted) if (historical.has(accession)) recovered.add(accession);
  for (const accession of input.present) if (historical.has(accession)) recovered.add(accession);
  return {
    recovered: [...recovered],
    missing: input.historical.filter((accession) => !recovered.has(accession)),
  };
}

export function validatePersistedGapRecovery(state: GapRecoveryState): string | null {
  if (state.recovery_id !== SEC_GAP_RECOVERY_ID) return "RECOVERY_ID";
  if (state.stream_key !== "issuer_direct_latest_filings") return "STREAM";
  if (!isRealCalendarDate(state.coverage_start) || !isRealCalendarDate(state.coverage_end)) return "COVERAGE_DATE";
  if (state.coverage_end < state.coverage_start) return "COVERAGE_ORDER";
  if (!isRealCalendarDate(state.next_partition_date)) return "NEXT_DATE";
  if (!["pending", "running", "paused", "completed", "failed"].includes(state.status)) return "STATUS";
  if (state.canonical_checkpoint_revision !== null &&
    (!Number.isInteger(state.canonical_checkpoint_revision) || state.canonical_checkpoint_revision < 0)) {
    return "REVISION";
  }
  const dates = new Set(listRecoveryPartitionDates(state.coverage_start, state.coverage_end));
  const seen = new Set<string>();
  for (const part of state.partitions_completed) {
    if (!dates.has(part) || seen.has(part)) return "PARTITION_DATES";
    seen.add(part);
  }
  if (state.reconciliation_status === "reconciled" && state.fresh_anchor_accessions.length < 1) {
    return "RECONCILE_ANCHORS";
  }
  if (state.reconciliation_status !== "reconciled" && state.reconciliation_status !== "unreconciled") {
    return "RECONCILE_STATUS";
  }
  return null;
}

export function recoveryLeaseActive(
  leaseHolder: string | null,
  leaseExpiresAt: string | null,
  nowMs: number,
): boolean {
  if (!leaseHolder || !leaseExpiresAt) return false;
  const exp = Date.parse(leaseExpiresAt);
  return Number.isFinite(exp) && exp > nowMs;
}

export function nextMissingPartitionDate(
  state: Pick<GapRecoveryState, "coverage_start" | "coverage_end" | "partitions_completed">,
): string | null {
  const dates = listRecoveryPartitionDates(state.coverage_start, state.coverage_end);
  return dates.find((d) => !state.partitions_completed.includes(d)) ?? null;
}

/** Monotonic coverage end. Does not mark new dates complete. */
export function extendRecoveryCoverageEnd(
  state: GapRecoveryState,
  proposedEnd: string,
  nowMs: number,
): { ok: true; state: GapRecoveryState } | { ok: false; error: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(proposedEnd)) return { ok: false, error: "INVALID_COVERAGE_END" };
  if (proposedEnd <= state.coverage_end) return { ok: false, error: "COVERAGE_NOT_EXTENDED" };
  const finalized = latestFinalizedDailyIndexDate(nowMs);
  if (proposedEnd > finalized) return { ok: false, error: "COVERAGE_END_NOT_FINALIZED" };
  return { ok: true, state: { ...state, coverage_end: proposedEnd } };
}

export function recordPartitionComplete(
  state: GapRecoveryState,
  partitionDate: string,
  rowsInserted: number,
  recoveredAnchors: readonly string[],
): GapRecoveryState {
  if (state.partitions_completed.includes(partitionDate)) return state;
  const partitions = [...state.partitions_completed, partitionDate];
  const dates = listRecoveryPartitionDates(state.coverage_start, state.coverage_end);
  const idx = dates.indexOf(partitionDate);
  const next = idx >= 0 && idx < dates.length - 1 ? dates[idx + 1]! : partitionDate;
  const allDone = partitions.length >= dates.length;
  const anchors = new Set(state.anchors_recovered);
  for (const a of recoveredAnchors) anchors.add(a);
  const required = new Set(
    state.historical_anchor_accessions.length > 0
      ? state.historical_anchor_accessions
      : state.required_anchor_accessions,
  );
  const anchorsRecovered = [...anchors];
  const anchorsMissing = [...required].filter((a) => !anchors.has(a));
  return {
    ...state,
    partitions_completed: partitions,
    next_partition_date: allDone ? state.coverage_end : next,
    status: allDone ? "completed" : "running",
    rows_inserted: state.rows_inserted + Math.max(0, rowsInserted),
    anchors_recovered: anchorsRecovered,
    anchors_missing: anchorsMissing,
    last_error: null,
  };
}

/** EDGAR daily index base URL (owner recovery partition fetch — not Latest Filings paging). */
export function edgarDailyIndexUrl(partitionDate: string): string {
  const [y, m, d] = partitionDate.split("-");
  const quarter = Math.floor((Number(m) - 1) / 3) + 1;
  return `https://www.sec.gov/Archives/edgar/daily-index/${y}/QTR${quarter}/master.${y}${m}${d}.idx`;
}