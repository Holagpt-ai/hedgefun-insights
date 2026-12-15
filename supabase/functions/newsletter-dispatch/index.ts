import { requestMode, previewEdition } from "../_shared/newsletter/preview.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  isNewsletterDeliveryExecuteAuthorized,
  parseNewsletterDeliveryBatchSize,
} from "../_shared/newsletter/delivery-controls.ts";
import { runNewsletterDispatchBatch } from "../_shared/newsletter/dispatch-batch.ts";
import { sendNewsletterResendEmail } from "../_shared/newsletter/resend-send.ts";
import { createSupabaseNewsletterDispatchStore } from "../_shared/newsletter/supabase-dispatch-store.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-newsletter-delivery-authorization",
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
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const env = Deno.env.toObject();
  const body = await req.json().catch(() => null);
  const mode = await requestMode(req, body, env, true);
  if (mode === "invalid") return json({ error: "Invalid request" }, 400);
  if (mode === "unauthorized") return json({ error: "Unauthorized" }, 401);
  if (mode === "live" && !isNewsletterDeliveryExecuteAuthorized(env)) {
    return json({ stop_reason: "disabled", attempted: 0, sent: 0, delivery_executed: false }, 200);
  }
  const editionKey = typeof body?.edition_key === "string" ? body.edition_key.trim() : "";
  if (!editionKey) {
    return json({ error: "edition_key required" }, 400);
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const { data: edition, error: editionErr } = await admin
    .from("newsletter_editions")
    .select("id, edition_key, subject, html_body, text_body")
    .eq("edition_key", editionKey)
    .maybeSingle();
  if (editionErr || !edition) {
    return json({ error: "Edition not found" }, 404);
  }

  const batchSize = parseNewsletterDeliveryBatchSize(env.NEWSLETTER_DELIVERY_BATCH_SIZE);
  const store = createSupabaseNewsletterDispatchStore(admin);
  if (mode === "preview") {
    try {
      return json(await previewEdition(env, edition, batchSize, store));
    } catch {
      return json({ error: "Preview unavailable", delivery_executed: false }, 503);
    }
  }
  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

  const summary = await runNewsletterDispatchBatch({
    store,
    edition,
    batchSize,
    unsubscribeSecret: secret,
    sendEmail: (payload) =>
      sendNewsletterResendEmail({
        to: payload.to,
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
        providerIdempotencyKey: payload.providerIdempotencyKey,
        env,
      }),
  });

  return json({
    ...summary,
    delivery_executed: summary.attempted > 0 || summary.sent > 0,
  });
});