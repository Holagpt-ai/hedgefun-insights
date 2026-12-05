/**
 * Producer: attach Penny publisher evidence from verified minute-bar observation windows.
 * Does not read participation_state or persisted volume_velocity_5m fields.
 */

import {
  MINUTE_MS,
  type MinuteBarSlice,
  rollingMinuteVolume,
  shareVelocity,
  wallClockWindowMinutes,
  windowEligibleForAcceleration,
} from "./intraday-participation.ts";

/** Must match `supabase/functions/_shared/radar/penny-publisher-verified-evidence-contract.ts`. */
export const PENNY_PUBLISHER_VERIFIED_EVIDENCE_BLOCK = "penny_publisher_verified_evidence" as const;

export const PENNY_PUBLISHER_EVIDENCE_SOURCE = "minute_bar_observation_windows_v1" as const;

export type PennyVelocityWindowTier = "STRONG" | "MODERATE" | "WEAK" | "NONE";

export type PennyPublisherVerifiedEvidencePayload = {
  source: typeof PENNY_PUBLISHER_EVIDENCE_SOURCE;
  session_date: string;
  observation_as_of_ms: number;
  shares_per_minute_10m: number;
  velocity_windows: Array<{
    tier: PennyVelocityWindowTier;
    sessionDate: string;
    windowEndMs: number;
    completed: true;
  }>;
};

export type PennyPublisherEvidenceLimitation =
  | "not_applicable"
  | "deferred_insufficient_minute_observations"
  | "deferred_incomplete_five_minute_windows"
  | "deferred_incomplete_ten_minute_window";

const CS1_WINDOW_MINUTES = 5;
const CS1_END_OFFSETS_MS = [10 * MINUTE_MS, 5 * MINUTE_MS, 0] as const;
const TEN_MINUTE_WINDOW = 10;

const VELOCITY_TIERS = new Set<PennyVelocityWindowTier>([
  "STRONG",
  "MODERATE",
  "WEAK",
  "NONE",
]);

function tierFromSharesPerMinute(sharesPerMinute: number): PennyVelocityWindowTier {
  if (sharesPerMinute >= 50_000) return "STRONG";
  if (sharesPerMinute >= 25_000) return "MODERATE";
  if (sharesPerMinute >= 10_000) return "WEAK";
  return "NONE";
}

function completedFiveMinuteWindow(
  bars: readonly MinuteBarSlice[],
  windowEndMs: number,
): { sharesPerMinute: number } | null {
  const fromMs = windowEndMs - CS1_WINDOW_MINUTES * MINUTE_MS;
  if (!windowEligibleForAcceleration(bars, fromMs, windowEndMs, CS1_WINDOW_MINUTES)) {
    return null;
  }
  const rollup = rollingMinuteVolume(bars, windowEndMs, CS1_WINDOW_MINUTES);
  if (!rollup) return null;
  const covered = wallClockWindowMinutes(fromMs, windowEndMs, CS1_WINDOW_MINUTES);
  if (covered < CS1_WINDOW_MINUTES) return null;
  const sharesPerMinute = shareVelocity(rollup.volume, rollup.coveredMinutes);
  if (sharesPerMinute === null) return null;
  return { sharesPerMinute };
}

export function buildPennyPublisherVerifiedEvidenceFromMinuteBars(input: {
  sessionDate: string;
  eventNowMs: number;
  bars: readonly MinuteBarSlice[];
}): {
  evidence: PennyPublisherVerifiedEvidencePayload | null;
  limitation: PennyPublisherEvidenceLimitation;
} {
  if (!Number.isFinite(input.eventNowMs) || input.bars.length === 0) {
    return { evidence: null, limitation: "deferred_insufficient_minute_observations" };
  }

  const velocityWindows: PennyPublisherVerifiedEvidencePayload["velocity_windows"] = [];
  for (const offsetMs of CS1_END_OFFSETS_MS) {
    const windowEndMs = input.eventNowMs - offsetMs;
    const completed = completedFiveMinuteWindow(input.bars, windowEndMs);
    if (!completed) {
      return { evidence: null, limitation: "deferred_incomplete_five_minute_windows" };
    }
    const tier = tierFromSharesPerMinute(completed.sharesPerMinute);
    if (!VELOCITY_TIERS.has(tier)) {
      return { evidence: null, limitation: "deferred_incomplete_five_minute_windows" };
    }
    velocityWindows.push({
      tier,
      sessionDate: input.sessionDate,
      windowEndMs,
      completed: true,
    });
  }

  const tenFromMs = input.eventNowMs - TEN_MINUTE_WINDOW * MINUTE_MS;
  if (!windowEligibleForAcceleration(input.bars, tenFromMs, input.eventNowMs, TEN_MINUTE_WINDOW)) {
    return { evidence: null, limitation: "deferred_incomplete_ten_minute_window" };
  }
  const tenRollup = rollingMinuteVolume(input.bars, input.eventNowMs, TEN_MINUTE_WINDOW);
  if (!tenRollup) {
    return { evidence: null, limitation: "deferred_incomplete_ten_minute_window" };
  }
  const tenCovered = wallClockWindowMinutes(tenFromMs, input.eventNowMs, TEN_MINUTE_WINDOW);
  if (tenCovered < TEN_MINUTE_WINDOW) {
    return { evidence: null, limitation: "deferred_incomplete_ten_minute_window" };
  }
  const sharesPerMinute10m = shareVelocity(tenRollup.volume, tenRollup.coveredMinutes);
  if (sharesPerMinute10m === null) {
    return { evidence: null, limitation: "deferred_incomplete_ten_minute_window" };
  }

  return {
    evidence: {
      source: PENNY_PUBLISHER_EVIDENCE_SOURCE,
      session_date: input.sessionDate,
      observation_as_of_ms: input.eventNowMs,
      shares_per_minute_10m: sharesPerMinute10m,
      velocity_windows: velocityWindows,
    },
    limitation: "not_applicable",
  };
}

export function mergePromotionReasonWithPennyPublisherEvidence(
  promotionReason: Record<string, unknown> | null | undefined,
  evidence: PennyPublisherVerifiedEvidencePayload | null,
): Record<string, unknown> | null {
  if (!evidence && (!promotionReason || Object.keys(promotionReason).length === 0)) {
    return null;
  }
  const merged: Record<string, unknown> = promotionReason ? { ...promotionReason } : {};
  if (evidence) {
    merged[PENNY_PUBLISHER_VERIFIED_EVIDENCE_BLOCK] = {
      source: evidence.source,
      session_date: evidence.session_date,
      observation_as_of_ms: evidence.observation_as_of_ms,
      shares_per_minute_10m: evidence.shares_per_minute_10m,
      velocity_windows: evidence.velocity_windows,
    };
  }
  return merged;
}