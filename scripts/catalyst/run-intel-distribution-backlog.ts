/**
 * Operator entry for one bounded intel distribution backlog page.
 * Default is read-only. Does not enable production gates by itself.
 *
 *   deno run --allow-env --allow-net scripts/catalyst/run-intel-distribution-backlog.ts
 */
import { createClient } from "npm:@supabase/supabase-js@2";
import { runIntelDistributionBacklog } from "../../supabase/functions/_shared/catalyst-intelligence/intel-distribution-backlog.ts";
import { createSupabaseIntelStore } from "../../supabase/functions/_shared/catalyst-intelligence/supabase-store.ts";

const limit = Number(Deno.env.get("INTEL_DISTRIBUTION_BACKLOG_LIMIT") ?? "25");
const afterUpdatedAt = Deno.env.get("INTEL_DISTRIBUTION_BACKLOG_AFTER_UPDATED_AT") ?? null;
const afterId = Deno.env.get("INTEL_DISTRIBUTION_BACKLOG_AFTER_ID") ?? null;
const url = Deno.env.get("SUPABASE_URL");
const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

if (!url || !key) {
  console.log(JSON.stringify({ stop_reason: "missing_supabase_credentials", processed: 0 }));
  Deno.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });
const store = createSupabaseIntelStore(supabase);
const summary = await runIntelDistributionBacklog({
  store,
  env: (name) => Deno.env.get(name),
  now: new Date(),
  publicWriteClient: supabase as never,
  limit,
  cursor: afterUpdatedAt && afterId ? { afterUpdatedAt, afterId } : null,
});
console.log(JSON.stringify(summary));
