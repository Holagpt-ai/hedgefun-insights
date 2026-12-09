import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  pennyContinuationBridgeLogFields,
  shouldLogPennyContinuationCaptureSummary,
} from "./penny-continuation-bridge-logging.ts";
import type { PennyContinuationCaptureSummary } from "./capture-penny-continuation-from-v22.ts";

function summary(
  partial: Partial<PennyContinuationCaptureSummary>,
): PennyContinuationCaptureSummary {
  return {
    enabled: true,
    attempted: true,
    penny_candidates: 1,
    upsert_rows: 1,
    persist_applied: 0,
    persist_already_current: 1,
    persist_rejected: 0,
    persist_transport_failures: 0,
    revocations_attempted: 0,
    revocations_applied: 0,
    expired_stale_rows: 0,
    publisher_evidence_limitation: "none",
    stop_reason: "persisted",
    ...partial,
  };
}

Deno.test("penny bridge logging skips unchanged idempotent persist", () => {
  assertEquals(shouldLogPennyContinuationCaptureSummary(summary({
    persist_applied: 0,
    persist_already_current: 2,
    stop_reason: "persisted",
  })), false);
});

Deno.test("penny bridge logging emits on applied persist and failures", () => {
  assertEquals(shouldLogPennyContinuationCaptureSummary(summary({ persist_applied: 1 })), true);
  assertEquals(
    shouldLogPennyContinuationCaptureSummary(summary({ persist_transport_failures: 1 })),
    true,
  );
});

Deno.test("penny bridge logging fields include summary contract", () => {
  const fields = pennyContinuationBridgeLogFields(summary({ persist_applied: 2 }));
  assertEquals(fields.persist_applied, 2);
  assertEquals(fields.stop_reason, "persisted");
});