import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import type { RadarV22CandidateRow } from "../radar-v22/persistence-v2.ts";
import {
  PENNY_PUBLISHER_VERIFIED_EVIDENCE_BLOCK,
  pennyCandidatesFromRadarRowsWithPublisherEvidence,
  readPennyPublisherVerifiedEvidenceFromRadarRow,
} from "./penny-continuation-publisher-evidence.ts";

const SESSION = "2026-12-05";
const NOW = Date.parse("2026-12-05T15:00:00.000Z");

Deno.test("publisher evidence — missing block returns null", () => {
  const row = { trading_date: SESSION, promotion_reason: null } as RadarV22CandidateRow;
  assertEquals(readPennyPublisherVerifiedEvidenceFromRadarRow(row), null);
});

Deno.test("publisher evidence — structured block maps to candidate fields", () => {
  const row = {
    trading_date: SESSION,
    promotion_reason: {
      [PENNY_PUBLISHER_VERIFIED_EVIDENCE_BLOCK]: {
        source: "completed_observation_windows_v1",
        shares_per_minute_10m: 40_000,
        velocity_windows: [
          { tier: "MODERATE", sessionDate: SESSION, windowEndMs: NOW - 180_000, completed: true },
          { tier: "STRONG", sessionDate: SESSION, windowEndMs: NOW - 120_000, completed: true },
          { tier: "STRONG", sessionDate: SESSION, windowEndMs: NOW - 60_000, completed: true },
        ],
      },
    },
  } as RadarV22CandidateRow;

  const candidates = pennyCandidatesFromRadarRowsWithPublisherEvidence([row]);
  assertEquals(candidates.length, 1);
  assertEquals(candidates[0]?.verifiedSharesPerMinute10m, 40_000);
  assertEquals(candidates[0]?.verifiedVelocityWindows?.length, 3);
});