import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { classifySubscriberRow } from "../_shared/newsletter/subscriber-lifecycle.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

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

  const userClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!,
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

  const { data: profile } = await admin
    .from("profiles")
    .select(
      "full_name, email, plan, preferred_language, preferred_theme, subscription_status, current_period_end, created_at, updated_at",
    )
    .eq("id", userId)
    .maybeSingle();

  const { data: watchlists } = await admin
    .from("watchlists")
    .select("symbol, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
    .limit(500);

  let newsletter: { subscribed: boolean; list_state: string } = {
    subscribed: false,
    list_state: "not_on_list",
  };
  const email = user.email?.trim().toLowerCase();
  if (email) {
    const { data: sub } = await admin
      .from("newsletter_subscribers")
      .select("unsubscribed_at")
      .eq("email", email)
      .maybeSingle();
    if (sub) {
      const phase = classifySubscriberRow(sub);
      newsletter = { subscribed: phase === "active", list_state: phase };
    }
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
      watchlist_symbols: (watchlists ?? []).map((row) => row.symbol),
      newsletter,
      disclosure:
        "Export includes account metadata and user-owned watchlist symbols only. Market intelligence datasets and other users' records are excluded.",
    },
  });
});