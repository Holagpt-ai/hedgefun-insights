import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  extendRecoveryCoverageEnd,
  initialGapRecoveryState,
  nextMissingPartitionDate,
  recordPartitionComplete,
  SEC_GAP_ORIGINAL_PARTITION_COUNT,
  listRecoveryPartitionDates,
  SEC_GAP_COVERAGE_END,
  SEC_GAP_COVERAGE_START,
} from "./gap-recovery.ts";

Deno.test("original window remains 39 dates and next missing starts at coverage start", () => {
  const state = initialGapRecoveryState({ requiredAnchors: ["acc-1"], canonicalRevision: 15 });
  const dates = listRecoveryPartitionDates(SEC_GAP_COVERAGE_START, SEC_GAP_COVERAGE_END);
  assertEquals(dates.length, SEC_GAP_ORIGINAL_PARTITION_COUNT);
  assertEquals(nextMissingPartitionDate(state), "2026-10-26");
});

Deno.test("completed partition replay does not increment rows", () => {
  const base = initialGapRecoveryState({ requiredAnchors: [], canonicalRevision: 15 });
  const once = recordPartitionComplete(base, "2026-10-26", 224, ["acc-1"]);
  const twice = recordPartitionComplete(once, "2026-10-26", 224, ["acc-1"]);
  assertEquals(twice.rows_inserted, 224);
  assertEquals(twice.partitions_completed.length, 1);
  assertEquals(nextMissingPartitionDate(twice), "2026-10-27");
});

Deno.test("coverage extension is monotonic and rejects unfinalized ends", () => {
  const state = initialGapRecoveryState({ requiredAnchors: [], canonicalRevision: 15 });
  const now = Date.parse("2026-12-12T12:00:00.000Z");
  const shrink = extendRecoveryCoverageEnd(state, "2026-12-01", now);
  assertEquals(shrink.ok, false);
  const ok = extendRecoveryCoverageEnd(state, "2026-12-11", now);
  assertEquals(ok.ok, true);
  if (ok.ok) {
    assertEquals(ok.state.coverage_start, "2026-10-26");
    assertEquals(ok.state.partitions_completed.length, 0);
    assertEquals(ok.state.coverage_end, "2026-12-11");
  }
  const future = extendRecoveryCoverageEnd(state, "2026-12-12", now);
  assertEquals(future.ok, false);
});
