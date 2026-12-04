import {
  pageContainsAnyAnchor,
  uniqueAccessionsInOrder,
} from "./checkpoint.ts";
import { buildLatestFilingsAtomUrl, parseLatestFilingsAtom, type SecFetchResult } from "./ingest.ts";
import type { GapRecoveryState } from "./gap-recovery.ts";
import { listRecoveryPartitionDates } from "./gap-recovery.ts";

export type ReconcileCheckpointInput = {
  state: GapRecoveryState;
  historicalAnchorsPresent: ReadonlySet<string>;
  gapWindowAccessions: ReadonlySet<string>;
  fetchSec: (url: string) => Promise<SecFetchResult>;
};

export type ReconcileCheckpointPlan = {
  fresh_anchors: string[];
  overlap_accessions: string[];
  historical_still_missing: string[];
  head_updated_at: string | null;
};

export function historicalAnchorsStillMissing(
  historical: readonly string[],
  present: ReadonlySet<string>,
  recovered: readonly string[],
): string[] {
  const recoveredSet = new Set(recovered);
  return historical.filter((a) => !present.has(a) && !recoveredSet.has(a));
}

export function partitionsCoverageComplete(
  state: Pick<GapRecoveryState, "coverage_start" | "coverage_end" | "partitions_completed">,
): boolean {
  const dates = listRecoveryPartitionDates(state.coverage_start, state.coverage_end);
  const done = new Set(state.partitions_completed);
  return dates.every((d) => done.has(d));
}

export async function planCheckpointReconcile(
  input: ReconcileCheckpointInput,
): Promise<
  | { ok: true; plan: ReconcileCheckpointPlan }
  | { ok: false; error: string }
> {
  const historical = input.state.historical_anchor_accessions.length > 0
    ? input.state.historical_anchor_accessions
    : input.state.required_anchor_accessions;
  const missing = historicalAnchorsStillMissing(
    historical,
    input.historicalAnchorsPresent,
    input.state.anchors_recovered,
  );
  if (missing.length > 0) {
    return { ok: false, error: "HISTORICAL_ANCHORS_UNACCOUNTED" };
  }
  if (!partitionsCoverageComplete(input.state)) {
    return { ok: false, error: "PARTITION_COVERAGE_INCOMPLETE" };
  }

  const atomUrl = buildLatestFilingsAtomUrl(0);
  const atomRes = await input.fetchSec(atomUrl);
  if (!atomRes.ok) {
    return { ok: false, error: atomRes.reason ?? "LATEST_FILINGS_UNAVAILABLE" };
  }
  const entries = parseLatestFilingsAtom(atomRes.text);
  const fresh = uniqueAccessionsInOrder(entries);
  if (fresh.length < 1) {
    return { ok: false, error: "FRESH_ANCHORS_EMPTY" };
  }
  const overlapBag = new Set([...input.gapWindowAccessions, ...input.state.anchors_recovered]);
  const overlap = fresh.filter((a) => overlapBag.has(a));
  if (overlap.length < 1) {
    return { ok: false, error: "RECOVERED_FEED_OVERLAP_MISSING" };
  }
  if (!pageContainsAnyAnchor(fresh, overlap)) {
    return { ok: false, error: "RECOVERED_FEED_OVERLAP_MISSING" };
  }
  const headUpdated = entries.find((e) => e.accepted_at)?.accepted_at ?? null;
  return {
    ok: true,
    plan: {
      fresh_anchors: fresh,
      overlap_accessions: overlap,
      historical_still_missing: [],
      head_updated_at: headUpdated,
    },
  };
}

/** Ordinary ingestion dry-run can locate reconciled anchors on page 0. */
export function postReconcileIngestionWouldReachAnchors(
  freshAnchors: readonly string[],
  walkPage0Accessions: readonly string[],
): boolean {
  return pageContainsAnyAnchor(walkPage0Accessions, freshAnchors);
}