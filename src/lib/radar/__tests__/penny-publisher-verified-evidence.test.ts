import { describe, expect, it } from "vitest";
import {
  buildPennyPublisherVerifiedEvidenceFromMinuteBars,
  mergePromotionReasonWithPennyPublisherEvidence,
  PENNY_PUBLISHER_VERIFIED_EVIDENCE_BLOCK,
} from "../penny-publisher-verified-evidence.ts";
import { MINUTE_MS, type MinuteBarSlice } from "../intraday-participation.ts";

const SESSION = "2026-12-05";
const END_MS = Date.parse("2026-12-05T15:00:00.000Z");

function minuteBars(highSharesPerMinute: number): MinuteBarSlice[] {
  const bars: MinuteBarSlice[] = [];
  for (let i = 20; i >= 0; i--) {
    const startMs = END_MS - i * MINUTE_MS;
    bars.push({
      startMs,
      volume: highSharesPerMinute,
      dollarVolume: highSharesPerMinute,
    });
  }
  return bars;
}

describe("penny publisher verified evidence producer", () => {
  it("builds CS1 windows and 10m velocity from minute bars", () => {
    const { evidence, limitation } = buildPennyPublisherVerifiedEvidenceFromMinuteBars({
      sessionDate: SESSION,
      eventNowMs: END_MS,
      bars: minuteBars(50_000),
    });
    expect(limitation).toBe("not_applicable");
    expect(evidence?.velocity_windows.length).toBe(3);
    expect(evidence?.shares_per_minute_10m).toBeGreaterThanOrEqual(25_000);
    const merged = mergePromotionReasonWithPennyPublisherEvidence(
      { version: "v1", primaryEvent: null, supportingEvents: [], triggerTimestamp: null, evidenceSnapshot: null },
      evidence,
    );
    expect(merged?.[PENNY_PUBLISHER_VERIFIED_EVIDENCE_BLOCK]).toBeTruthy();
  });

  it("defers when retention covers only twelve minutes but windows need fifteen", () => {
    const bars: MinuteBarSlice[] = [];
    for (let i = 12; i >= 0; i--) {
      bars.push({
        startMs: END_MS - i * MINUTE_MS,
        volume: 50_000,
        dollarVolume: 50_000,
      });
    }
    const { limitation } = buildPennyPublisherVerifiedEvidenceFromMinuteBars({
      sessionDate: SESSION,
      eventNowMs: END_MS,
      bars,
    });
    expect(limitation).toBe("deferred_incomplete_five_minute_windows");
  });

  it("defers when minute history is insufficient", () => {
    const { evidence, limitation } = buildPennyPublisherVerifiedEvidenceFromMinuteBars({
      sessionDate: SESSION,
      eventNowMs: END_MS,
      bars: [],
    });
    expect(evidence).toBeNull();
    expect(limitation).toBe("deferred_insufficient_minute_observations");
  });
});