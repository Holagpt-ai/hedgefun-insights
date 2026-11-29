/**
 * Read current Radar V2 candidate intraday metrics for screener publication overlay.
 * Fail-closed on error; no provider HTTP.
 */

import type { IntradayMetricDonor } from "./screener-radar-intraday-overlay.ts";
import type { RadarOverlayDbClient } from "./load-radar-previous-close-overlay.ts";

const OVERLAY_PAGE = 1000;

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

/** Fail closed to empty overlay on any read error. */
export async function loadRadarIntradayMetricOverlay(
  sb: RadarOverlayDbClient,
): Promise<IntradayMetricDonor[]> {
  const out: IntradayMetricDonor[] = [];
  try {
    const feedRes = await sb
      .from("radar_v22_feed_state")
      .select("v2_generation_id")
      .eq("state_key", "current")
      .limit(1);
    if (feedRes.error || !feedRes.data?.length) return out;
    const generationId = feedRes.data[0].v2_generation_id;
    if (typeof generationId !== "string" || !generationId) return out;

    let from = 0;
    while (true) {
      const page = await sb
        .from("radar_v22_candidates")
        .select("symbol,provider_as_of,rvol_5m")
        .eq("generation_id", generationId)
        .range(from, from + OVERLAY_PAGE - 1);
      if (page.error || !page.data) return out;
      for (const row of page.data) {
        const donor = donorFromRow(row);
        if (donor) out.push(donor);
      }
      if (page.data.length < OVERLAY_PAGE) break;
      from += OVERLAY_PAGE;
    }
  } catch {
    return out;
  }
  return out;
}