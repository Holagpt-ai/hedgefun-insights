import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  edgarDailyIndexUrl,
  initialGapRecoveryState,
  listRecoveryPartitionDates,
  recordPartitionComplete,
  recoveryBlocksRecurringIngestion,
  SEC_GAP_COVERAGE_END,
  SEC_GAP_COVERAGE_START,
} from "./gap-recovery.ts";

Deno.test("gap recovery partition dates cover Oct26-Dec3 inclusive", () => {
  const dates = listRecoveryPartitionDates(SEC_GAP_COVERAGE_START, SEC_GAP_COVERAGE_END);
  assertEquals(dates[0], "2026-10-26");
  assertEquals(dates.at(-1), "2026-12-03");
  assertEquals(dates.length >= 38, true);
});

Deno.test("recovery blocks recurring ingestion while pending running failed paused or unreconciled", () => {
  const base = initialGapRecoveryState({ requiredAnchors: ["0001193125-26-000001"], canonicalRevision: 4 });
  assertEquals(recoveryBlocksRecurringIngestion({ ...base, status: "pending" }), true);
  assertEquals(recoveryBlocksRecurringIngestion({ ...base, status: "running" }), true);
  assertEquals(recoveryBlocksRecurringIngestion({ ...base, status: "failed" }), true);
  assertEquals(recoveryBlocksRecurringIngestion({ ...base, status: "paused" }), true);
  assertEquals(recoveryBlocksRecurringIngestion({ ...base, status: "completed", reconciliation_status: "unreconciled" }), true);
  assertEquals(recoveryBlocksRecurringIngestion({ ...base, status: "completed", reconciliation_status: "reconciled" }), false);
});

Deno.test("partition completion accumulates anchors without clearing canonical revision", () => {
  let state = initialGapRecoveryState({
    requiredAnchors: ["0001193125-26-000001", "0001193125-26-000002"],
    canonicalRevision: 9,
  });
  state = { ...state, status: "running" };
  state = recordPartitionComplete(state, SEC_GAP_COVERAGE_START, 3, ["0001193125-26-000001"]);
  assertEquals(state.canonical_checkpoint_revision, 9);
  assertEquals(state.rows_inserted, 3);
  assertEquals(state.anchors_recovered.includes("0001193125-26-000001"), true);
});

Deno.test("daily index URL uses SEC quarter layout", () => {
  assertEquals(
    edgarDailyIndexUrl("2026-11-15"),
    "https://www.sec.gov/Archives/edgar/daily-index/2026/QTR4/master.20261115.idx",
  );
});