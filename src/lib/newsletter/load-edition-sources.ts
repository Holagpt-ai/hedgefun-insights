import type { SupabaseClient } from "@supabase/supabase-js";
import {
  type LoadedEditionSources,
  marketSessionLabelForKind,
  resolveNewsletterEditionKind,
} from "@/lib/newsletter/edition-sources";

export async function loadNewsletterEditionSources(
  admin: SupabaseClient,
  input?: { tradingSessionIso?: string; editionKind?: LoadedEditionSources["editionKind"]; nowMs?: number },
): Promise<{ ok: true; sources: LoadedEditionSources } | { ok: false; error: string }> {
  const tradingSessionIso = (input?.tradingSessionIso ?? new Date().toISOString().slice(0, 10)).slice(0, 10);
  const editionKind = input?.editionKind ?? resolveNewsletterEditionKind(input?.nowMs);

  const { data: amBrief, error: amErr } = await admin
    .from("daily_briefs")
    .select("brief_type, content, generated_at")
    .eq("brief_date", tradingSessionIso)
    .eq("brief_type", "am")
    .maybeSingle();
  if (amErr) return { ok: false, error: `am_brief:${amErr.message}` };

  const { data: pmBrief, error: pmErr } = await admin
    .from("daily_briefs")
    .select("brief_type, content, generated_at")
    .eq("brief_date", tradingSessionIso)
    .eq("brief_type", "pm")
    .maybeSingle();
  if (pmErr) return { ok: false, error: `pm_brief:${pmErr.message}` };

  const { data: movers, error: moversErr } = await admin
    .from("market_movers")
    .select("symbol, change_percent")
    .order("change_percent", { ascending: false })
    .limit(12);
  if (moversErr) return { ok: false, error: `movers:${moversErr.message}` };

  const { data: calendar, error: calErr } = await admin
    .from("catalyst_events")
    .select("title, event_time")
    .eq("event_date", tradingSessionIso)
    .in("verification_state", ["verified", "official"])
    .order("event_time", { ascending: true })
    .limit(8);
  if (calErr) return { ok: false, error: `calendar:${calErr.message}` };

  return {
    ok: true,
    sources: {
      tradingSessionIso,
      editionKind,
      marketSessionLabel: marketSessionLabelForKind(editionKind),
      amBrief: amBrief ?? null,
      pmBrief: pmBrief ?? null,
      movers: (movers ?? []).map((row) => ({
        symbol: String(row.symbol),
        change_percent: row.change_percent != null ? Number(row.change_percent) : null,
      })),
      calendar: (calendar ?? []).map((row) => ({
        title: String(row.title),
        event_time_et: row.event_time ? String(row.event_time).slice(0, 5) : undefined,
      })),
    },
  };
}