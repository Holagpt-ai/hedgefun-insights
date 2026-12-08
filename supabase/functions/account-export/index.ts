import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { classifySubscriberRow } from "../_shared/newsletter/subscriber-lifecycle.ts";
import { resolveSupabaseUserAuthConfig } from "../_shared/supabase/user-auth-config.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const WATCHLIST_PAGE_SIZE = 500;
const MAX_WATCHLIST_PAGES = 20;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "GET") {
    return json({ error: "Method not allowed" }, 405);
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return json({ error: "Unauthorized" }, 401);
  }

  const userAuth = resolveSupabaseUserAuthConfig(Deno.env);
  if (!userAuth.ok) {
    console.error(JSON.stringify({ event: "account_export_config_error", error: userAuth.error }));
    return json({ error: "Service configuration error" }, 503);
  }

  const userClient = createClient(
    userAuth.url,
    userAuth.anonKey,
    { global: { headers: { Authorization: authHeader } } },
  );

  const {
    data: { user },
    error: userError,
  } = await userClient.auth.getUser();
  if (userError || !user?.id) {
    return json({ error: "Unauthorized" }, 401);
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const userId = user.id;
  const errors: string[] = [];

  const { data: profile, error: profileErr } = await admin
    .from("profiles")
    .select(
      "full_name, email, plan, preferred_language, preferred_theme, subscription_status, current_period_end, created_at, updated_at",
    )
    .eq("id", userId)
    .maybeSingle();
  if (profileErr) errors.push(`profiles:${profileErr.message}`);

  const watchlistRows: { symbol: string; created_at: string | null }[] = [];
  let watchlistTruncated = false;
  for (let page = 0; page < MAX_WATCHLIST_PAGES; page += 1) {
    const from = page * WATCHLIST_PAGE_SIZE;
    const to = from + WATCHLIST_PAGE_SIZE - 1;
    const { data, error } = await admin
      .from("watchlists")
      .select("symbol, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: true })
      .range(from, to);
    if (error) {
      errors.push(`watchlists:${error.message}`);
      break;
    }
    if (!data?.length) break;
    watchlistRows.push(...data);
    if (data.length < WATCHLIST_PAGE_SIZE) break;
    if (page === MAX_WATCHLIST_PAGES - 1) watchlistTruncated = true;
  }

  const { data: alerts, error: alertsErr } = await admin
    .from("user_price_alerts")
    .select("symbol, condition_type, created_at, armed")
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
    .limit(500);
  if (alertsErr) errors.push(`user_price_alerts:${alertsErr.message}`);

  let newsletter: { subscribed: boolean; list_state: string } = {
    subscribed: false,
    list_state: "not_on_list",
  };
  const email = user.email?.trim().toLowerCase();
  if (email) {
    const { data: sub, error: subErr } = await admin
      .from("newsletter_subscribers")
      .select("unsubscribed_at, consent_at, consent_version")
      .eq("email", email)
      .maybeSingle();
    if (subErr) errors.push(`newsletter:${subErr.message}`);
    if (sub) {
      const phase = classifySubscriberRow(sub);
      newsletter = { subscribed: phase === "active", list_state: phase };
    }
  }

  if (errors.length > 0) {
    return json({ error: "Export incomplete", details: errors }, 500);
  }

  const exportedAt = new Date().toISOString();
  return json({
    exported_at: exportedAt,
    bundle: {
      account: {
        id: userId,
        email: user.email ?? null,
        created_at: user.created_at,
        last_sign_in_at: user.last_sign_in_at ?? null,
      },
      profile: profile ?? null,
      watchlists: watchlistRows,
      watchlists_truncated: watchlistTruncated,
      price_alerts: alerts ?? [],
      newsletter,
      disclosure:
        "Partial export of selected user-owned Stocksist categories (account profile, watchlists, price alert rules, newsletter status). Does not include market intelligence datasets, journal/trade history, chat logs, or other users' records.",
    },
  });
});