import { PENNY_CONTINUATION_HANDOFF_UPSERT_RPC } from "../_shared/config/penny-continuation-persistence.config.ts";
import type { PennyContinuationHandoffUpsertRow } from "../_shared/am-inbox/penny-continuation-workflow-persistence-types.ts";

export async function persistPennyContinuationHandoffRows(
  rows: readonly PennyContinuationHandoffUpsertRow[],
  rpc: (name: string, args: Record<string, unknown>) => Promise<Response>,
): Promise<number> {
  let ok = 0;
  for (const row of rows) {
    const res = await rpc(PENNY_CONTINUATION_HANDOFF_UPSERT_RPC, { p_row: row });
    if (res.status >= 200 && res.status < 300) ok += 1;
  }
  return ok;
}