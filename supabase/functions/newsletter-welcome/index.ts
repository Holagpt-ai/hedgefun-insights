import { requestMode, previewWelcome, welcomeHtmlFor } from "../_shared/newsletter/preview.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { BRAND } from "../_shared/brand.ts";
import { resendNewsletterEnvelope } from "../_shared/email/sender-config.ts";
import {
  classifySubscriberRow,
  interpretConcurrentResubscribe,
} from "../_shared/newsletter/subscriber-lifecycle.ts";
import { NEWSLETTER_CONSENT_VERSION } from "../_shared/newsletter/consent.ts";
import { newsletterUnsubscribeHmacToken, newsletterUnsubscribeUrl } from "../_shared/newsletter/unsubscribe-link.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function sendWelcomeEmail(email: string, deliveryKey: string): Promise<boolean> {
  const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
  if (!RESEND_API_KEY) return false;

  try {
    const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const token = await newsletterUnsubscribeHmacToken(email, secret);
    const unsubscribeUrl = newsletterUnsubscribeUrl(email, token);

    const welcomeHtml = welcomeHtmlFor(unsubscribeUrl);

    const safeEmail = email.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    const adminHtml = `<p>📬 New subscriber joined</p><p>Email: ${safeEmail}</p><p>Subscribed at ${new Date().toLocaleString("en-US", { timeZone: "America/New_York" })} ET</p>`;

    const env = Deno.env.toObject();
    const welcomeEnvelope = resendNewsletterEnvelope(env);
    const adminEnvelope = resendNewsletterEnvelope(env, `${BRAND.name} Subscribers`);

    const welcomeRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": deliveryKey,
      },
      body: JSON.stringify({
        from: welcomeEnvelope.from,
        ...(welcomeEnvelope.reply_to ? { reply_to: welcomeEnvelope.reply_to } : {}),
        to: [email],
        subject: `You're in — ${BRAND.name} Market Bullets`,
        html: welcomeHtml,
        text: `Welcome to Stocksist Market Bullets!\n\nUnsubscribe: ${unsubscribeUrl}`,
      }),
    });

    if (!welcomeRes.ok) {
      console.error("Welcome email error:", welcomeRes.status);
      return false;
    }

    if (env.NEWSLETTER_ADMIN_NOTIFICATION_ENABLED === "1") fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: adminEnvelope.from,
        ...(adminEnvelope.reply_to ? { reply_to: adminEnvelope.reply_to } : {}),
        to: ["akacarlosacosta@gmail.com"],
        subject: `📬 New subscriber: ${email}`,
        html: adminHtml,
      }),
    }).catch((err) => console.error("Admin notification error:", err));

    return true;
  } catch (err) {
    console.error("Welcome email transport error:", err);
    return false;
  }
}

type PersistOutcome = "duplicate" | "send_welcome" | "error";

type ExistingWelcomeRow = {
  unsubscribed_at: string | null;
  welcome_sent_at: string | null;
  welcome_delivery_status: string | null;
};

async function persistSubscriberForWelcome(
  supabase: ReturnType<typeof createClient>,
  email: string,
  source: string,
  consentVersion: string,
  existing: ExistingWelcomeRow | null,
): Promise<PersistOutcome> {
  const phase = classifySubscriberRow(existing);
  if (phase === "active") {
    if (existing?.welcome_sent_at) return "duplicate";
    return "send_welcome";
  }

  if (phase === "unsubscribed") {
    const { data, error } = await supabase
      .from("newsletter_subscribers")
      .update({
        unsubscribed_at: null,
        welcome_sent_at: null,
        welcome_delivery_status: null,
        consent_at: new Date().toISOString(),
        consent_version: consentVersion,
        source,
      })
      .eq("email", email)
      .not("unsubscribed_at", "is", null)
      .select("email")
      .maybeSingle();
    if (error) {
      console.error("Resubscribe update error:", error);
      return "error";
    }
    if (data) return "send_welcome";

    const { data: reread, error: rereadError } = await supabase
      .from("newsletter_subscribers")
      .select("unsubscribed_at")
      .eq("email", email)
      .maybeSingle();
    if (rereadError) {
      console.error("Resubscribe reread error:", rereadError);
      return "error";
    }
    const concurrent = interpretConcurrentResubscribe({
      transitionRow: null,
      currentRow: reread,
    });
    if (concurrent === "duplicate_active") return "duplicate";
    return "error";
  }

  const nowIso = new Date().toISOString();
  const { error: insertError } = await supabase.from("newsletter_subscribers").insert({
    email,
    source,
    consent_at: nowIso,
    consent_version: consentVersion,
  });

  if (insertError) {
    if (insertError.code === "23505") return "duplicate";
    console.error("Subscribe insert error:", insertError);
    return "error";
  }
  return "send_welcome";
}

function persistenceOkBody(welcomeSent: boolean) {
  return {
    success: true,
    subscription_persisted: true,
    welcome_sent: welcomeSent,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers: corsHeaders });
    const body = await req.json().catch(() => null);
    const env = Deno.env.toObject();
    const mode = await requestMode(req, body, env, false);
    if (mode === "invalid") return Response.json({ error: "Invalid request" }, { status: 400, headers: corsHeaders });
    if (mode === "unauthorized") return Response.json({ error: "Unauthorized" }, { status: 401, headers: corsHeaders });
    if (mode === "preview") return Response.json(previewWelcome(env), { headers: corsHeaders });
    const rawEmail = body?.email;
    const source = typeof body?.source === "string" ? body.source : "unknown";

    if (body?.consent !== true) {
      return new Response(JSON.stringify({ error: "Consent required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!rawEmail || typeof rawEmail !== "string" || !emailRegex.test(rawEmail.trim())) {
      return new Response(JSON.stringify({ error: "Invalid email" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const email = rawEmail.trim().toLowerCase();

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const consentVersion =
      typeof body?.consent_version === "string" && body.consent_version.trim()
        ? body.consent_version.trim()
        : NEWSLETTER_CONSENT_VERSION;

    const { data: existing, error: readError } = await supabase
      .from("newsletter_subscribers")
      .select("unsubscribed_at, welcome_sent_at, welcome_delivery_status")
      .eq("email", email)
      .maybeSingle();

    if (readError) {
      console.error("Subscribe read error:", readError);
      return new Response(JSON.stringify({ error: "Subscribe failed" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const persistOutcome = await persistSubscriberForWelcome(
      supabase,
      email,
      source,
      consentVersion,
      existing,
    );

    if (persistOutcome === "duplicate") {
      return new Response(JSON.stringify({ status: "duplicate" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (persistOutcome === "error") {
      return new Response(JSON.stringify({ error: "Subscribe failed" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Welcome delivery is independently enabled. Bulk delivery flags never authorize it.
    if (env.NEWSLETTER_WELCOME_ENABLED !== "1") {
      return Response.json({
        ...persistenceOkBody(false),
        welcome_delivery: "disabled",
      }, { headers: corsHeaders });
    }

    const { data: afterPersist, error: deliveryReadError } = await supabase
      .from("newsletter_subscribers")
      .select("id, consent_at, unsubscribed_at, welcome_sent_at")
      .eq("email", email)
      .maybeSingle();

    let welcomeSent = Boolean(afterPersist?.welcome_sent_at);
    if (deliveryReadError) {
      console.error("Welcome delivery subscriber read failed:", deliveryReadError.code);
    } else if (afterPersist?.id && afterPersist.unsubscribed_at === null && !welcomeSent) {
      const subscriber = afterPersist;
      const updateCurrentWelcome = (patch: {
        welcome_delivery_status: "pending" | "sent" | "failed";
        welcome_sent_at?: string;
      }) => {
        const update = supabase.from("newsletter_subscribers")
          .update(patch)
          .eq("id", subscriber.id)
          .is("unsubscribed_at", null)
          .is("welcome_sent_at", null);
        return subscriber.consent_at === null
          ? update.is("consent_at", null)
          : update.eq("consent_at", subscriber.consent_at);
      };

      const { data: pending, error: pendingError } = await updateCurrentWelcome({
        welcome_delivery_status: "pending",
      }).select("id").maybeSingle();
      if (pendingError) {
        console.error("Welcome delivery pending update failed:", pendingError.code);
      } else if (pending) {
        // Resend deduplicates overlapping attempts for the same consent cycle.
        const deliveryKey = `stocksist-welcome/${subscriber.id}/${subscriber.consent_at ?? "legacy"}`;
        welcomeSent = await sendWelcomeEmail(email, deliveryKey);
        const { error: statusError } = await updateCurrentWelcome(welcomeSent ? {
          welcome_sent_at: new Date().toISOString(),
          welcome_delivery_status: "sent",
        } : { welcome_delivery_status: "failed" });
        if (statusError) {
          console.error("Welcome delivery status update failed:", statusError.code);
        }
      }
    }

    return new Response(JSON.stringify(persistenceOkBody(welcomeSent)), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Function error:", err);
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});