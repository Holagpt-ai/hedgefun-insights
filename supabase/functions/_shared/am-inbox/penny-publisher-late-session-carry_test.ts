import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import type { RadarV22CandidateRow } from "../radar-v22/persistence-v2.ts";
import {
  PENNY_DOCUMENTED_PROVIDER_DELAY_MS,
  PENNY_MAX_OBSERVATION_AGE_MS,
} from "../config/penny-continuation.config.ts";
import { PENNY_PUBLISHER_VERIFIED_EVIDENCE_BLOCK } from "./penny-continuation-publisher-evidence.ts";
import { resolvePennyPublisherLateSessionCarry } from "./penny-publisher-late-session-carry.ts";
import { firstAmSessionDateAfterSource } from "./late-session-expiry.ts";
import { computePennyHandoffValidWindow } from "./penny-continuation-workflow-expiry.ts";
import { adaptDiscoveredCandidateToPennyInput } from "../screeners/penny-continuation-market-adapter.ts";

const SESSION = "2026-11-11";

type CarryInput = Parameters<typeof resolvePennyPublisherLateSessionCarry>[0];

function carryInput(
  iso: string,
  extra: Partial<CarryInput> & { radarOverrides?: Partial<RadarV22CandidateRow> } = {},
): CarryInput {
  const obsMs = extra.symbolObservationMs ?? Date.parse(iso);
  const evalMs = extra.evaluationClockMs ?? obsMs + 3_000;
  const sessionDate = extra.sessionDate ?? SESSION;
  const { radarOverrides, radarRow, ...rest } = extra;
  return {
    ...rest,
    sessionDate,
    observedAtIso: iso,
    symbolObservationMs: obsMs,
    evaluationClockMs: evalMs,
    generationSyncMs: rest.generationSyncMs ?? evalMs,
    generationSyncIso: rest.generationSyncIso ?? new Date(evalMs).toISOString(),
    verifiedExpectedProviderDelayMs: "verifiedExpectedProviderDelayMs" in extra
      ? extra.verifiedExpectedProviderDelayMs ?? null
      : 0,
    dataDeliveryPolicy: "dataDeliveryPolicy" in extra
      ? extra.dataDeliveryPolicy ?? null
      : "near_real_time",
    publisherCarryEvalEnabled: rest.publisherCarryEvalEnabled ?? true,
    radarRow: radarRow === null
      ? null
      : (radarRow ?? radarRowAtUtcIso(iso, {
        ...(radarOverrides ?? {}),
        ...(sessionDate !== SESSION ? { trading_date: sessionDate } : {}),
      })),
  };
}

function verifiedWindows(sessionDate: string, endMs: number) {
  return [
    { tier: "MODERATE" as const, sessionDate, windowEndMs: endMs - 180_000, completed: true },
    { tier: "STRONG" as const, sessionDate, windowEndMs: endMs - 120_000, completed: true },
    { tier: "STRONG" as const, sessionDate, windowEndMs: endMs - 60_000, completed: true },
  ];
}

function radarRowAtUtcIso(iso: string, over: Partial<RadarV22CandidateRow> = {}): RadarV22CandidateRow {
  const obsMs = Date.parse(iso);
  return {
    generation_id: "gen-radar",
    trading_date: SESSION,
    session_kind: "market",
    symbol: "PNY",
    lifecycle: "ACTIVE",
    signal_status: "EXPLOSIVE",
    last_price: 0.85,
    last_price_at: iso,
    move_15s_pct: null,
    move_60s_pct: 5,
    volume_5s: 0,
    volume_15s: 0,
    volume_60s: 0,
    session_volume: 8_000_000,
    dollar_volume_60s: 0,
    acceleration_5m: 35,
    rvol_5m: 4,
    volume_velocity: 55_000,
    volume_acceleration_pct: 45,
    session_high: 0.88,
    session_low: 0.7,
    distance_from_hod_pct: 2,
    session_vwap: 0.82,
    vwap_side: "above",
    geometry_partial: false,
    vwap_partial: false,
    last_new_hod_at: null,
    last_hod_attempt_at: null,
    last_hod_break_at: null,
    last_hod_reject_at: null,
    last_vwap_cross_at: null,
    last_vwap_reclaim_at: new Date(obsMs - 120_000).toISOString(),
    last_vwap_loss_at: null,
    freshness_class: "fresh",
    freshness_age_ms: 0,
    last_volume_burst_at: null,
    last_price_move_at: null,
    last_acceleration_at: null,
    promoted_at: null,
    lifecycle_entered_at: null,
    provider_as_of: iso,
    primary_scanner_event: "RE_ACCELERATION",
    primary_scanner_event_at: iso,
    scanner_events: [],
    promotion_reason: {
      [PENNY_PUBLISHER_VERIFIED_EVIDENCE_BLOCK]: {
        source: "completed_observation_windows_v1",
        shares_per_minute_10m: 55_000,
        velocity_windows: verifiedWindows(SESSION, obsMs),
      },
    },
    radar_event_lifecycle: null,
    radar_engine_events: [
      { type: "RE_ACCELERATION", event_at: new Date(obsMs - 90_000).toISOString() },
    ],
    time_adjusted_rvol: 4.5,
    volume_5m: 400_000,
    volume_15m: null,
    volume_60m: null,
    volume_velocity_5m: 55_000,
    volume_velocity_15m: null,
    volume_velocity_60m: null,
    dollar_volume_velocity_5m: null,
    participation_state: "SURGING",
    participation_baseline_session_count: 10,
    participation_calculated_at: null,
    participation_source_as_of: null,
    regular_session_close: null,
    previous_close: 0.75,
    prior_session_volume: 1_000_000,
    updated_at: new Date(obsMs + 2_000).toISOString(),
    ...over,
  };
}

Deno.test("penny carry — morning observation stays same-day", () => {
  const iso = "2026-11-11T15:00:00.000Z";
  const carry = resolvePennyPublisherLateSessionCarry(carryInput(iso));
  assertEquals(carry.nextSessionCarry, false);
});

Deno.test("penny carry — midday observation stays same-day", () => {
  const iso = "2026-11-11T17:30:00.000Z";
  const carry = resolvePennyPublisherLateSessionCarry(carryInput(iso));
  assertEquals(carry.nextSessionCarry, false);
});

Deno.test("penny carry — qualified power hour enables next session", () => {
  const iso = "2026-11-11T20:35:00.000Z";
  const carry = resolvePennyPublisherLateSessionCarry(carryInput(iso));
  assertEquals(carry.nextSessionCarry, true);
  const next = firstAmSessionDateAfterSource(SESSION);
  const window = computePennyHandoffValidWindow({
    sourceSessionDate: SESSION,
    qualificationEvidenceKind: "live_market",
    supplementalLabels: ["late_day", "next_session_carry"],
  });
  assertEquals(window.validFromSessionDate, next);
});

Deno.test("penny carry — late window without continuation qualification rejected", () => {
  const iso = "2026-11-11T20:35:00.000Z";
  const carry = resolvePennyPublisherLateSessionCarry(carryInput(iso, {
    radarOverrides: {
      session_volume: 50_000,
      participation_state: "FALLING",
      volume_velocity_5m: 2_000,
      volume_acceleration_pct: 0,
      time_adjusted_rvol: 0.5,
      primary_scanner_event: null,
      radar_engine_events: [],
    },
  }));
  assertEquals(carry.nextSessionCarry, false);
});

Deno.test("penny carry — documented 15-minute delayed feed allows qualified power hour", () => {
  const iso = "2026-11-11T20:35:00.000Z";
  const obsMs = Date.parse(iso);
  const carry = resolvePennyPublisherLateSessionCarry(carryInput(iso, {
    evaluationClockMs: obsMs + 600_000,
    verifiedExpectedProviderDelayMs: PENNY_DOCUMENTED_PROVIDER_DELAY_MS,
    dataDeliveryPolicy: "documented_delayed",
  }));
  assertEquals(carry.nextSessionCarry, true);
});

Deno.test("penny carry — observation beyond verified delay allowance rejected", () => {
  const iso = "2026-11-11T20:35:00.000Z";
  const obsMs = Date.parse(iso);
  const carry = resolvePennyPublisherLateSessionCarry(carryInput(iso, {
    evaluationClockMs: obsMs + PENNY_DOCUMENTED_PROVIDER_DELAY_MS +
      PENNY_MAX_OBSERVATION_AGE_MS + 1,
    verifiedExpectedProviderDelayMs: PENNY_DOCUMENTED_PROVIDER_DELAY_MS,
    dataDeliveryPolicy: "documented_delayed",
  }));
  assertEquals(carry.nextSessionCarry, false);
});

Deno.test("penny carry — missing verified delay information rejected", () => {
  const iso = "2026-11-11T20:35:00.000Z";
  const carry = resolvePennyPublisherLateSessionCarry(carryInput(iso, {
    verifiedExpectedProviderDelayMs: null,
    dataDeliveryPolicy: null,
  }));
  assertEquals(carry.nextSessionCarry, false);
});

Deno.test("penny carry — near-real-time fresh observation qualifies", () => {
  const iso = "2026-11-11T20:35:00.000Z";
  const obsMs = Date.parse(iso);
  const carry = resolvePennyPublisherLateSessionCarry(carryInput(iso, {
    evaluationClockMs: obsMs + 5_000,
    verifiedExpectedProviderDelayMs: 0,
    dataDeliveryPolicy: "near_real_time",
  }));
  assertEquals(carry.nextSessionCarry, true);
});

Deno.test("penny carry — stale observation vs generation does not carry", () => {
  const iso = "2026-11-11T20:35:00.000Z";
  const obsMs = Date.parse(iso);
  const carry = resolvePennyPublisherLateSessionCarry(carryInput(iso, {
    evaluationClockMs: obsMs + 600_000,
    verifiedExpectedProviderDelayMs: 0,
    dataDeliveryPolicy: "near_real_time",
  }));
  assertEquals(carry.nextSessionCarry, false);
});

Deno.test("penny carry — Friday qualified late session targets Monday AM window", () => {
  const friday = "2026-11-13";
  const iso = "2026-11-13T20:40:00.000Z";
  const carry = resolvePennyPublisherLateSessionCarry(carryInput(iso, { sessionDate: friday }));
  assertEquals(carry.nextSessionCarry, true);
  const nextAm = firstAmSessionDateAfterSource(friday);
  const window = computePennyHandoffValidWindow({
    sourceSessionDate: friday,
    qualificationEvidenceKind: "live_market",
    supplementalLabels: ["late_day", "next_session_carry"],
  });
  assertEquals(window.validFromSessionDate, nextAm);
});

Deno.test("penny carry — adapter preserves same-day when carry not earned", async () => {
  const iso = "2026-11-11T15:00:00.000Z";
  const row = radarRowAtUtcIso(iso);
  const adapted = adaptDiscoveredCandidateToPennyInput(
    { symbol: "PNY", radarRow: row },
    {
      sessionDate: SESSION,
      evaluationClockMs: Date.parse(iso) + 2_000,
      generationSyncMs: Date.parse(iso) + 2_000,
      generationSyncIso: new Date(Date.parse(iso) + 2_000).toISOString(),
      verifiedExpectedProviderDelayMs: 0,
      dataDeliveryPolicy: "near_real_time",
      publisherCarryToNextAmSession: true,
    },
  );
  assert(adapted.input);
  assertEquals(adapted.input!.nextSessionCarry, undefined);
});