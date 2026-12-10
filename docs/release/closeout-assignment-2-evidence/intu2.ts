// Read-only: full distribution pipeline on the canonical INTU event, write gates off, client whose upsert throws.
import { createClient } from "npm:@supabase/supabase-js@2";
import { createSupabaseIntelStore } from "/dev-server/supabase/functions/_shared/catalyst-intelligence/supabase-store.ts";
import { runPostCollectorIntelDistribution } from "/dev-server/supabase/functions/_shared/catalyst-intelligence/intel-distribution-post-collector.ts";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const store = createSupabaseIntelStore(sb);
let writeAttempts = 0;
const ro = { from: (t: string) => ({ select: (c: string) => sb.from(t).select(c), upsert: () => { writeAttempts++; throw new Error("read-only"); } }) };
const env = (k: string) => k === "CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED" ? "true" : "0";
const dist = await runPostCollectorIntelDistribution({ store, eventIds: ["701edd3e-fb61-45f9-ab15-b00fbf1852eb"], env, now: new Date(), publicWriteClient: ro as never });
console.log(JSON.stringify({ writeAttempts, dist }));
