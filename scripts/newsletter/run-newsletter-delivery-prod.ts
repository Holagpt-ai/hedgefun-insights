/**
 * Operator entry for newsletter edition assembly + bounded dispatch.
 * Disabled by default — requires NEWSLETTER_DELIVERY_ENABLED=1 and NEWSLETTER_DELIVERY_EXECUTE=1.
 */
import { createClient } from "@supabase/supabase-js";
import { isNewsletterDeliveryExecuteAuthorized } from "../../src/lib/newsletter/delivery-controls.ts";
import { assembleVerifiedNewsletterEdition, resolveNewsletterEditionKind } from "../../src/lib/newsletter/edition-sources.ts";
import { loadNewsletterEditionSources } from "../../src/lib/newsletter/load-edition-sources.ts";
import { runNewsletterDeliveryBatch } from "../../src/lib/newsletter/delivery-execution.ts";
import { buildEditionKey } from "../../src/lib/newsletter/content-assembly.ts";
import { createSupabaseNewsletterDispatchStore } from "../../supabase/functions/_shared/newsletter/supabase-dispatch-store.ts";
import { sendNewsletterResendEmail } from "../../supabase/functions/_shared/newsletter/resend-send.ts";

async function main() {
  const env = process.env;
  if (!isNewsletterDeliveryExecuteAuthorized(env)) {
    console.log(
      JSON.stringify({
        event: "newsletter_delivery_summary",
        stop_reason: "disabled",
        delivery_executed: false,
      }),
    );
    return;
  }

  const url = env.SUPABASE_URL ?? env.VITE_SUPABASE_URL;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error(JSON.stringify({ event: "newsletter_delivery_summary", error: "missing_supabase_credentials" }));
    process.exitCode = 1;
    return;
  }

  const tradingSessionIso = (env.NEWSLETTER_TRADING_SESSION ?? new Date().toISOString().slice(0, 10)).slice(0, 10);
  const editionKind = env.NEWSLETTER_EDITION_KIND ?? resolveNewsletterEditionKind();
  const editionKey = buildEditionKey(tradingSessionIso, editionKind);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  const loaded = await loadNewsletterEditionSources(admin, { tradingSessionIso, editionKind });
  if (!loaded.ok) {
    console.error(JSON.stringify({ event: "newsletter_delivery_summary", stop_reason: "sources_unavailable", error: loaded.error }));
    process.exitCode = 1;
    return;
  }

  const assembled = assembleVerifiedNewsletterEdition(loaded.sources);
  if (!assembled.ok) {
    console.error(
      JSON.stringify({
        event: "newsletter_delivery_summary",
        stop_reason: "insufficient_verified_content",
        edition_key: editionKey,
        delivery_executed: false,
      }),
    );
    process.exitCode = 1;
    return;
  }

  const { data: editionRow, error: editionErr } = await admin
    .from("newsletter_editions")
    .upsert(
      {
        edition_key: editionKey,
        trading_session: tradingSessionIso,
        subject: assembled.edition.subject,
        html_body: assembled.edition.htmlBody,
        text_body: assembled.edition.textBody,
        content_json: assembled.edition.contentJson,
        assembled_at: new Date().toISOString(),
      },
      { onConflict: "edition_key" },
    )
    .select("id, edition_key, subject, html_body, text_body")
    .single();

  if (editionErr || !editionRow) {
    console.error(JSON.stringify({ event: "newsletter_delivery_summary", error: editionErr?.message ?? "edition_persist_failed" }));
    process.exitCode = 1;
    return;
  }

  const store = createSupabaseNewsletterDispatchStore(admin);
  const summary = await runNewsletterDeliveryBatch(
    {
      env,
      store,
      unsubscribeSecret: serviceKey,
      async loadEdition() {
        return editionRow;
      },
      sendEmail: (payload) =>
        sendNewsletterResendEmail({
          to: payload.to,
          subject: payload.subject,
          html: payload.html,
          text: payload.text,
          providerIdempotencyKey: payload.providerIdempotencyKey,
          env,
        }),
    },
    { tradingSessionIso, editionKind },
  );

  console.log(
    JSON.stringify({
      event: "newsletter_delivery_summary",
      ...summary,
      delivery_executed: summary.sent > 0,
      edition_key: editionKey,
    }),
  );

  if (summary.stop_reason === "provider_error") process.exitCode = 1;
}

void main();