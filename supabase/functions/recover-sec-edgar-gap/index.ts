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
import { prepareMassiveCutover } from "../_shared/sec-edgar/massive-cutover.ts";
import { createGapRecoveryStore } from "./store.ts";
import { resolveRecoverSecGapEnv } from "./config.ts";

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
  if (!mode && body.mode !== "massive_cutover" && body.mode !== "massive_cutover_preflight") {
    return new Response(JSON.stringify({ error: "UNSUPPORTED_MODE" }), {
      status: 400,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const partitionDate = typeof body.partition_date === "string" ? body.partition_date.trim() : "";
  const authorize = body.authorize_checkpoint_advance === true;

  const resolved = resolveRecoverSecGapEnv((key) => Deno.env.get(key));
  if (!resolved.ok) {
    return new Response(JSON.stringify(resolved.body), {
      status: resolved.status,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
  const { supabaseUrl, serviceRole, secUserAgent: userAgent } = resolved.env;

  const supabase = createClient(supabaseUrl, serviceRole, { auth: { persistSession: false } });
  const store = createGapRecoveryStore(supabase);
  const summary = emptySecSummary();
  const secFetch = buildGapRecoverySecFetch(userAgent, summary);
  if (body.mode === "massive_cutover" || body.mode === "massive_cutover_preflight") {
    const reply = (status: number, value: unknown) => new Response(JSON.stringify(value), {
      status, headers: { ...cors, "Content-Type": "application/json" },
    });
    const activate = body.mode === "massive_cutover";
    if (activate && (!authorize || !isSecEdgarWriteEnabled(Deno.env.get("SEC_EDGAR_WRITE_ENABLED")) ||
      Deno.env.get("SEC_EDGAR_FEED_PROVIDER")?.trim() !== "massive")) {
      return reply(409, { error: "MASSIVE_CUTOVER_NOT_ENABLED" });
    }
    const recovery = await store.lookup();
    if (recovery.status !== "found" || recovery.state.status !== "completed" ||
      recovery.state.canonical_checkpoint_revision !== 15 ||
      recovery.state.reconciliation_status !== "unreconciled") {
      return reply(409, { error: "RECOVERY_CHECKPOINT_UNAVAILABLE" });
    }
    const boundary = recovery.state.coverage_end;
    const prepared = await prepareMassiveCutover({
      boundary, now: new Date(), apiKey: Deno.env.get("POLYGON_API_KEY"), secFetch, fetchFn: fetch,
    });
    if (!prepared.ok) {
      const status = "provider_status" in prepared ? prepared.provider_status : null;
      return reply(status === 403 || status === 429 ? status : 409, prepared);
    }
    const { data, error } = await supabase.rpc("cutover_sec_edgar_massive_v1", {
      p_boundary: boundary, p_issuer_universe: prepared.issuerUniverse,
      p_official_pairs: prepared.officialPairs, p_days: prepared.days, p_activate: activate,
    });
    if (error || !data) return reply(409, { error: "MASSIVE_CUTOVER_REJECTED", detail: error?.message });
    return reply(200, data);
  }
  if (!mode) return new Response(null, { status: 400, headers: cors });

  const runId = crypto.randomUUID();

  const result = await runSecGapRecoveryPartition(
    {
      store,
      secUserAgent: userAgent,
      secFetch,
      requestSummary: summary,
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
    return new Response(JSON.stringify({ error: result.error, ...(result.details ? { details: result.details } : {}) }), {
      status: result.status,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
  return new Response(JSON.stringify(result.body), {
    status: 200,
    headers: { ...cors, "Content-Type": "application/json" },
  });
});