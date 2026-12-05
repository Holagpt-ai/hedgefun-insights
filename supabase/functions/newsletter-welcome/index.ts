import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { BRAND } from "../_shared/brand.ts";
import { resendNewsletterEnvelope } from "../_shared/email/sender-config.ts";
import {
  classifySubscriberRow,
  interpretConcurrentResubscribe,
} from "../_shared/newsletter/subscriber-lifecycle.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function hmacToken(email: string): Promise<string> {
  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(email.trim().toLowerCase()));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sendWelcomeEmail(email: string): Promise<boolean> {
  const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
  if (!RESEND_API_KEY) return false;

  try {
    const token = await hmacToken(email);
    const unsubscribeUrl = `https://stocksist.com/unsubscribe?email=${encodeURIComponent(email)}&token=${token}`;

    const welcomeHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
</head>
<body style="margin:0;padding:0;background:#f8fafc;">
<div style="max-width:560px;margin:40px auto;font-family:Arial,sans-serif;">
  <div style="background:#0f172a;padding:24px 32px;border-radius:8px 8px 0 0;">
    <span style="font-size:20px;font-weight:700;color:#fff;">Stocksist<span style="color:#1d4ed8;">.</span></span>
  </div>
  <div style="background:#fff;padding:32px;border:1px solid #e2e8f0;border-top:0;">
    <h1 style="margin:0 0 16px;font-size:22px;color:#0f172a;">You're in. Welcome to Market Bullets.</h1>
    <p style="margin:0 0 20px;font-size:15px;color:#475569;line-height:1.6;">Every weekday morning, before the market opens, we'll send you a free 2-minute brief that cuts through the noise.</p>
    <a href="https://stocksist.com" style="display:inline-block;background:#1d4ed8;color:#fff;font-size:15px;font-weight:600;padding:12px 28px;border-radius:6px;text-decoration:none;">Open Stocksist →</a>
  </div>
  <div style="padding:16px 32px;border:1px solid #e2e8f0;border-top:0;border-radius:0 0 8px 8px;background:#f8fafc;">
    <p style="margin:0;font-size:12px;color:#94a3b8;text-align:center;">You're receiving this because you subscribed at stocksist.com.<br>© 2026 Stocksist · <a href="${unsubscribeUrl}" style="color:#94a3b8;">Unsubscribe</a></p>
  </div>
</div>
</body>
</html>`;

    const adminHtml = `<p>📬 New subscriber joined</p><p>Email: ${email}</p><p>Subscribed at ${new Date().toLocaleString("en-US", { timeZone: "America/New_York" })} ET</p>`;

    const env = Deno.env.toObject();
    const welcomeEnvelope = resendNewsletterEnvelope(env);
    const adminEnvelope = resendNewsletterEnvelope(env, `${BRAND.name} Subscribers`);

    const welcomeRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: welcomeEnvelope.from,
        ...(welcomeEnvelope.reply_to ? { reply_to: welcomeEnvelope.reply_to } : {}),
        to: [email],
        subject: `You're in — ${BRAND.name} Market Bullets starts tomorrow 📈`,
        html: welcomeHtml,
        text: `Welcome to Stocksist Market Bullets!\n\nUnsubscribe: ${unsubscribeUrl}`,
      }),
    });

    if (!welcomeRes.ok) {
      console.error("Welcome email error:", await welcomeRes.text());
      return false;
    }

    fetch("https://api.resend.com/emails", {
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

async function persistSubscriberForWelcome(
  supabase: ReturnType<typeof createClient>,
  email: string,
  source: string,
  existing: { unsubscribed_at: string | null } | null,
): Promise<PersistOutcome> {
  const phase = classifySubscriberRow(existing);
  if (phase === "active") return "duplicate";

  if (phase === "unsubscribed") {
    const { data, error } = await supabase
      .from("newsletter_subscribers")
      .update({ unsubscribed_at: null, welcome_sent_at: null, source })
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

  const { error: insertError } = await supabase
    .from("newsletter_subscribers")
    .insert({ email, source });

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
    const body = await req.json();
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

    const { data: existing, error: readError } = await supabase
      .from("newsletter_subscribers")
      .select("unsubscribed_at")
      .eq("email", email)
      .maybeSingle();

    if (readError) {
      console.error("Subscribe read error:", readError);
      return new Response(JSON.stringify({ error: "Subscribe failed" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const persistOutcome = await persistSubscriberForWelcome(supabase, email, source, existing);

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

    const { data: afterPersist } = await supabase
      .from("newsletter_subscribers")
      .select("welcome_sent_at")
      .eq("email", email)
      .maybeSingle();

    let welcomeSent = false;
    if (afterPersist?.welcome_sent_at) {
      welcomeSent = true;
    } else {
      welcomeSent = await sendWelcomeEmail(email);
      if (welcomeSent) {
        await supabase
          .from("newsletter_subscribers")
          .update({ welcome_sent_at: new Date().toISOString() })
          .eq("email", email);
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