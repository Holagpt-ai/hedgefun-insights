import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { evaluatePriceAlert } from "../_shared/price-alerts/evaluate.ts";
import { fetchPolygonSnapshotQuote } from "../_shared/price-alerts/fetch-quote.ts";
import { observedAtMsToIso } from "../_shared/price-alerts/normalize-timestamp.ts";
import type { PriceAlertCondition, QuoteDataLatency } from "../_shared/price-alerts/types.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface AlertRow {
  id: string;
  user_id: string;
  symbol: string;
  condition_type: string;
  threshold: number;
  reference_price: number | null;
  status: string;
  recurrence: string;
  cooldown_minutes: number;
  armed: boolean;
  last_observed_price: number | null;
  last_triggered_at: string | null;
  last_quote_at: string | null;
  updated_at: string;
}

function sanitizeError(message: string): string {
  return message.replace(/token|key|secret/gi, "[redacted]");
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const polygonKey = Deno.env.get("POLYGON_API_KEY");

    const userClient = createClient(supabaseUrl, supabaseAnon, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = userData.user.id;

    const admin = createClient(supabaseUrl, serviceKey);

    const { data: alerts, error: loadErr } = await admin
      .from("user_price_alerts")
      .select("*")
      .eq("user_id", userId)
      .eq("status", "active");

    if (loadErr) {
      return new Response(JSON.stringify({ error: sanitizeError(loadErr.message) }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const rows = (alerts ?? []) as AlertRow[];
    const symbols = [...new Set(rows.map((r) => r.symbol))];
    const quoteBySymbol = new Map<string, Awaited<ReturnType<typeof fetchPolygonSnapshotQuote>>>();

    if (polygonKey) {
      for (const symbol of symbols.slice(0, 25)) {
        quoteBySymbol.set(symbol, await fetchPolygonSnapshotQuote(symbol, polygonKey));
      }
    }

    const now = Date.now();
    let evaluated = 0;
    let triggered = 0;
    let failed = 0;
    const partialFailures: Array<{ alertId: string; code: string }> = [];

    for (const row of rows) {
      evaluated += 1;
      const quoteRaw = quoteBySymbol.get(row.symbol);
      const hasQuote = quoteRaw != null;
      const quote = hasQuote
        ? {
          price: quoteRaw!.price,
          observedAtMs: quoteRaw!.observedAtMs,
          latency: quoteRaw!.latency as QuoteDataLatency,
          sessionNote: quoteRaw!.sessionNote,
        }
        : {
          price: 0,
          observedAtMs: now,
          latency: "unavailable" as QuoteDataLatency,
          sessionNote: "Quote unavailable.",
        };

      const outcome = evaluatePriceAlert(
        {
          condition: row.condition_type as PriceAlertCondition,
          threshold: Number(row.threshold),
          referencePrice: row.reference_price != null ? Number(row.reference_price) : null,
          lastObservedPrice: row.last_observed_price != null ? Number(row.last_observed_price) : null,
          lastQuoteObservedAtMs: row.last_quote_at ? Date.parse(row.last_quote_at) : null,
          armed: row.armed,
          status: row.status as "active" | "paused",
          recurrence: row.recurrence as "one_time" | "recurring",
          cooldownMinutes: row.cooldown_minutes,
          lastTriggeredAtMs: row.last_triggered_at ? Date.parse(row.last_triggered_at) : null,
        },
        quote,
        now,
      );

      const observationPatch: Record<string, unknown> = {
        last_evaluated_at: new Date(now).toISOString(),
      };

      const observationTrusted =
        hasQuote &&
        outcome.skipReason !== "unavailable" &&
        outcome.skipReason !== "stale" &&
        outcome.skipReason !== "future_dated" &&
        outcome.skipReason !== "out_of_order";

      if (observationTrusted) {
        observationPatch.last_observed_price = outcome.nextLastObservedPrice;
        observationPatch.reference_price = outcome.nextReferencePrice;
        observationPatch.armed = outcome.nextArmed;
        observationPatch.status = outcome.shouldTrigger ? outcome.nextStatus : outcome.nextStatus;
        observationPatch.last_quote_price = quoteRaw!.price;
        observationPatch.last_quote_at = observedAtMsToIso(quoteRaw!.observedAtMs);
        observationPatch.data_latency = quoteRaw!.latency;
        observationPatch.market_context = quoteRaw!.rawContext ?? {};
      } else if (hasQuote) {
        observationPatch.data_latency = quoteRaw!.latency;
      } else {
        observationPatch.data_latency = "unavailable";
      }

      if (outcome.shouldTrigger) {
        observationPatch.last_triggered_at = new Date(now).toISOString();
        observationPatch.status = outcome.nextStatus;
      }

      const triggerPayload = outcome.shouldTrigger
        ? {
          symbol: row.symbol,
          condition_type: row.condition_type,
          threshold: row.threshold,
          observed_price: hasQuote ? quoteRaw!.price : quote.price,
          observed_move_pct: outcome.observedMovePct,
          quote_observed_at: hasQuote ? observedAtMsToIso(quoteRaw!.observedAtMs) : null,
          data_latency: hasQuote ? quoteRaw!.latency : "unavailable",
          market_context: {
            sessionNote: hasQuote ? quoteRaw!.sessionNote ?? null : null,
            ...(hasQuote ? quoteRaw!.rawContext ?? {} : {}),
          },
          delivery_channel: "in_app",
          triggered_at: new Date(now).toISOString(),
        }
        : null;

      const { data: persistData, error: persistErr } = await admin.rpc(
        "apply_user_price_alert_evaluation_v1",
        {
          p_alert_id: row.id,
          p_user_id: userId,
          p_expected_updated_at: row.updated_at,
          p_should_trigger: outcome.shouldTrigger,
          p_trigger: triggerPayload,
          p_observation_patch: observationPatch,
        },
      );

      if (persistErr) {
        failed += 1;
        partialFailures.push({ alertId: row.id, code: "rpc_error" });
        continue;
      }

      const result = persistData as Record<string, unknown> | null;
      if (!result?.ok) {
        failed += 1;
        partialFailures.push({
          alertId: row.id,
          code: typeof result?.code === "string" ? result.code : "persist_failed",
        });
        continue;
      }

      if (result.triggered === true) {
        triggered += 1;
      }
    }

    return new Response(
      JSON.stringify({
        ok: failed === 0,
        evaluated,
        triggered,
        failed,
        partialFailures: partialFailures.length > 0 ? partialFailures : undefined,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (e) {
    console.error("[evaluate-user-price-alerts]", e);
    return new Response(JSON.stringify({ error: "Evaluation failed" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});