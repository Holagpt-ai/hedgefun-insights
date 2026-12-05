import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { capturePennyContinuationHandoffsFromV22 } from "./capture-penny-continuation-from-v22.ts";
import { MINUTE_MS } from "../../../../src/lib/radar/intraday-participation.ts";
import {
  buildPennyPublisherVerifiedEvidenceFromMinuteBars,
  mergePromotionReasonWithPennyPublisherEvidence,
  PENNY_PUBLISHER_VERIFIED_EVIDENCE_BLOCK,
} from "../../../../src/lib/radar/penny-publisher-verified-evidence.ts";
import { resolvePromotionReasonPayload } from "../../../../services/scanner-stream-worker/src/radar/persist_v2.ts";
import type { RadarV22CandidateRow } from "../radar-v22/persistence-v2.ts";
import { clearPennyContinuationLifecycleState } from "../screeners/penny-continuation-v1.ts";

const SESSION = "2026-12-05";
const END_MS = Date.parse("2026-12-05T15:00:00.000Z");

function minuteBars(): { startMs: number; volume: number; dollarVolume: number }[] {
  const bars = [];
  for (let i = 20; i >= 0; i--) {
    bars.push({
      startMs: END_MS - i * MINUTE_MS,
      volume: 50_000,
      dollarVolume: 50_000,
    });
  }
  return bars;
}

Deno.test("producer → promotion_reason → publisher qualifies and persists", async () => {
  clearPennyContinuationLifecycleState();
  const bars = minuteBars();
  const { evidence } = buildPennyPublisherVerifiedEvidenceFromMinuteBars({
    sessionDate: SESSION,
    eventNowMs: END_MS,
    bars,
  });
  assertEquals(evidence !== null, true);

  const promotion = mergePromotionReasonWithPennyPublisherEvidence(
    { version: "v1", primaryEvent: null, supportingEvents: [], triggerTimestamp: null, evidenceSnapshot: null },
    evidence,
  );

  const producerRow = {
    symbol: "PNY",
    trading_date: SESSION,
    session_kind: "market",
    last_price: 0.85,
    provider_as_of: new Date(END_MS - 5_000).toISOString(),
    session_volume: 2_000_000,
    session_high: 0.9,
    session_low: 0.7,
    distance_from_hod_pct: 5,
    vwap_side: "above",
    volume_acceleration_pct: 20,
    time_adjusted_rvol: 2.5,
    previous_close: 0.787,
    radar_engine_events: [
      { type: "RE_ACCELERATION", event_at: new Date(END_MS - 90_000).toISOString() },
      { type: "SECOND_LEG", event_at: new Date(END_MS - 45_000).toISOString() },
    ],
    last_vwap_reclaim_at: new Date(END_MS - 120_000).toISOString(),
    promotion_reason: promotion,
  } as RadarV22CandidateRow;

  const workerPayload = resolvePromotionReasonPayload({
    tradingDate: SESSION,
    sessionKind: "market",
    radarEvent: {
      promotionReason: {
        version: "v1",
        primaryEvent: null,
        supportingEvents: [],
        triggerTimestamp: null,
        evidenceSnapshot: null,
      },
    },
    participation: null,
    metrics: {
      lastBarEndMs: END_MS,
    } as never,
    eventNowMs: END_MS,
    minuteBars: bars,
    lastPrice: 0.85,
  });
  const workerRecord = workerPayload as Record<string, unknown>;
  assertEquals(workerRecord[PENNY_PUBLISHER_VERIFIED_EVIDENCE_BLOCK] !== undefined, true);

  let persisted = 0;
  const summary = await capturePennyContinuationHandoffsFromV22({
    env: () => "true",
    tradingDate: SESSION,
    sessionKind: "regular",
    syncedAt: new Date(END_MS).toISOString(),
    generationId: "gen-producer",
    candidates: [producerRow],
    marketFeedTelemetry: { marketDataFeedMode: "delayed", feedTelemetryStale: false },
    persistRows: async (rows) => {
      persisted = rows.length;
      return {
        attempted: rows.length,
        applied: rows.length,
        inserted: rows.length,
        updated: 0,
        already_current: 0,
        rejected: 0,
        transport_failures: 0,
        outcomes: [],
      };
    },
  });
  assertEquals(summary.stop_reason, "persisted");
  assertEquals(persisted >= 1, true);
  assertEquals(summary.publisher_evidence_limitation, "none");
});