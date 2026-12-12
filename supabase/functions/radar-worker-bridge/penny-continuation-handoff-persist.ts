import { PENNY_CONTINUATION_HANDOFF_UPSERT_RPC } from "../_shared/config/penny-continuation-persistence.config.ts";
import type { PennyContinuationHandoffUpsertRow } from "../_shared/am-inbox/penny-continuation-workflow-persistence-types.ts";
import { classifyPennyHandoffUpsertRpcBody } from "../_shared/am-inbox/penny-continuation-handoff-persist-parse.ts";
import type { PennyHandoffPersistSummary } from "../_shared/am-inbox/penny-continuation-handoff-persist-types.ts";

export type {
  PennyHandoffPersistSummary,
  PennyHandoffUpsertRowOutcome,
  PennyHandoffUpsertRpcReason,
} from "../_shared/am-inbox/penny-continuation-handoff-persist-types.ts";

export { classifyPennyHandoffUpsertRpcBody } from "../_shared/am-inbox/penny-continuation-handoff-persist-parse.ts";

export async function persistPennyContinuationHandoffRows(
  rows: readonly PennyContinuationHandoffUpsertRow[],
  rpc: (name: string, args: Record<string, unknown>) => Promise<Response>,
): Promise<PennyHandoffPersistSummary> {
  const summary: PennyHandoffPersistSummary = {
    attempted: rows.length,
    applied: 0,
    inserted: 0,
    updated: 0,
    already_current: 0,
    rejected: 0,
    transport_failures: 0,
    outcomes: [],
  };

  for (const row of rows) {
    const res = await rpc(PENNY_CONTINUATION_HANDOFF_UPSERT_RPC, { p_row: row });
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    const outcome = classifyPennyHandoffUpsertRpcBody(res.status, body);
    summary.outcomes.push(outcome);

    if (outcome.status === "applied") {
      summary.applied += 1;
      if (outcome.reason === "inserted") summary.inserted += 1;
      else summary.updated += 1;
      continue;
    }
    if (outcome.status === "transport_failure") {
      summary.transport_failures += 1;
      continue;
    }
    if (outcome.reason === "already_current") summary.already_current += 1;
    else summary.rejected += 1;
  }

  return summary;
}

export function pennyHandoffPersistAppliedCount(summary: PennyHandoffPersistSummary): number {
  return summary.applied;
}