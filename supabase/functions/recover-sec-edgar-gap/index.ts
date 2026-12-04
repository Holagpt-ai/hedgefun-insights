/**
 * Bounded SEC checkpoint-gap recovery — one partition per authorized invoke.
 */
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { parseSecGapRecoveryMode } from "../_shared/sec-edgar/gap-recovery.ts";
import {
  buildGapRecoverySecFetch,
  runSecGapRecoveryPartition,
} from "../_shared/sec-edgar/gap-recovery-runner.ts";
import { isSecEdgarWriteEnabled } from "../_shared/sec-edgar/activation.ts";
import { emptySecSummary } from "../_shared/sec-edgar/ingest.ts";
import { bootstrapGapRecoveryRowIfMissing, createGapRecoveryStore } from "./store.ts";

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
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "METHOD_NOT_ALLOWED" }), { status: 405, headers: cors });
  }

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const mode = parseSecGapRecoveryMode(body.mode);
  if (!mode) {
    return new Response(JSON.stringify({ error: "UNSUPPORTED_MODE" }), {
      status: 400,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const partitionDate = typeof body.partition_date === "string" ? body.partition_date.trim() : "";
  const authorize = body.authorize_checkpoint_advance === true;

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRole = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const userAgent = Deno.env.get("SEC_EDGAR_USER_AGENT") ?? "";
  if (!supabaseUrl || !serviceRole || !userAgent.trim()) {
    return new Response(JSON.stringify({ error: "VALIDATION_ERROR" }), {
      status: 500,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(supabaseUrl, serviceRole, { auth: { persistSession: false } });
  await bootstrapGapRecoveryRowIfMissing(supabase);
  const store = createGapRecoveryStore(supabase);
  const summary = emptySecSummary();
  const secFetch = buildGapRecoverySecFetch(userAgent, summary);
  const runId = crypto.randomUUID();

  const result = await runSecGapRecoveryPartition(
    {
      store,
      secUserAgent: userAgent,
      secFetch,
      nowIso: () => new Date().toISOString(),
      nowMs: () => Date.now(),
      runId,
      writeEnabled: isSecEdgarWriteEnabled(Deno.env.get("SEC_EDGAR_WRITE_ENABLED")),
    },
    mode,
    mode === "status" ? "" : partitionDate,
    authorize,
  );

  if (!result.ok) {
    return new Response(JSON.stringify({ error: result.error }), {
      status: result.status,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
  return new Response(JSON.stringify(result.body), {
    status: 200,
    headers: { ...cors, "Content-Type": "application/json" },
  });
});