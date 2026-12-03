/**
 * Owner-only bounded SEC checkpoint-gap recovery (one partition per invoke).
 * Does not advance canonical checkpoint; ingestion remains paused until reconcile.
 */
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import {
  edgarDailyIndexUrl,
  initialGapRecoveryState,
  recordPartitionComplete,
  SEC_GAP_COVERAGE_START,
  SEC_GAP_RECOVERY_ID,
  type GapRecoveryState,
} from "../_shared/sec-edgar/gap-recovery.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const syncSecret = Deno.env.get("SYNC_SECRET");
  const auth = req.headers.get("Authorization") ?? "";
  if (!syncSecret || auth !== `Bearer ${syncSecret}`) {
    return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: cors });
  }

  let body: { mode?: string; partition_date?: string } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const mode = body.mode === "dry_run" ? "dry_run" : "plan";
  const partition = body.partition_date?.trim() ?? SEC_GAP_COVERAGE_START;

  const state: GapRecoveryState = initialGapRecoveryState({
    requiredAnchors: [],
    canonicalRevision: null,
  });
  const url = edgarDailyIndexUrl(partition);
  const preview = {
    recovery_id: SEC_GAP_RECOVERY_ID,
    mode,
    partition_date: partition,
    daily_index_url: url,
    status: state.status,
    message: mode === "plan"
      ? "Recovery plan only — no SEC fetch or DB write. Owner runs bounded partitions with write authorization."
      : "Dry run records partition intent only; implement fetch/insert in Lovable deploy.",
  };
  if (mode === "dry_run") {
    const next = recordPartitionComplete(state, partition, 0, []);
    preview.status = next.status;
  }
  return new Response(JSON.stringify(preview), {
    status: 200,
    headers: { ...cors, "Content-Type": "application/json" },
  });
});