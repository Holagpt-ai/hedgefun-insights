/**
 * Ensures radar-worker-bridge Penny paths do not import outside supabase/functions.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { PENNY_PUBLISHER_VERIFIED_EVIDENCE_BLOCK } from "../_shared/am-inbox/penny-continuation-publisher-evidence.ts";
import { readPennyPublisherVerifiedEvidenceFromRadarRow } from "../_shared/am-inbox/penny-continuation-publisher-evidence.ts";
import type { RadarV22CandidateRow } from "../_shared/radar-v22/persistence-v2.ts";

Deno.test("penny publisher evidence module resolves under supabase/functions only", () => {
  assertEquals(PENNY_PUBLISHER_VERIFIED_EVIDENCE_BLOCK, "penny_publisher_verified_evidence");
  const row = {
    symbol: "TEST",
    trading_date: "2026-12-05",
    promotion_reason: {
      [PENNY_PUBLISHER_VERIFIED_EVIDENCE_BLOCK]: null,
    },
  } as unknown as RadarV22CandidateRow;
  assertEquals(readPennyPublisherVerifiedEvidenceFromRadarRow(row), null);
});