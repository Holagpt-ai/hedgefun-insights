import { parseLoadedCheckpoint } from "../_shared/sec-edgar/checkpoint.ts";
import { createGapRecoveryStore } from "./store.ts";

Deno.test("reconcile RPC argument names match the SQL signature", async () => {
  const calls: Array<{ name: string; args: Record<string, unknown> }> = [];
  const supabase = {
    rpc(name: string, args: Record<string, unknown>) {
      calls.push({ name, args });
      return Promise.resolve({ data: "ok", error: null });
    },
  };
  const store = createGapRecoveryStore(supabase as never);
  if (!store.reconcileCheckpointAtomic) throw new Error("reconcile RPC is not wired");
  const result = await store.reconcileCheckpointAtomic({
    leaseHolder: "worker-a",
    expectedRevision: 15,
    freshAnchors: ["0000320193-26-000001"],
    observedAt: "2026-12-12T18:00:00.000Z",
    headUpdatedAt: "2026-12-12T17:00:00.000Z",
    writeAuthorized: true,
    independentBoundaryReached: true,
  });
  if (result !== "ok") throw new Error(result);
  const sql = Deno.readTextFileSync("supabase/migrations/20261212220000_r12_sec_gap_recovery_integrity_v1.sql");
  const migration = Deno.readTextFileSync("supabase/migrations/20261224150000_sec_reconcile_prevalidated_checkpoint.sql");
  const signature = migration.match(/FUNCTION public\.reconcile_sec_edgar_gap_checkpoint_v2\(([\s\S]*?)\)\s*RETURNS text/);
  if (!signature) throw new Error("reconcile signature missing");
  const params = [...signature[1].matchAll(/\bp_[a-z0-9_]+/g)].map((match) => match[0]);
  const sent = Object.keys(calls[0].args);
  if (calls[0].name !== "reconcile_sec_edgar_gap_checkpoint_v2") throw new Error(calls[0].name);
  if (sent.join(",") !== params.join(",")) {
    throw new Error(`PostgREST args ${sent.join(",")} do not match SQL ${params.join(",")}`);
  }
  if (!sql.includes("anchor_observed_at = p_observed_at")) throw new Error("checkpoint write must use anchor_observed_at");
  if (/(?<![a-z_])observed_at = p_observed_at/.test(sql)) throw new Error("reconciliation must not write a duplicate observed_at column");
});

Deno.test("reconciled checkpoint row passes the existing parser and keeps last_success_at", () => {
  const originalSuccess = "2026-10-26T16:00:00.000Z";
  const parsed = parseLoadedCheckpoint({
    stream_key: "issuer_direct_latest_filings",
    anchor_accessions: ["0000320193-26-000001"],
    revision: 16,
    anchor_observed_at: "2026-12-12T18:00:00.000Z",
    last_success_at: originalSuccess,
    head_updated_at: "2026-12-12T17:00:00.000Z",
    pages_fetched: 1,
  });
  if (!parsed.ok) throw new Error("reconciled checkpoint was rejected by the parser");
  if (parsed.checkpoint.last_success_at !== originalSuccess) throw new Error("last_success_at changed");
  if (parsed.checkpoint.anchor_observed_at !== "2026-12-12T18:00:00.000Z") {
    throw new Error("anchor_observed_at was not the bridge observation");
  }
});
