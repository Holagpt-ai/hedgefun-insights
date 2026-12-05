/**
 * Optional Penny publisher verified velocity evidence carried on Radar rows.
 * Does not synthesize CS1 windows or 10m shares/min from participation or 5m velocity.
 */

import type { RadarV22CandidateRow } from "../radar-v22/persistence-v2.ts";
import type { PennyContinuationDiscoveredCandidate } from "../screeners/penny-continuation-integration-types.ts";
import type {
  PennyContinuationInput,
  PennyVelocityWindowTier,
} from "../screeners/penny-continuation-types.ts";
import { isFiniteNumber } from "../screeners/screener-contract-lite.ts";

export { PENNY_PUBLISHER_VERIFIED_EVIDENCE_BLOCK } from "../../../../src/lib/radar/penny-publisher-verified-evidence.ts";
import { PENNY_PUBLISHER_VERIFIED_EVIDENCE_BLOCK } from "../../../../src/lib/radar/penny-publisher-verified-evidence.ts";

const VELOCITY_TIERS = new Set<PennyVelocityWindowTier>([
  "STRONG",
  "MODERATE",
  "WEAK",
  "NONE",
]);

export type PennyPublisherVerifiedEvidence = {
  verifiedVelocityWindows: NonNullable<PennyContinuationInput["velocityWindows"]>;
  verifiedSharesPerMinute10m: number;
  evidenceSource: string;
};

export type PennyPublisherEvidenceLimitation =
  | "none"
  | "missing_row_evidence"
  | "invalid_row_evidence_shape";

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseVelocityWindows(
  raw: unknown,
  sessionDate: string,
): NonNullable<PennyContinuationInput["velocityWindows"]> | null {
  if (!Array.isArray(raw) || raw.length < 3) return null;
  const out: NonNullable<PennyContinuationInput["velocityWindows"]> = [];
  for (const item of raw) {
    if (!isRecord(item)) return null;
    const tier = item.tier;
    const windowEndMs = item.windowEndMs;
    const completed = item.completed;
    const itemSession = item.sessionDate;
    if (typeof tier !== "string" || !VELOCITY_TIERS.has(tier as PennyVelocityWindowTier)) {
      return null;
    }
    if (typeof windowEndMs !== "number" || !Number.isFinite(windowEndMs)) return null;
    if (completed !== true) return null;
    if (typeof itemSession !== "string" || itemSession !== sessionDate) return null;
    out.push({
      tier: tier as PennyVelocityWindowTier,
      windowEndMs,
      completed: true,
      sessionDate,
    });
  }
  return out.length >= 3 ? out : null;
}

export function readPennyPublisherVerifiedEvidenceFromRadarRow(
  row: RadarV22CandidateRow,
): PennyPublisherVerifiedEvidence | null {
  const promotion = row.promotion_reason;
  if (!isRecord(promotion)) return null;

  const block = promotion[PENNY_PUBLISHER_VERIFIED_EVIDENCE_BLOCK];
  if (!isRecord(block)) return null;

  const source = block.source ?? block.evidence_source;
  if (typeof source !== "string" || !source.trim()) return null;

  const windows = parseVelocityWindows(
    block.velocity_windows ?? block.velocityWindows,
    row.trading_date,
  );
  if (!windows) return null;

  const shares = block.shares_per_minute_10m ?? block.sharesPerMinute10m ??
    block.verifiedSharesPerMinute10m;
  if (!isFiniteNumber(shares) || shares < 0) return null;

  return {
    verifiedVelocityWindows: windows,
    verifiedSharesPerMinute10m: shares,
    evidenceSource: source.trim(),
  };
}

export function pennyCandidatesFromRadarRowsWithPublisherEvidence(
  rows: readonly RadarV22CandidateRow[],
): PennyContinuationDiscoveredCandidate[] {
  return rows.map((row) => {
    const evidence = readPennyPublisherVerifiedEvidenceFromRadarRow(row);
    return {
      symbol: row.symbol,
      radarRow: row,
      ...(evidence
        ? {
          verifiedVelocityWindows: evidence.verifiedVelocityWindows,
          verifiedSharesPerMinute10m: evidence.verifiedSharesPerMinute10m,
        }
        : {}),
    };
  });
}

export function summarizePennyPublisherEvidenceLimitation(
  candidates: readonly PennyContinuationDiscoveredCandidate[],
): PennyPublisherEvidenceLimitation {
  if (candidates.length === 0) return "none";
  const withEvidence = candidates.some(
    (c) =>
      (c.verifiedVelocityWindows?.length ?? 0) >= 3 &&
      isFiniteNumber(c.verifiedSharesPerMinute10m),
  );
  return withEvidence ? "none" : "missing_row_evidence";
}