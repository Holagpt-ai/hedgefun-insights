import type { SupabaseClient } from "@supabase/supabase-js";
import {
  type LoadedEditionSources,
  marketSessionLabelForKind,
  resolveNewsletterEditionKind,
} from "@/lib/newsletter/edition-sources";
import {
  filterFreshNewsletterMovers,
  NEWSLETTER_CALENDAR_VERIFICATION_STATES,
} from "@/lib/newsletter/movers-freshness";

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

  const { data: moversRaw, error: moversErr } = await admin
    .from("market_movers")
    .select("symbol, change_percent, session_date, updated_at")
    .eq("session_date", tradingSessionIso)
    .order("change_percent", { ascending: false })
    .limit(24);
  if (moversErr) return { ok: false, error: `movers:${moversErr.message}` };

  const moversFiltered = filterFreshNewsletterMovers(moversRaw ?? [], {
    tradingSessionIso,
    nowMs: input?.nowMs,
  });

  const { data: calendar, error: calErr } = await admin
    .from("catalyst_events")
    .select("title, event_time")
    .eq("event_date", tradingSessionIso)
    .in("verification_state", [...NEWSLETTER_CALENDAR_VERIFICATION_STATES])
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
      movers: moversFiltered.movers.map((row) => ({
        symbol: String(row.symbol),
        change_percent: row.change_percent != null ? Number(row.change_percent) : null,
      })),
      moversFreshness: {
        stale: moversFiltered.stale,
        reason: moversFiltered.reason,
      },
      calendarFreshness: {
        count: (calendar ?? []).length,
      },
      calendar: (calendar ?? []).map((row) => ({
        title: String(row.title),
        event_time_et: row.event_time ? String(row.event_time).slice(0, 5) : undefined,
      })),
    },
  };
}