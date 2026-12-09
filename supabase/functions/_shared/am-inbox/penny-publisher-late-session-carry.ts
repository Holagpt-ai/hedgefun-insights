/**
 * Penny Radar publisher next-AM carry — reuses Continuation V1 session windows
 * and category qualification (same engine as late-session handoff capture).
 */

import type { RadarV22CandidateRow } from "../radar-v22/persistence-v2.ts";
import { isLateSessionSourceCategory } from "../config/late-session-source-categories.ts";
import { PENNY_MAX_OBSERVATION_AGE_MS } from "../config/penny-continuation.config.ts";
import { evaluateContinuation, resolveContinuationSessionWindow } from "../screeners/continuation-v1.ts";
import { v22CandidateToContinuationInput } from "./v22-to-continuation-input.ts";

const PENNY_PUBLISHER_NEXT_SESSION_CATEGORIES = new Set([
  "POWER_HOUR_MOMENTUM",
  "STRONG_CLOSE_NEAR_HOD",
  "AFTER_HOURS_CONTINUATION",
]);

export type PennyPublisherLateSessionCarry = {
  lateDayContinuation: boolean;
  nextSessionCarry: boolean;
};

const NONE: PennyPublisherLateSessionCarry = {
  lateDayContinuation: false,
  nextSessionCarry: false,
};

export function resolvePennyPublisherLateSessionCarry(input: {
  radarRow: RadarV22CandidateRow | null | undefined;
  sessionDate: string;
  observedAtIso: string;
  evaluationClockMs: number;
  /** True when invoked from the gated Radar market publisher path. */
  publisherCarryEvalEnabled: boolean;
}): PennyPublisherLateSessionCarry {
  if (!input.publisherCarryEvalEnabled || !input.radarRow) return NONE;
  if (input.radarRow.trading_date !== input.sessionDate) return NONE;
  if (input.radarRow.session_kind !== "market" && input.radarRow.session_kind !== "after-hours") {
    return NONE;
  }

  const observedMs = Date.parse(input.observedAtIso);
  if (!Number.isFinite(observedMs)) return NONE;
  if (input.evaluationClockMs < observedMs) return NONE;
  if (input.evaluationClockMs - observedMs > PENNY_MAX_OBSERVATION_AGE_MS) return NONE;

  const window = resolveContinuationSessionWindow(input.observedAtIso);
  if (!window || window.etDate !== input.sessionDate) return NONE;

  const inLateObservationWindow =
    input.radarRow.session_kind === "after-hours"
      ? window.isAfterHours
      : (window.isPowerHour || window.isNearClose);
  if (!inLateObservationWindow) return NONE;

  const continuation = evaluateContinuation(
    v22CandidateToContinuationInput(input.radarRow),
  );
  const qualifiedLateCategory = continuation.categories.some((category) =>
    isLateSessionSourceCategory(category) &&
    PENNY_PUBLISHER_NEXT_SESSION_CATEGORIES.has(category)
  );
  if (!qualifiedLateCategory) return NONE;

  return { lateDayContinuation: true, nextSessionCarry: true };
}