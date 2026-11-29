/**
 * Read current Radar V2 candidate intraday metrics for screener publication overlay.
 * Bounded, fail-closed; no provider HTTP. Partial reads are never returned.
 */

import type { IntradayMetricDonor } from "./screener-radar-intraday-overlay.ts";

/** Hard cap on optional overlay DB work during scanner finalize. */
export const RADAR_INTRADAY_OVERLAY_DEADLINE_MS = 2_500;
/** Fallback cap when publication symbols are unknown (should not run in production finalize). */
export const RADAR_INTRADAY_OVERLAY_MAX_PAGES = 2;
const OVERLAY_PAGE = 500;

export type RadarIntradayOverlayDbClient = {
  from: (table: string) => {
    select: (cols: string) => RadarIntradayOverlayQuery;
  };
};

type RadarIntradayOverlayQuery = {
  eq: (col: string, value: string) => RadarIntradayOverlayQuery;
  in: (col: string, values: readonly string[]) => RadarIntradayOverlayQuery;
  limit: (
    n: number,
  ) => PromiseLike<{ data: Array<Record<string, unknown>> | null; error: { message: string } | null }>;
  range: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: Array<Record<string, unknown>> | null; error: { message: string } | null }>;
};

export type LoadRadarIntradayOverlayOpts = {
  symbols?: readonly string[];
  deadlineMs?: number;
  startedAtMs?: number;
};

function finiteRvol5m(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100) / 100;
}

function donorFromRow(row: Record<string, unknown>): IntradayMetricDonor | null {
  const symbol = typeof row.symbol === "string"
    ? row.symbol.trim().toUpperCase()
    : null;
  const provider_as_of = typeof row.provider_as_of === "string"
    ? row.provider_as_of
    : null;
  if (!symbol || !provider_as_of) return null;
  const rvol_5m = finiteRvol5m(row.rvol_5m);
  if (rvol_5m === null) return null;
  return { symbol, provider_as_of, rvol_5m };
}

function deadlineExceeded(startedAtMs: number, deadlineMs: number): boolean {
  return Date.now() - startedAtMs >= deadlineMs;
}

function normalizeSymbols(symbols: readonly string[] | undefined): string[] {
  if (!symbols?.length) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of symbols) {
    const sym = typeof raw === "string" ? raw.trim().toUpperCase() : "";
    if (!sym || seen.has(sym)) continue;
    seen.add(sym);
    out.push(sym);
  }
  return out;
}

/**
 * Fail closed to empty overlay on any read error, deadline expiry, or partial failure.
 */
export async function loadRadarIntradayMetricOverlay(
  sb: RadarIntradayOverlayDbClient,
  opts: LoadRadarIntradayOverlayOpts = {},
): Promise<IntradayMetricDonor[]> {
  const startedAtMs = opts.startedAtMs ?? Date.now();
  const deadlineMs = opts.deadlineMs ?? RADAR_INTRADAY_OVERLAY_DEADLINE_MS;
  const symbols = normalizeSymbols(opts.symbols);

  try {
    if (deadlineExceeded(startedAtMs, deadlineMs)) return [];

    const feedRes = await sb
      .from("radar_v22_feed_state")
      .select("v2_generation_id")
      .eq("state_key", "current")
      .limit(1);
    if (feedRes.error || !feedRes.data?.length || deadlineExceeded(startedAtMs, deadlineMs)) {
      return [];
    }
    const generationId = feedRes.data[0].v2_generation_id;
    if (typeof generationId !== "string" || !generationId) return [];

    if (symbols.length > 0) {
      const page = await sb
        .from("radar_v22_candidates")
        .select("symbol,provider_as_of,rvol_5m")
        .eq("generation_id", generationId)
        .in("symbol", symbols)
        .limit(Math.min(symbols.length * 2, 300));
      if (page.error || deadlineExceeded(startedAtMs, deadlineMs) || !page.data) {
        return [];
      }
      const allowed = new Set(symbols);
      const out: IntradayMetricDonor[] = [];
      for (const row of page.data) {
        const donor = donorFromRow(row);
        if (!donor || !allowed.has(donor.symbol)) continue;
        out.push(donor);
      }
      return out;
    }

    const out: IntradayMetricDonor[] = [];
    let from = 0;
    let pages = 0;
    while (pages < RADAR_INTRADAY_OVERLAY_MAX_PAGES) {
      if (deadlineExceeded(startedAtMs, deadlineMs)) return [];
      const page = await sb
        .from("radar_v22_candidates")
        .select("symbol,provider_as_of,rvol_5m")
        .eq("generation_id", generationId)
        .range(from, from + OVERLAY_PAGE - 1);
      if (page.error || !page.data) return [];
      for (const row of page.data) {
        const donor = donorFromRow(row);
        if (donor) out.push(donor);
      }
      if (page.data.length < OVERLAY_PAGE) return out;
      from += OVERLAY_PAGE;
      pages += 1;
    }
    return [];
  } catch {
    return [];
  }
}