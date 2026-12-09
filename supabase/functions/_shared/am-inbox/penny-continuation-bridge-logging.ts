import type { PennyContinuationCaptureSummary } from "./capture-penny-continuation-from-v22.ts";

export function shouldLogPennyContinuationCaptureSummary(
  summary: PennyContinuationCaptureSummary,
): boolean {
  if (!summary.enabled) return false;
  if (summary.persist_transport_failures > 0) return true;
  if (summary.persist_rejected > 0) return true;
  if (summary.persist_applied > 0) return true;
  if (summary.revocations_applied > 0) return true;
  if (summary.stop_reason === "integration_rejected") return true;
  if (summary.stop_reason === "persist_rejected") return true;
  if (summary.stop_reason === "no_qualified_handoffs") return true;
  if (summary.publisher_evidence_limitation !== "none") return true;
  return false;
}

export function pennyContinuationBridgeLogFields(
  summary: PennyContinuationCaptureSummary,
): Record<string, string | number | boolean | null> {
  return {
    enabled: summary.enabled,
    attempted: summary.attempted,
    penny_candidates: summary.penny_candidates,
    upsert_rows: summary.upsert_rows,
    persist_applied: summary.persist_applied,
    persist_already_current: summary.persist_already_current,
    persist_rejected: summary.persist_rejected,
    persist_transport_failures: summary.persist_transport_failures,
    publisher_evidence_limitation: summary.publisher_evidence_limitation,
    stop_reason: summary.stop_reason,
    revocations_applied: summary.revocations_applied,
    expired_stale_rows: summary.expired_stale_rows,
    delivery_policy: summary.delivery_policy ?? null,
    adapter_reason: summary.adapter_reason ?? null,
  };
}