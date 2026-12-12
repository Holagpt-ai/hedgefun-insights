/**
 * Post-R10 operational fallback: fail closed without mutating alert rows or fabricating triggers.
 * Deploy only when evaluate-user-price-alerts cannot run safely (e.g. RPC missing after partial rollout).
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  return new Response(
    JSON.stringify({
      ok: false,
      completeness: "failed",
      evaluated: 0,
      triggered: 0,
      failed: 0,
      deferred: 0,
      code: "evaluation_unavailable",
      message: "Price alert evaluation is temporarily unavailable. Alert state was not changed.",
    }),
    {
      status: 503,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    },
  );
});