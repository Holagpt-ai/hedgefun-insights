import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { classifySubscriberRow } from "../_shared/newsletter/subscriber-lifecycle.ts";
import { hasDurableNewsletterConsent, NEWSLETTER_CONSENT_VERSION } from "../_shared/newsletter/consent.ts";
import { resolveSupabaseUserAuthConfig } from "../_shared/supabase/user-auth-config.ts";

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

  const userAuth = resolveSupabaseUserAuthConfig(Deno.env);
  if (!userAuth.ok) {
    console.error(JSON.stringify({ event: "newsletter_manage_config_error", error: userAuth.error }));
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
      .select("unsubscribed_at, consent_at, consent_version")
      .eq("email", email)
      .maybeSingle();
    if (error) {
      console.error("newsletter-manage read:", error);
      return json({ error: "Read failed" }, 500);
    }
    if (!data) {
      return json({ subscribed: false, unsubscribed_at: null, list_state: "not_on_list" });
    }
    const phase = classifySubscriberRow(data);
    const subscribed = hasDurableNewsletterConsent(data);
    return json({
      subscribed,
      unsubscribed_at: data.unsubscribed_at,
      list_state: phase === "active" && !subscribed ? "consent_required" : phase,
    });
  }

  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  let body: { action?: string; consent?: boolean };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  if (!body || typeof body !== "object" ||
    [...Object.keys(body), ...new URL(req.url).searchParams.keys()].some((k) => /^(?:dry[-_]?run|preview|mode)$/i.test(k))) {
    return json({ error: "Invalid request" }, 400);
  }
  const action = body?.action;
  if (action === "unsubscribe") {
    const { data: read, error: readErr } = await admin
      .from("newsletter_subscribers")
      .select("unsubscribed_at, consent_at, consent_version")
      .eq("email", email)
      .maybeSingle();
    if (readErr) {
      console.error("newsletter-manage pre-unsubscribe read:", readErr);
      return json({ error: "Unsubscribe failed" }, 500);
    }
    if (!read || read.unsubscribed_at != null) {
      return json({ success: true, status: "not_subscribed" });
    }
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
    if (body?.consent !== true) {
      return json({ error: "Consent required" }, 400);
    }

    const { data: existing, error: readErr } = await admin
      .from("newsletter_subscribers")
      .select("unsubscribed_at, consent_at, consent_version")
      .eq("email", email)
      .maybeSingle();
    if (readErr) {
      console.error("newsletter-manage pre-subscribe read:", readErr);
      return json({ error: "Subscribe failed" }, 500);
    }

    const phase = classifySubscriberRow(existing);
    if (phase === "active") {
      if (existing && hasDurableNewsletterConsent(existing)) {
        return json({ success: true, status: "already_subscribed" });
      }
      // Only the signed-in address with a fresh opt-in can renew legacy consent.
      // A concurrent unsubscribe or another opt-in must win.
      const renewal = admin.from("newsletter_subscribers")
        .update({ consent_at: new Date().toISOString(), consent_version: NEWSLETTER_CONSENT_VERSION,
          source: "account_settings" })
        .eq("email", email)
        .is("unsubscribed_at", null)
        .is("consent_at", null);
      const guarded = existing?.consent_version == null
        ? renewal.is("consent_version", null)
        : renewal.eq("consent_version", existing.consent_version);
      const { data: renewed, error } = await guarded.select("email").maybeSingle();
      if (error) return json({ error: "Subscribe failed" }, 500);
      if (!renewed) return json({ error: "Subscription changed. Refresh and retry." }, 409);
      return json({ success: true, status: "subscribed", subscription_persisted: true, welcome_sent: false });
    }

    if (phase === "unsubscribed") {
      const { data: updated, error } = await admin
        .from("newsletter_subscribers")
        .update({
          unsubscribed_at: null,
          source: "account_settings",
          consent_at: new Date().toISOString(),
          consent_version: NEWSLETTER_CONSENT_VERSION,
        })
        .eq("email", email)
        .not("unsubscribed_at", "is", null)
        .select("email")
        .maybeSingle();
      if (error) {
        console.error("newsletter-manage resubscribe:", error);
        return json({ error: "Subscribe failed" }, 500);
      }
      if (!updated) {
        const { data: reread } = await admin
          .from("newsletter_subscribers")
          .select("unsubscribed_at, consent_at, consent_version")
          .eq("email", email)
          .maybeSingle();
        if (reread && hasDurableNewsletterConsent(reread)) {
          return json({ success: true, status: "already_subscribed" });
        }
        return json({ error: "Subscribe failed" }, 500);
      }
      return json({
        success: true,
        status: "resubscribed",
        welcome_sent: false,
        subscription_persisted: true,
        welcome_delivery:
          "Persistence only from account settings — no automatic welcome email. Public signup uses newsletter-welcome.",
      });
    }

    const nowIso = new Date().toISOString();
    const { error: insertError } = await admin.from("newsletter_subscribers").insert({
      email,
      source: "account_settings",
      consent_at: nowIso,
      consent_version: NEWSLETTER_CONSENT_VERSION,
    });
    if (insertError) {
      console.error("newsletter-manage insert:", insertError);
      return json({ error: "Subscribe failed" }, 500);
    }
    return json({
      success: true,
      status: "subscribed",
      welcome_sent: false,
      welcome_delivery:
        "Subscriber record created; welcome email is only sent via public newsletter-welcome after Resend delivery succeeds.",
    });
  }

  return json({ error: "Invalid action" }, 400);
});