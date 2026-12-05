import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { resendNewsletterEnvelope } from "../_shared/email/sender-config.ts";
import {
  buildNewsletterDeliveryKey,
  isNewsletterDeliveryExecuteAuthorized,
  MAX_NEWSLETTER_DELIVERY_ATTEMPTS,
  parseNewsletterDeliveryBatchSize,
} from "../_shared/newsletter/delivery-controls.ts";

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

async function sendViaResend(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  if (!apiKey) return { ok: false, error: "RESEND_API_KEY not configured" };
  const env = Deno.env.toObject();
  const envelope = resendNewsletterEnvelope(env);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: envelope.from,
      ...(envelope.reply_to ? { reply_to: envelope.reply_to } : {}),
      to: [input.to],
      subject: input.subject,
      html: input.html,
      text: input.text,
    }),
  });
  if (!res.ok) {
    return { ok: false, error: await res.text() };
  }
  const payload = (await res.json()) as { id?: string };
  return { ok: true, id: payload.id ?? "accepted" };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const env = Deno.env.toObject();
  if (!isNewsletterDeliveryExecuteAuthorized(env)) {
    return json({ stop_reason: "disabled", attempted: 0, sent: 0 }, 200);
  }

  const operatorSecret = Deno.env.get("NEWSLETTER_DELIVERY_OPERATOR_SECRET");
  const provided = req.headers.get("x-newsletter-delivery-authorization");
  if (!operatorSecret || provided !== operatorSecret) {
    return json({ error: "Unauthorized" }, 401);
  }

  let body: { edition_key?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  const editionKey = body?.edition_key?.trim();
  if (!editionKey) {
    return json({ error: "edition_key required" }, 400);
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const { data: edition, error: editionErr } = await admin
    .from("newsletter_editions")
    .select("id, subject, html_body, text_body")
    .eq("edition_key", editionKey)
    .maybeSingle();
  if (editionErr || !edition) {
    return json({ error: "Edition not found" }, 404);
  }

  const batchSize = parseNewsletterDeliveryBatchSize(env.NEWSLETTER_DELIVERY_BATCH_SIZE);
  const { data: subscribers, error: subErr } = await admin
    .from("newsletter_subscribers")
    .select("email, unsubscribed_at")
    .is("unsubscribed_at", null)
    .order("subscribed_at", { ascending: true })
    .limit(batchSize);
  if (subErr) {
    console.error("newsletter-dispatch subscribers:", subErr);
    return json({ error: "Subscriber read failed" }, 500);
  }

  let attempted = 0;
  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const sub of subscribers ?? []) {
    const email = sub.email.trim().toLowerCase();
    const deliveryKey = buildNewsletterDeliveryKey(editionKey, email);

    const { data: prior } = await admin
      .from("newsletter_delivery_recipients")
      .select("status, attempt_count")
      .eq("delivery_key", deliveryKey)
      .maybeSingle();

    if (prior?.status === "sent") {
      skipped += 1;
      continue;
    }
    if (prior && prior.attempt_count >= MAX_NEWSLETTER_DELIVERY_ATTEMPTS) {
      skipped += 1;
      continue;
    }

    attempted += 1;
    const attemptCount = (prior?.attempt_count ?? 0) + 1;
    const send = await sendViaResend({
      to: email,
      subject: edition.subject,
      html: edition.html_body,
      text: edition.text_body,
    });

    const nowIso = new Date().toISOString();
    if (send.ok) {
      sent += 1;
      await admin.from("newsletter_delivery_recipients").upsert(
        {
          edition_id: edition.id,
          email,
          delivery_key: deliveryKey,
          status: "sent",
          provider_message_id: send.id,
          attempt_count: attemptCount,
          last_attempt_at: nowIso,
          sent_at: nowIso,
        },
        { onConflict: "delivery_key" },
      );
    } else {
      failed += 1;
      await admin.from("newsletter_delivery_recipients").upsert(
        {
          edition_id: edition.id,
          email,
          delivery_key: deliveryKey,
          status: "failed",
          delivery_error: send.error.slice(0, 500),
          attempt_count: attemptCount,
          last_attempt_at: nowIso,
        },
        { onConflict: "delivery_key" },
      );
    }
  }

  return json({
    stop_reason: failed > 0 && sent === 0 ? "provider_error" : "completed",
    edition_key: editionKey,
    attempted,
    sent,
    skipped,
    failed,
  });
});