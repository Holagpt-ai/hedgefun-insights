import { CATALYST_FEED_VERIFICATION_STATE } from "@/lib/catalyst/catalyst-feed-verification";

/** Public catalyst calendar rows must use the feed contract verification state. */
export const NEWSLETTER_CALENDAR_VERIFICATION_STATES = [CATALYST_FEED_VERIFICATION_STATE] as const;

/** Reject movers rows older than this for newsletter presentation (delayed data; no provider refetch). */
export const NEWSLETTER_MOVERS_MAX_AGE_MS = 36 * 60 * 60 * 1000;

/** Allow modest clock skew before treating `updated_at` as materially in the future. */
export const NEWSLETTER_MOVERS_FUTURE_SKEW_MS = 5 * 60 * 1000;

export type MarketMoverRow = {
  symbol: string;
  change_percent: number | null;
  session_date?: string | null;
  updated_at?: string | null;
};

export function parseMoverUpdatedAtMs(updatedAt: string | null | undefined): number | null {
  if (updatedAt == null || typeof updatedAt !== "string" || !updatedAt.trim()) return null;
  const ms = Date.parse(updatedAt.trim());
  return Number.isFinite(ms) ? ms : null;
}

export function isFreshNewsletterMoverRow(
  row: MarketMoverRow,
  input: { nowMs: number; maxAgeMs?: number; futureSkewMs?: number },
): boolean {
  const updatedMs = parseMoverUpdatedAtMs(row.updated_at);
  if (updatedMs === null) return false;
  const maxAge = input.maxAgeMs ?? NEWSLETTER_MOVERS_MAX_AGE_MS;
  const futureSkew = input.futureSkewMs ?? NEWSLETTER_MOVERS_FUTURE_SKEW_MS;
  if (updatedMs > input.nowMs + futureSkew) return false;
  if (input.nowMs - updatedMs > maxAge) return false;
  return true;
}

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

  const freshRows = sessionRows.filter((row) => isFreshNewsletterMoverRow(row, { nowMs }));
  if (freshRows.length === 0) {
    return { movers: [], stale: true, reason: "movers_stale" };
  }

  return {
    movers: freshRows
      .slice()
      .sort((a, b) => (Number(b.change_percent) || 0) - (Number(a.change_percent) || 0))
      .slice(0, 12),
    stale: false,
    reason: null,
  };
}