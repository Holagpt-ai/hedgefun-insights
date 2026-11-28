import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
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
  if (userError || !user?.email) {
    return json({ error: "Unauthorized" }, 401);
  }

  const email = user.email.trim().toLowerCase();
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  if (req.method === "GET") {
    const { data, error } = await admin
      .from("newsletter_subscribers")
      .select("unsubscribed_at")
      .eq("email", email)
      .maybeSingle();
    if (error) {
      console.error("newsletter-manage read:", error);
      return json({ error: "Read failed" }, 500);
    }
    if (!data) {
      return json({ subscribed: false, unsubscribed_at: null });
    }
    const subscribed = data.unsubscribed_at == null;
    return json({
      subscribed,
      unsubscribed_at: data.unsubscribed_at,
    });
  }

  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  let body: { action?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const action = body?.action;
  if (action === "unsubscribe") {
    const { data, error } = await admin
      .from("newsletter_subscribers")
      .update({ unsubscribed_at: new Date().toISOString() })
      .eq("email", email)
      .is("unsubscribed_at", null)
      .select()
      .maybeSingle();
    if (error) {
      console.error("newsletter-manage unsubscribe:", error);
      return json({ error: "Unsubscribe failed" }, 500);
    }
    if (!data) {
      return json({ success: true, status: "not_subscribed" });
    }
    return json({ success: true, status: "unsubscribed" });
  }

  if (action === "subscribe") {
    const { data: existing } = await admin
      .from("newsletter_subscribers")
      .select("id, unsubscribed_at")
      .eq("email", email)
      .maybeSingle();

    if (existing && existing.unsubscribed_at == null) {
      return json({ success: true, status: "already_subscribed" });
    }

    if (existing) {
      const { error } = await admin
        .from("newsletter_subscribers")
        .update({
          unsubscribed_at: null,
          source: "account_settings",
        })
        .eq("email", email);
      if (error) {
        console.error("newsletter-manage resubscribe:", error);
        return json({ error: "Subscribe failed" }, 500);
      }
      return json({ success: true, status: "resubscribed" });
    }

    const { error: insertError } = await admin.from("newsletter_subscribers").insert({
      email,
      source: "account_settings",
    });
    if (insertError) {
      console.error("newsletter-manage insert:", insertError);
      return json({ error: "Subscribe failed" }, 500);
    }
    return json({ success: true, status: "subscribed" });
  }

  return json({ error: "Invalid action" }, 400);
});