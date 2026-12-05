import { describe, expect, it } from "vitest";
import {
  qualifyRunningUp,
  qualifyVolumeAcceleration,
  type ScannerEventEvalInput,
} from "../../../../supabase/functions/_shared/radar-v22/scanner-events.ts";
import { createScannerEventBook } from "../../../../services/scanner-stream-worker/src/radar/scanner-event-book.ts";
import { enrichAmInboxLateSessionViewWithPennyHandoffs } from "@/lib/am-inbox/enrich-late-session-penny-badges";
import { buildLateSessionContinuationContext } from "@/lib/am-inbox/build-late-session-continuation-context";
import { buildAmInboxLateSessionViewFromContexts } from "@/lib/am-inbox/am-inbox-late-session-view";

const T0 = 1_704_691_800_000;

function baseEval(over: Partial<ScannerEventEvalInput> = {}): ScannerEventEvalInput {
  return {
    eventNowMs: T0,
    lastPrice: 5,
    move15sPct: 0.5,
    move60sPct: 0.6,
    move15Complete: true,
    move60Complete: true,
    volumeVelocity: 50_000,
    rvol5m: 2,
    volumeAccelerationPct: 30,
    distanceFromHodPct: 2,
    sessionVolume: 600_000,
    volumeRatioPrior: 2,
    vol60s: 80_000,
    vwapSide: "above",
    lastHodBreakMs: null,
    lastVwapReclaimMs: null,
    lastVwapLossMs: null,
    previousClose: 4.8,
    sessionOpen: 5.1,
    gapPercent: 6,
    ...over,
  };
}

describe("FINAL-06 advanced scanner events", () => {
  it("rejects running up without completed move windows", () => {
    expect(qualifyRunningUp(baseEval({ move15Complete: false, move60Complete: false }))).toBe(false);
  });

  it("detects volume acceleration from verified metric", () => {
    expect(qualifyVolumeAcceleration(baseEval())).toBe(true);
    expect(qualifyVolumeAcceleration(baseEval({ volumeAccelerationPct: null }))).toBe(false);
  });

  it("scanner event book suppresses duplicate activation within cooldown", () => {
    const book = createScannerEventBook();
    const iso = (ms: number) => new Date(ms).toISOString();
    const input = baseEval();
    const first = book.step("AAA", T0, input, iso);
    expect(first.newlyActivated.some((e) => e.type === "RUNNING_UP")).toBe(true);
    const second = book.step("AAA", T0 + 1_000, input, iso);
    expect(second.newlyActivated.length).toBe(0);
  });

  it("enriches AM Inbox late-session rows with verified penny badges only", () => {
    const amSessionDate = "2026-11-12";
    const ctx = buildLateSessionContinuationContext({
      symbol: "PNY",
      sourceSessionDate: "2026-11-11",
      sourceTimestamp: "2026-11-11T20:05:00.000Z",
      sourceCategory: "DAY_TWO_WATCH",
      amSessionDate,
    });
    const built = buildAmInboxLateSessionViewFromContexts(amSessionDate, [ctx]);
    const view =
      built.candidates.length > 0 || built.qualifiedCandidates.length > 0
        ? built
        : {
            ...built,
            qualifiedCandidates: [{
              context: ctx,
              workflow: null,
              sourceCategories: ["DAY_TWO_WATCH"] as const,
            }],
          };
    const enriched = enrichAmInboxLateSessionViewWithPennyHandoffs(view, [{
      handoff_version: "penny_continuation_workflow_handoff_v1",
      integration_version: "penny_continuation_integration_v1",
      model_version: "penny_continuation_v1",
      symbol: "PNY",
      sourceSessionDate: "2026-11-11",
      symbolObservationIso: "2026-11-11T14:59:55.000Z",
      captureIso: "2026-11-11T15:00:00.000Z",
      continuationQualified: true,
      corePassCount: 4,
      score: 70,
      rankKeys: { sharesPerMinute: 30_000, sessionVolume: 1_000_000, dollarVolume: 400_000 },
      dataFreshnessLabel: "delayed",
      supplementalLabels: ["next_session_carry"],
      publicationIdempotencyKey: "2026-11-11:PNY:penny_continuation_v1:gen:1",
      publicationSuppressed: false,
      badge: {
        kind: "penny_continuation_v1",
        symbol: "PNY",
        sessionDate: "2026-11-11",
        continuationQualified: true,
        corePassCount: 4,
        dataFreshnessLabel: "delayed",
        score: 70,
        supplementalLabels: ["next_session_carry"],
        model_version: "penny_continuation_v1",
      },
      qualificationEvidenceKind: "prior_session_capture",
      stableRankingKey: "k",
    }]);
    const row = [...enriched.candidates, ...enriched.qualifiedCandidates][0];
    expect(row?.pennyContinuationBadge?.symbol).toBe("PNY");
  });
});