// Read-only targeted eligibility check for the canonical INTU scheduling announcement. Selects only.
import { createClient } from "npm:@supabase/supabase-js@2";
import { createSupabaseIntelStore } from "/dev-server/supabase/functions/_shared/catalyst-intelligence/supabase-store.ts";
import { loadIntelDistributionBundle } from "/dev-server/supabase/functions/_shared/catalyst-intelligence/distribution-bridge.ts";
import { classifyEvidenceProvenance, loadEvidenceSourceTypeMap } from "/dev-server/supabase/functions/_shared/catalyst-intelligence/intel-distribution-sec-provenance.ts";
import { projectIntelDistributionBundleReadiness } from "/dev-server/supabase/functions/_shared/catalyst-intelligence/intel-distribution-readiness.ts";
import { projectIntelToPublicCatalystRow } from "/dev-server/supabase/functions/_shared/catalyst-intelligence/distribution-projection.ts";
import { resolveDistributionEarningsDisposition } from "/dev-server/supabase/functions/_shared/catalyst-intelligence/earnings-distribution-semantics.ts";
import { runPostCollectorIntelDistribution } from "/dev-server/supabase/functions/_shared/catalyst-intelligence/intel-distribution-post-collector.ts";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const store = createSupabaseIntelStore(sb);
const id = "701edd3e-fb61-45f9-ab15-b00fbf1852eb";
const types = (await loadEvidenceSourceTypeMap(store))!;
const b0 = (await loadIntelDistributionBundle(store, id))!;
const prov = classifyEvidenceProvenance(b0.evidence, types);
const b = projectIntelDistributionBundleReadiness(b0, { now: new Date(), evidenceProvenance: prov });
const pr = projectIntelToPublicCatalystRow({ event: b.event, tickers: b.tickers, evidence: b.evidence, persistMetadata: b.persistMetadata });
console.log(JSON.stringify({ title: b0.event.title, eventType: b0.event.eventType, scheduledDate: b0.event.scheduledDate, sourcePublishedAt: b0.event.sourcePublishedAt, stored_status: b0.event.distributionStatus, disposition: resolveDistributionEarningsDisposition(b0.event, b0.persistMetadata), projected_row: pr.row ? { event_type: pr.row.event_type, event_date: pr.row.event_date, dedupe_key: pr.row.dedupe_key } : null, reject: pr.rejectReason ?? null }));
// full pipeline, every gate off (dry evaluation only; no write client)
const env = (k: string) => k === "CATALYST_INTEL_DISTRIBUTION_DRY_RUN_ENABLED" ? "true" : "0";
const dist = await runPostCollectorIntelDistribution({ store, eventIds: [id], env, now: new Date(), publicWriteClient: null });
console.log(JSON.stringify(dist));
