import { CATALYST_FEED_VERIFICATION_STATE } from "@/lib/catalyst/catalyst-feed-verification";

/** Public catalyst calendar rows must use the feed contract verification state. */
export const NEWSLETTER_CALENDAR_VERIFICATION_STATES = [CATALYST_FEED_VERIFICATION_STATE] as const;

/** Reject movers rows older than this for newsletter presentation (delayed data; no provider refetch). */
export const NEWSLETTER_MOVERS_MAX_AGE_MS = 36 * 60 * 60 * 1000;

export type MarketMoverRow = {
  symbol: string;
  change_percent: number | null;
  session_date?: string | null;
  updated_at?: string | null;
};

export function filterFreshNewsletterMovers(
  rows: readonly MarketMoverRow[],
  input: { tradingSessionIso: string; nowMs?: number },
): { movers: MarketMoverRow[]; stale: boolean; reason: string | null } {
  const nowMs = input.nowMs ?? Date.now();
  const session = input.tradingSessionIso.slice(0, 10);
  const sessionRows = rows.filter((row) => (row.session_date ?? "").slice(0, 10) === session);
  if (sessionRows.length === 0) {
    return { movers: [], stale: true, reason: "no_movers_for_session" };
  }

  const freshest = sessionRows.reduce<number | null>((max, row) => {
    const ms = row.updated_at ? Date.parse(row.updated_at) : NaN;
    if (!Number.isFinite(ms)) return max;
    return max == null ? ms : Math.max(max, ms);
  }, null);

  if (freshest == null || nowMs - freshest > NEWSLETTER_MOVERS_MAX_AGE_MS) {
    return { movers: [], stale: true, reason: "movers_stale" };
  }

  return {
    movers: sessionRows
      .slice()
      .sort((a, b) => (Number(b.change_percent) || 0) - (Number(a.change_percent) || 0))
      .slice(0, 12),
    stale: false,
    reason: null,
  };
}