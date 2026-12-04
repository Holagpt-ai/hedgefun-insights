/**
 * Bounded verified free-float cache warming (scanner symbols, not user page views).
 * Bearer SYNC_SECRET. Does not run on screener publish path.
 */
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { fetchMassive } from "../_shared/market-data/massive-fetch.ts";
import type { FloatStoreDb } from "../_shared/market-data/symbol-free-float-store.ts";
import {
  symbolsMissingFloatCache,
  warmVerifiedFreeFloatBatch,
} from "../_shared/market-data/warm-free-float-batch.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const MAX_BATCH = 40;
const DEFAULT_BATCH = 20;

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

  let body: { symbols?: string[]; limit?: number; source?: string } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const limit = Math.min(
    MAX_BATCH,
    Math.max(1, Number.isFinite(body.limit) ? Math.floor(body.limit!) : DEFAULT_BATCH),
  );

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
  const db = supabase as unknown as FloatStoreDb;

  let candidates: string[] = Array.isArray(body.symbols)
    ? body.symbols.filter((s): s is string => typeof s === "string")
    : [];

  if (candidates.length === 0 || body.source === "screener_feed") {
    const { data: feedRows, error: feedErr } = await supabase
      .from("screener_results")
      .select("symbol")
      .not("symbol", "is", null)
      .limit(500);
    if (feedErr) {
      return new Response(JSON.stringify({ error: "DATABASE_ERROR" }), {
        status: 500,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }
    candidates = (feedRows ?? []).map((r) => String((r as { symbol: string }).symbol));
  }

  const normalized = [...new Set(candidates.map((s) => s.trim().toUpperCase()).filter(Boolean))];
  const { data: cachedRows } = await supabase
    .from("symbol_free_float_observations")
    .select("symbol")
    .in("symbol", normalized.slice(0, 500));
  const cached = new Set((cachedRows ?? []).map((r) => String((r as { symbol: string }).symbol)));
  const toWarm = symbolsMissingFloatCache(normalized, cached, limit);

  const observedAt = new Date().toISOString();
  const result = await warmVerifiedFreeFloatBatch({
    symbols: toWarm,
    limit,
    db,
    observedAtIso: observedAt,
    fetchFloat: async (ticker) => {
      const apiKey = Deno.env.get("POLYGON_API_KEY") ?? "";
      const url =
        `https://api.polygon.io/stocks/vX/float?ticker=${encodeURIComponent(ticker)}&apiKey=${apiKey}`;
      const res = await fetchMassive(url);
      if (res.kind !== "response") {
        return { ok: false, status: 429, json: null };
      }
      const response = res.response;
      const json = response.ok ? await response.json().catch(() => null) : null;
      return { ok: response.ok, status: response.status, json };
    },
  });

  return new Response(
    JSON.stringify({
      ...result,
      candidates_scanned: normalized.length,
      cache_misses_selected: toWarm.length,
      mode: body.symbols?.length ? "explicit_symbols" : "screener_feed",
    }),
    { status: 200, headers: { ...cors, "Content-Type": "application/json" } },
  );
});