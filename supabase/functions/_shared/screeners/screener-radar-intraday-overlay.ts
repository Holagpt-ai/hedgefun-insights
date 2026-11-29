/**
 * Edge parity with src/lib/screeners/screener-radar-intraday-overlay.ts —
 * merges Radar V2 intraday RVOL onto screener rows without refetching providers.
 */

import { parseTimestampMs } from "./screener-contract-lite.ts";
import { resolveSyncSessionKind } from "./session-sync-context.ts";

export const SCREENER_INTRADAY_OVERLAY_MAX_SKEW_MS = 20 * 60_000;

export type IntradayMetricDonor = {
  symbol: string;
  provider_as_of: string;
  rvol_5m: number | null;
  vol_velocity?: number | null;
  time_adjusted_rvol?: number | null;
  volume_acceleration_pct?: number | null;
};

export type IntradayOverlayTarget = {
  symbol: string;
  provider_as_of: string;
};

function finiteMetric(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

function easternTradingDate(iso: string | null | undefined): string | null {
  const ms = parseTimestampMs(iso);
  if (ms === null) return null;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(ms));
}

function providerSkewMs(
  targetIso: string | null | undefined,
  donorIso: string | null | undefined,
): number | null {
  const targetMs = parseTimestampMs(targetIso);
  const donorMs = parseTimestampMs(donorIso);
  if (targetMs === null || donorMs === null) return null;
  return Math.abs(targetMs - donorMs);
}

export function intradayOverlayTradingSessionCoherent(
  targetIso: string | null | undefined,
  donorIso: string | null | undefined,
): boolean {
  const targetMs = parseTimestampMs(targetIso);
  const donorMs = parseTimestampMs(donorIso);
  if (targetMs === null || donorMs === null) return false;
  return resolveSyncSessionKind(targetMs) === resolveSyncSessionKind(donorMs);
}

export function intradayOverlayObservationCoherent(
  target: Pick<IntradayOverlayTarget, "provider_as_of">,
  donor: Pick<IntradayMetricDonor, "provider_as_of">,
): boolean {
  if (!intradayOverlayTradingSessionCoherent(target.provider_as_of, donor.provider_as_of)) {
    return false;
  }

  const targetDate = easternTradingDate(target.provider_as_of);
  const donorDate = easternTradingDate(donor.provider_as_of);
  if (!targetDate || !donorDate || targetDate !== donorDate) return false;

  const skew = providerSkewMs(target.provider_as_of, donor.provider_as_of);
  if (skew === null) return false;
  return skew <= SCREENER_INTRADAY_OVERLAY_MAX_SKEW_MS;
}

function donorFreshnessMs(donor: IntradayMetricDonor): number {
  return parseTimestampMs(donor.provider_as_of) ?? -Infinity;
}

export function selectCoherentIntradayDonorForTarget(
  target: IntradayOverlayTarget,
  donors: readonly IntradayMetricDonor[],
): IntradayMetricDonor | null {
  const sym = target.symbol.trim().toUpperCase();
  let best: IntradayMetricDonor | null = null;
  let bestMs = -Infinity;

  for (const donor of donors) {
    if (donor.symbol?.trim().toUpperCase() !== sym) continue;
    if (!intradayOverlayObservationCoherent(target, donor)) continue;
    const ms = donorFreshnessMs(donor);
    if (ms > bestMs) {
      bestMs = ms;
      best = donor;
    }
  }

  return best;
}

export function overlayCanonicalIntradayMetrics<T extends IntradayOverlayTarget>(
  rows: readonly T[],
  donors: readonly IntradayMetricDonor[],
): Array<T & { rvol_5m?: number | null }> {
  if (rows.length === 0 || donors.length === 0) return [...rows];

  return rows.map((row) => {
    const donor = selectCoherentIntradayDonorForTarget(row, donors);
    if (!donor) return { ...row };

    const next = { ...row } as T & { rvol_5m?: number | null };
    if (finiteMetric(next.rvol_5m) === null && finiteMetric(donor.rvol_5m) !== null) {
      next.rvol_5m = donor.rvol_5m;
    }
    return next;
  });
}