// Read-only per-candidate listing for one backlog page. Selects only; no writes.
import { createClient } from "npm:@supabase/supabase-js@2";
import { createSupabaseIntelStore } from "/dev-server/supabase/functions/_shared/catalyst-intelligence/supabase-store.ts";
import { loadIntelDistributionBundle } from "/dev-server/supabase/functions/_shared/catalyst-intelligence/distribution-bridge.ts";
import { classifyEvidenceProvenance, loadEvidenceSourceTypeMap } from "/dev-server/supabase/functions/_shared/catalyst-intelligence/intel-distribution-sec-provenance.ts";
import { projectIntelDistributionBundleReadiness } from "/dev-server/supabase/functions/_shared/catalyst-intelligence/intel-distribution-readiness.ts";
import { intelDistributionDedupeKey, projectIntelToPublicCatalystRow } from "/dev-server/supabase/functions/_shared/catalyst-intelligence/distribution-projection.ts";
import { resolveDistributionEarningsDisposition } from "/dev-server/supabase/functions/_shared/catalyst-intelligence/earnings-distribution-semantics.ts";
import { earningsDedupeKey } from "/dev-server/supabase/functions/_shared/catalyst/contract.ts";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const store = createSupabaseIntelStore(sb);
const limit = Number(Deno.env.get("LIM") ?? "25");
const ids = Deno.env.get("IDS");
const page = ids ? ids.split(",").map((id) => ({ id, updatedAt: "" })) : await store.listDistributionCandidateIds({ limit, afterUpdatedAt: Deno.env.get("AU") ?? null, afterId: Deno.env.get("AI") ?? null });
const types = (await loadEvidenceSourceTypeMap(store))!;
const now = new Date();
const out: any[] = [];
for (const [i, p] of page.entries()) {
  const b0 = (await loadIntelDistributionBundle(store, p.id))!;
  const prov = classifyEvidenceProvenance(b0.evidence, types);
  const b = projectIntelDistributionBundleReadiness(b0, { now, evidenceProvenance: prov });
  const pr = projectIntelToPublicCatalystRow({ event: b.event, tickers: b.tickers, evidence: b.evidence, persistMetadata: b.persistMetadata });
  const key = intelDistributionDedupeKey(p.id);
  const ek = pr.row?.event_type === "earnings" ? earningsDedupeKey(pr.row.symbol, pr.row.event_date) : null;
  const keys = [key, ...(ek ? [ek] : [])];
  const { data, error } = await sb.from("catalyst_events").select("dedupe_key").in("dedupe_key", keys);
  if (error) throw new Error("lookup failed");
  out.push({ n: i + 1, id: p.id, updatedAt: p.updatedAt, intel_type: b0.event.eventType, stored_status: b0.event.distributionStatus, prov, projected_status: b.event.distributionStatus,
    disposition: resolveDistributionEarningsDisposition(b0.event, b0.persistMetadata), scheduledDate: b0.event.scheduledDate ?? null, sourcePublishedAt: b0.event.sourcePublishedAt ?? null,
    intel_title: (b0.event.title ?? "").slice(0, 110),
    row: pr.row ? { dedupe_key: pr.row.dedupe_key, symbol: pr.row.symbol, event_type: pr.row.event_type, event_date: pr.row.event_date, verification_state: pr.row.verification_state, source_name: pr.row.source_name, title: (pr.row.title ?? "").slice(0, 110) } : null,
    reject: pr.rejectReason ?? null, earnings_key: ek, existing_keys: (data ?? []).map((d: any) => d.dedupe_key) });
}
console.log(JSON.stringify(out));
