/**
 * Preview-only newsletter edition assembly (no delivery, no ledger writes).
 */
import { createClient } from "@supabase/supabase-js";
import { assembleVerifiedNewsletterEdition, resolveNewsletterEditionKind } from "../../src/lib/newsletter/edition-sources.ts";
import { loadNewsletterEditionSources } from "../../src/lib/newsletter/load-edition-sources.ts";
import { buildEditionKey } from "../../src/lib/newsletter/content-assembly.ts";

async function main() {
  const env = process.env;
  const url = env.SUPABASE_URL ?? env.VITE_SUPABASE_URL;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error(JSON.stringify({ event: "newsletter_preview_summary", error: "missing_supabase_credentials" }));
    process.exitCode = 1;
    return;
  }

  const tradingSessionIso = (env.NEWSLETTER_TRADING_SESSION ?? new Date().toISOString().slice(0, 10)).slice(0, 10);
  const editionKind = env.NEWSLETTER_EDITION_KIND ?? resolveNewsletterEditionKind();
  const editionKey = buildEditionKey(tradingSessionIso, editionKind);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const loaded = await loadNewsletterEditionSources(admin, { tradingSessionIso, editionKind });
  if (!loaded.ok) {
    console.error(
      JSON.stringify({ event: "newsletter_preview_summary", stop_reason: "sources_unavailable", error: loaded.error }),
    );
    process.exitCode = 1;
    return;
  }

  const assembled = assembleVerifiedNewsletterEdition(loaded.sources);
  console.log(
    JSON.stringify({
      event: "newsletter_preview_summary",
      delivery_executed: false,
      preview_only: true,
      edition_key: editionKey,
      movers_freshness: loaded.sources.moversFreshness ?? null,
      calendar_freshness: loaded.sources.calendarFreshness ?? null,
      assembled_ok: assembled.ok,
      subject: assembled.ok ? assembled.edition.subject : null,
      section_count: assembled.ok ? assembled.edition.contentJson.sections.length : 0,
      stop_reason: assembled.ok ? null : assembled.reason,
    }),
  );
}

void main();