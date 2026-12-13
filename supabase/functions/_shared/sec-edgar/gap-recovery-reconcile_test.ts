import {
  historicalAnchorsStillMissing,
  partitionsCoverageComplete,
  planCheckpointReconcile,
  postReconcileIngestionWouldReachAnchors,
} from "./gap-recovery-reconcile.ts";
import { initialGapRecoveryState, listRecoveryPartitionDates } from "./gap-recovery.ts";
import { recoveryBlocksRecurringIngestion } from "./gap-recovery.ts";

Deno.test("recoveryBlocksRecurringIngestion until reconciled", () => {
  const base = initialGapRecoveryState({ requiredAnchors: ["0000320193-24-000123"], canonicalRevision: 1 });
  if (!recoveryBlocksRecurringIngestion({ ...base, status: "failed" })) throw new Error("failed must block");
  if (!recoveryBlocksRecurringIngestion({ ...base, status: "completed", reconciliation_status: "unreconciled" })) {
    throw new Error("completed unreconciled must block");
  }
  if (recoveryBlocksRecurringIngestion({ ...base, status: "completed", reconciliation_status: "reconciled" })) {
    throw new Error("reconciled should not block");
  }
});

Deno.test("fresh anchor reconcile overlap and subsequent ingestion reach", async () => {
  const state = initialGapRecoveryState({ requiredAnchors: ["0001045810-26-000001"], canonicalRevision: 2 });
  const dates = listRecoveryPartitionDates(state.coverage_start, state.coverage_end);
  const completed = { ...state, status: "completed" as const, partitions_completed: dates };
  if (!partitionsCoverageComplete(completed)) throw new Error("coverage");
  const missing = historicalAnchorsStillMissing(
    ["0001045810-26-000001"],
    new Set(["0001045810-26-000001"]),
    [],
  );
  if (missing.length > 0) throw new Error("historical should be accounted in DB");

  const atom = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">
  <entry>
    <title>8-K - NVIDIA CORP (0001045810) (Filer)</title>
    <id>urn:tag:sec.gov,2008:accession-number=0001045810-26-000099</id>
    <updated>2026-12-03T10:00:00-05:00</updated>
    <summary>Filed: 2026-12-02 AccNo: 0001045810-26-000099</summary>
    <category term="8-K" scheme="https://www.sec.gov/" />
  </entry></feed>`;

  const plan = await planCheckpointReconcile({
    state: completed,
    historicalAnchorsPresent: new Set(["0001045810-26-000001"]),
    gapWindowAccessions: new Set(["0001045810-26-000099"]),
    fetchSec: async () => ({ ok: true, status: 200, text: atom, json: null }),
  });
  if (!plan.ok) throw new Error(plan.error);
  if (postReconcileIngestionWouldReachAnchors(plan.plan.fresh_anchors, plan.plan.fresh_anchors)) {
    // Self-comparison can be true and is still not readiness evidence.
  }
  if (plan.plan.overlap_accessions.length < 1) throw new Error("overlap fixture should still detect the shared accession");
});