import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  capturePennyContinuationHandoffsFromV22,
  filterPennyPricedRadarCandidates,
} from "./capture-penny-continuation-from-v22.ts";
import { PENNY_PUBLISHER_VERIFIED_EVIDENCE_BLOCK } from "./penny-continuation-publisher-evidence.ts";
import type { RadarV22CandidateRow } from "../radar-v22/persistence-v2.ts";
import { clearPennyContinuationLifecycleState } from "../screeners/penny-continuation-v1.ts";

const SESSION = "2026-12-05";
const NOW = Date.parse("2026-12-05T19:55:00.000Z");
const OBS_ISO = new Date(NOW - 5_000).toISOString();

function verifiedWindows() {
  return [
    { tier: "MODERATE" as const, sessionDate: SESSION, windowEndMs: NOW - 180_000, completed: true },
    { tier: "STRONG" as const, sessionDate: SESSION, windowEndMs: NOW - 120_000, completed: true },
    { tier: "STRONG" as const, sessionDate: SESSION, windowEndMs: NOW - 60_000, completed: true },
  ];
}

function qualifyingRadarRow(): RadarV22CandidateRow {
  return {
    generation_id: "gen-radar",
    trading_date: SESSION,
    session_kind: "market",
    symbol: "PNY",
    lifecycle: "ACTIVE",
    signal_status: "EXPLOSIVE",
    last_price: 0.85,
    last_price_at: OBS_ISO,
    move_15s_pct: null,
    move_60s_pct: null,
    volume_5s: 0,
    volume_15s: 0,
    volume_60s: 0,
    session_volume: 2_000_000,
    dollar_volume_60s: 0,
    acceleration_5m: 20,
    rvol_5m: 2.5,
    volume_velocity: 40_000,
    volume_acceleration_pct: 20,
    session_high: 0.9,
    session_low: 0.7,
    distance_from_hod_pct: 5,
    session_vwap: 0.82,
    vwap_side: "above",
    geometry_partial: false,
    vwap_partial: false,
    last_new_hod_at: null,
    last_hod_attempt_at: null,
    last_hod_break_at: null,
    last_hod_reject_at: null,
    last_vwap_cross_at: null,
    last_vwap_reclaim_at: new Date(NOW - 120_000).toISOString(),
    last_vwap_loss_at: null,
    freshness_class: "fresh",
    freshness_age_ms: 0,
    last_volume_burst_at: null,
    last_price_move_at: null,
    last_acceleration_at: null,
    promoted_at: null,
    lifecycle_entered_at: null,
    provider_as_of: OBS_ISO,
    primary_scanner_event: null,
    primary_scanner_event_at: null,
    scanner_events: [],
    promotion_reason: {
      [PENNY_PUBLISHER_VERIFIED_EVIDENCE_BLOCK]: {
        source: "completed_observation_windows_v1",
        shares_per_minute_10m: 40_000,
        velocity_windows: verifiedWindows(),
      },
    },
    radar_event_lifecycle: null,
    radar_engine_events: [
      { type: "RE_ACCELERATION", event_at: new Date(NOW - 90_000).toISOString() },
      { type: "SECOND_LEG", event_at: new Date(NOW - 45_000).toISOString() },
    ],
    time_adjusted_rvol: 2.5,
    volume_5m: 200_000,
    volume_15m: null,
    volume_60m: null,
    volume_velocity_5m: 40_000,
    volume_velocity_15m: null,
    volume_velocity_60m: null,
    dollar_volume_velocity_5m: null,
    participation_state: null,
    participation_baseline_session_count: 10,
    participation_calculated_at: null,
    participation_source_as_of: null,
    regular_session_close: null,
    previous_close: 0.787,
    prior_session_volume: 1_000_000,
    updated_at: new Date(NOW).toISOString(),
  };
}

function radarRow(over: Partial<RadarV22CandidateRow> = {}): RadarV22CandidateRow {
  return { ...qualifyingRadarRow(), ...over };
}

Deno.test("penny capture disabled by default", async () => {
  const summary = await capturePennyContinuationHandoffsFromV22({
    env: () => undefined,
    tradingDate: SESSION,
    sessionKind: "regular",
    syncedAt: new Date(NOW).toISOString(),
    generationId: "gen-1",
    candidates: [radarRow()],
    persistRows: async () => ({
      attempted: 0,
      applied: 0,
      inserted: 0,
      updated: 0,
      already_current: 0,
      rejected: 0,
      transport_failures: 0,
      outcomes: [],
    }),
  });
  assertEquals(summary.stop_reason, "disabled");
  assertEquals(summary.enabled, false);
});

Deno.test("penny price filter respects band", () => {
  assertEquals(filterPennyPricedRadarCandidates([radarRow({ last_price: 0.5 })]).length, 1);
  assertEquals(filterPennyPricedRadarCandidates([radarRow({ last_price: 1.01 })]).length, 0);
  assertEquals(filterPennyPricedRadarCandidates([radarRow({ last_price: null })]).length, 0);
});

Deno.test("penny capture skips non-regular session when enabled", async () => {
  const summary = await capturePennyContinuationHandoffsFromV22({
    env: () => "true",
    tradingDate: SESSION,
    sessionKind: "after-hours",
    syncedAt: new Date(NOW).toISOString(),
    generationId: "gen-1",
    candidates: [radarRow()],
    persistRows: async () => ({
      attempted: 0,
      applied: 0,
      inserted: 0,
      updated: 0,
      already_current: 0,
      rejected: 0,
      transport_failures: 0,
      outcomes: [],
    }),
  });
  assertEquals(summary.stop_reason, "session_kind_unsupported");
});

Deno.test("penny capture — missing verified publisher evidence stays non-qualifying", async () => {
  clearPennyContinuationLifecycleState();
  const summary = await capturePennyContinuationHandoffsFromV22({
    env: () => "true",
    tradingDate: SESSION,
    sessionKind: "regular",
    syncedAt: new Date(NOW).toISOString(),
    generationId: "gen-1",
    candidates: [radarRow({ promotion_reason: null })],
    marketFeedTelemetry: { marketDataFeedMode: "delayed", feedLatencyMs: null, feedTelemetryStale: false },
    persistRows: async () => ({
      attempted: 0,
      applied: 0,
      inserted: 0,
      updated: 0,
      already_current: 0,
      rejected: 0,
      transport_failures: 0,
      outcomes: [],
    }),
  });
  assertEquals(summary.publisher_evidence_limitation, "missing_row_evidence");
  assertEquals(summary.stop_reason, "no_qualified_handoffs");
  assertEquals(summary.delivery_policy, "documented_delayed");
});

Deno.test("penny capture — verified evidence can qualify and persist", async () => {
  clearPennyContinuationLifecycleState();
  let persisted = 0;
  const summary = await capturePennyContinuationHandoffsFromV22({
    env: () => "true",
    tradingDate: SESSION,
    sessionKind: "regular",
    syncedAt: new Date(NOW).toISOString(),
    generationId: "gen-1",
    candidates: [qualifyingRadarRow()],
    marketFeedTelemetry: { marketDataFeedMode: "delayed", feedLatencyMs: null, feedTelemetryStale: false },
    handoffLifecycle: {
      revoke: async () => false,
      expireStale: async () => 0,
    },
    persistRows: async (rows) => {
      assert(rows.length > 0);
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
  assertEquals(summary.persist_applied, persisted);
  assert(summary.persist_applied >= 1);
});

Deno.test("penny capture — HTTP 200 RPC rejection is not counted as persisted", async () => {
  clearPennyContinuationLifecycleState();
  const summary = await capturePennyContinuationHandoffsFromV22({
    env: () => "true",
    tradingDate: SESSION,
    sessionKind: "regular",
    syncedAt: new Date(NOW).toISOString(),
    generationId: "gen-1",
    candidates: [qualifyingRadarRow()],
    marketFeedTelemetry: { marketDataFeedMode: "delayed", feedLatencyMs: null, feedTelemetryStale: false },
    persistRows: async (rows) => ({
      attempted: rows.length,
      applied: 0,
      inserted: 0,
      updated: 0,
      already_current: 0,
      rejected: rows.length,
      transport_failures: 0,
      outcomes: [{ status: "not_applied", reason: "stale_generation" }],
    }),
  });
  assertEquals(summary.stop_reason, "persist_rejected");
  assertEquals(summary.persist_applied, 0);
});