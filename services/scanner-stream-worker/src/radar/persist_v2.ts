/**
 * Persistence V2: candidate snapshot + discrete events.
 *
 * Stocksist session VWAP/HOD/freshness live on candidate rows when intel exists.
 * Polygon `a` is not persisted here.
 *
 * Event identity: (trading_date, session_kind, symbol, event_type, event_at).
 * Retries are idempotent (ON CONFLICT DO NOTHING).
 *
 * VOLUME_BURST / ACCELERATION / HOD_ATTEMPT are not discrete events: those
 * clocks re-fire on every qualifying bar. They persist as candidate fields.
 *
 * Write-churn control: persist on material fingerprint change, membership
 * change, session transition, new discrete events, or checkpoint interval.
 * generation_id / updated_at / freshness_age_ms / provider_as_of do not
 * force a write. Fingerprint is recorded only after a successful RPC.
 */
import type { MarketFeedTelemetry } from "../../../../supabase/functions/_shared/market-feed/telemetry.ts";
import {
  isRadarV22EventType,
  isRadarV22FreshnessClass,
  isRadarV22SessionKind,
  isRadarV22VwapSide,
  RADAR_V22_CANDIDATE_CAP,
  REPLACE_RADAR_V2_RPC,
  SESSION_EVENT_SYMBOL,
  type RadarV22CandidateRow,
  type RadarV22EventRow,
  type RadarV22EventType,
  type RadarV22SessionKind,
  type ReplaceRadarV2Args,
} from "../../../../supabase/functions/_shared/radar-v22/persistence-v2.ts";
import {
  isRadarV22BoardLifecycle,
  signalStatusForLifecycle,
  type RadarV22Lifecycle,
  type RadarV22SignalStatus,
} from "../../../../supabase/functions/_shared/radar-v22/types.ts";
import type { SessionIntelSnapshot } from "./geometry.ts";
import type { SessionTransition } from "./session.ts";
import type { SymbolMetrics } from "./types.ts";
import { isScannerEventType } from "../../../../supabase/functions/_shared/radar-v22/scanner-events.ts";
import type { ScannerAlertFiring } from "../../../../supabase/functions/_shared/scanner-alerts/types.ts";
import {
  candidatePreviousSessionFacts,
  type PreviousSessionQuoteInput,
} from "../../../../src/lib/screeners/previous-session-facts.ts";
import type { PromotionReason } from "../../../../src/lib/radar/radar-event-engine.ts";
import { radarV22EventTypeFromEngine } from "../../../../src/lib/radar/radar-event-engine.ts";
import type {
  IntradayParticipationSnapshot,
  MinuteBarSlice,
} from "../../../../src/lib/radar/intraday-participation.ts";
import {
  buildPennyPublisherVerifiedEvidenceFromMinuteBars,
  mergePromotionReasonWithPennyPublisherEvidence,
} from "../../../../src/lib/radar/penny-publisher-verified-evidence.ts";
import { pennyPanelPriceEligible } from "./discovery-track.ts";
import { resolveCumulativeSessionVolume } from "../../../../src/lib/radar/cumulative-session-volume.ts";
import { createRadarV2EventPublishQueue } from "./radar-v2-event-queue.ts";
import { log } from "../log.ts";
import {
  advanceParkStageAfterFlush,
  type ClosedParkBackoffResult,
  type ClosedParkRecovery,
  isClosedParkFullyCommitted,
  isParkBackoffResult,
  markParkRpcAttempt,
  parkBackoffResult,
  shouldAttemptParkRpc,
} from "./closed-park-recovery.ts";
export {
  advanceParkStageAfterFlush,
  createClosedParkRecovery,
  isClosedParkFullyCommitted,
  isParkBackoffResult,
  RADAR_V2_PARK_RETRY_INTERVAL_MS,
  shouldAttemptParkRpc,
  type ClosedParkBackoffResult,
  type ClosedParkRecovery,
} from "./closed-park-recovery.ts";

export { REPLACE_RADAR_V2_RPC, RADAR_V22_CANDIDATE_CAP };

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SYMBOL_RE = /^[A-Z][A-Z0-9.\-]*$/;

export type RadarV2RpcFn = (
  args: ReplaceRadarV2Args,
) => Promise<{ error: { message: string } | null; data?: unknown }>;

export type RadarV2FenceReason =
  | "replaced"
  | "already_current"
  | "stale_generation";

export type RadarV2FenceDecision = {
  action: "replace" | "already_current" | "stale_generation";
};

/**
 * Dedicated V2 generation fence. Compares p_synced_at wall times, never UUIDs.
 *
 * A: no existing v2_synced_at → replace
 * B: incoming > existing → replace
 * C: incoming == existing AND same generation → already_current
 * D: incoming < existing AND generation differs → stale_generation
 * E: incoming == existing AND generation differs → stale_generation
 * Same generation with an older timestamp → already_current (retry safety)
 */
export function decideRadarV2Fence(opts: {
  existingSyncedAt: string | null;
  existingGenerationId: string | null;
  incomingSyncedAt: string;
  incomingGenerationId: string;
}): RadarV2FenceDecision {
  const existingMs = opts.existingSyncedAt === null
    ? null
    : Date.parse(opts.existingSyncedAt);
  const incomingMs = Date.parse(opts.incomingSyncedAt);
  if (existingMs === null || !Number.isFinite(existingMs)) {
    return { action: "replace" };
  }
  if (!Number.isFinite(incomingMs)) {
    return { action: "stale_generation" };
  }
  const sameGen = opts.incomingGenerationId === opts.existingGenerationId;
  if (incomingMs > existingMs) return { action: "replace" };
  if (sameGen) return { action: "already_current" };
  return { action: "stale_generation" };
}

export function monotonicProviderEventAt(
  existing: string | null,
  incoming: string | null,
): string | null {
  if (incoming === null) return existing;
  if (existing === null) return incoming;
  const incomingMs = Date.parse(incoming);
  const existingMs = Date.parse(existing);
  if (!Number.isFinite(incomingMs)) return existing;
  if (!Number.isFinite(existingMs)) return incoming;
  return incomingMs > existingMs ? incoming : existing;
}

function isMandatoryRadarV2Clear(result: {
  sessionReset: boolean;
  persistEmpty: boolean;
  sessionKind: string;
  sessionTransition?: SessionTransition | null;
}): boolean {
  if (result.sessionReset || result.persistEmpty) return true;
  if (result.sessionKind === "closed") return true;
  const t = result.sessionTransition ?? null;
  return t === "hard_reset" || t === "park_closed" ||
    t === "soft_pm_rth" || t === "soft_rth_ah";
}

function resultFeedStale(result: {
  feedStale?: boolean;
  staleTransition?: boolean;
  board?: { feedStale?: boolean };
  persistenceV2?: { feedStale?: boolean };
}): boolean {
  if (result.feedStale === true) return true;
  if (result.staleTransition === true) return true;
  if (result.board?.feedStale === true) return true;
  if (result.persistenceV2?.feedStale === true) return true;
  return false;
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

function isIsoTimestamp(value: unknown): value is string {
  if (typeof value !== "string" || value.trim() === "") return false;
  return Number.isFinite(Date.parse(value));
}

function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function finiteNonNegative(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function finiteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function validateRadarV2Generation(input: ReplaceRadarV2Args): boolean {
  if (!isUuid(input.p_generation_id)) return false;
  if (!isIsoDate(input.p_trading_date) || !isIsoTimestamp(input.p_synced_at)) {
    return false;
  }
  if (!isRadarV22SessionKind(input.p_session_kind)) return false;
  if (typeof input.p_sentinel_enabled !== "boolean") return false;
  if (
    input.p_last_provider_event_at !== null &&
    !isIsoTimestamp(input.p_last_provider_event_at)
  ) {
    return false;
  }
  if (
    input.p_last_receive_at !== null &&
    !isIsoTimestamp(input.p_last_receive_at)
  ) {
    return false;
  }
  if (!Array.isArray(input.p_candidates) || !Array.isArray(input.p_events)) {
    return false;
  }
  if (input.p_candidates.length > RADAR_V22_CANDIDATE_CAP) return false;

  const seen = new Set<string>();
  for (const row of input.p_candidates) {
    if (row === null || typeof row !== "object") return false;
    if (row.generation_id !== input.p_generation_id) return false;
    if (row.trading_date !== input.p_trading_date) return false;
    if (row.session_kind !== input.p_session_kind) return false;
    if (!SYMBOL_RE.test(row.symbol) || row.symbol.length > 12) return false;
    if (seen.has(row.symbol)) return false;
    seen.add(row.symbol);
    if (typeof row.lifecycle !== "string" || row.lifecycle.length === 0) {
      return false;
    }
    if (typeof row.signal_status !== "string" || row.signal_status.length === 0) {
      return false;
    }
    if (row.last_price !== null && !finiteNumber(row.last_price)) return false;
    if (row.last_price_at !== null && !isIsoTimestamp(row.last_price_at)) {
      return false;
    }
    if (row.move_15s_pct !== null && !finiteNumber(row.move_15s_pct)) {
      return false;
    }
    if (row.move_60s_pct !== null && !finiteNumber(row.move_60s_pct)) {
      return false;
    }
    if (!finiteNonNegative(row.volume_5s)) return false;
    if (!finiteNonNegative(row.volume_15s)) return false;
    if (!finiteNonNegative(row.volume_60s)) return false;
    if (!finiteNonNegative(row.session_volume)) return false;
    if (!finiteNonNegative(row.dollar_volume_60s)) return false;
    if (
      row.acceleration_5m !== null && !finiteNumber(row.acceleration_5m)
    ) {
      return false;
    }
    if (row.rvol_5m !== null && !finiteNumber(row.rvol_5m)) return false;
    if (row.volume_velocity !== null && !finiteNumber(row.volume_velocity)) {
      return false;
    }
    if (
      row.volume_acceleration_pct !== null &&
      !finiteNumber(row.volume_acceleration_pct)
    ) {
      return false;
    }
    if (
      row.primary_scanner_event !== null &&
      !isScannerEventType(row.primary_scanner_event)
    ) {
      return false;
    }
    if (
      row.primary_scanner_event_at !== null &&
      !isIsoTimestamp(row.primary_scanner_event_at)
    ) {
      return false;
    }
    if (
      row.scanner_events !== null &&
      row.scanner_events !== undefined &&
      !Array.isArray(row.scanner_events)
    ) {
      return false;
    }
    if (
      row.radar_event_lifecycle !== null &&
      row.radar_event_lifecycle !== undefined &&
      typeof row.radar_event_lifecycle !== "string"
    ) {
      return false;
    }
    if (
      row.radar_engine_events !== null &&
      row.radar_engine_events !== undefined &&
      !Array.isArray(row.radar_engine_events)
    ) {
      return false;
    }
    if (!isRadarV22VwapSide(row.vwap_side)) return false;
    if (!isRadarV22FreshnessClass(row.freshness_class)) return false;
    if (typeof row.geometry_partial !== "boolean") return false;
    if (typeof row.vwap_partial !== "boolean") return false;
    if (
      row.freshness_age_ms !== null &&
      !(Number.isInteger(row.freshness_age_ms) && row.freshness_age_ms >= 0)
    ) {
      return false;
    }
    if (typeof row.updated_at !== "string" || !isIsoTimestamp(row.updated_at)) {
      return false;
    }
  }

  const eventSeen = new Set<string>();
  for (const ev of input.p_events) {
    if (ev === null || typeof ev !== "object") return false;
    if (!isIsoDate(ev.trading_date) || !isRadarV22SessionKind(ev.session_kind)) {
      return false;
    }
    if (!SYMBOL_RE.test(ev.symbol) || ev.symbol.length > 12) return false;
    if (!isRadarV22EventType(ev.event_type)) return false;
    if (!isIsoTimestamp(ev.event_at)) return false;
    const key = eventKey(ev);
    if (eventSeen.has(key)) return false;
    eventSeen.add(key);
  }
  return true;
}

export function eventKey(ev: RadarV22EventRow): string {
  return [
    ev.trading_date,
    ev.session_kind,
    ev.symbol,
    ev.event_type,
    ev.event_at,
  ].join("|");
}

function pushEvent(
  out: RadarV22EventRow[],
  seen: Set<string>,
  row: RadarV22EventRow,
): void {
  const key = eventKey(row);
  if (seen.has(key)) return;
  seen.add(key);
  out.push(row);
}

function lifecycleEventType(
  phase: string,
): RadarV22EventType | null {
  switch (phase as RadarV22Lifecycle) {
    case "DETECTED":
      return "DETECTED";
    case "CONFIRMING":
      return "CONFIRMED";
    case "ACTIVE":
      return "ACTIVE";
    case "COOLING":
      return "COOLING";
    case "REACTIVATED":
      return "REACTIVATED";
    case "ARCHIVED":
      return "ARCHIVED";
    default:
      return null;
  }
}

export function buildRadarV2Events(opts: {
  generationId: string;
  tradingDate: string;
  sessionKind: RadarV22SessionKind;
  candidates: RadarV22CandidateRow[];
  sessionTransition: SessionTransition | null;
  sessionEventAt: string | null;
  archived: Array<{ symbol: string; eventAt: string }>;
}): RadarV22EventRow[] {
  const out: RadarV22EventRow[] = [];
  const seen = new Set<string>();
  const base = {
    trading_date: opts.tradingDate,
    session_kind: opts.sessionKind,
    generation_id: opts.generationId,
  };

  const add = (
    symbol: string,
    eventType: RadarV22EventType,
    eventAt: string | null,
  ) => {
    if (eventAt === null) return;
    pushEvent(out, seen, {
      ...base,
      symbol,
      event_type: eventType,
      event_at: eventAt,
    });
  };

  for (const row of opts.candidates) {
    add(row.symbol, "PROMOTED", row.promoted_at);
    const lifeType = lifecycleEventType(row.lifecycle);
    if (lifeType) add(row.symbol, lifeType, row.lifecycle_entered_at);
    add(row.symbol, "NEW_HOD", row.last_new_hod_at);
    add(row.symbol, "HOD_BREAK", row.last_hod_break_at);
    add(row.symbol, "HOD_REJECTION", row.last_hod_reject_at);
    add(row.symbol, "VWAP_RECLAIM", row.last_vwap_reclaim_at);
    add(row.symbol, "VWAP_LOSS", row.last_vwap_loss_at);

    const engineEvents = row.radar_engine_events;
    if (Array.isArray(engineEvents)) {
      for (const raw of engineEvents) {
        if (raw === null || typeof raw !== "object") continue;
        const rec = raw as Record<string, unknown>;
        const typeRaw = rec.type ?? rec.event_type;
        const atRaw = rec.eventAt ?? rec.event_at;
        if (typeof typeRaw !== "string" || typeof atRaw !== "string") continue;
        const mapped = radarV22EventTypeFromEngine(
          typeRaw as Parameters<typeof radarV22EventTypeFromEngine>[0],
        );
        if (mapped === null || !isRadarV22EventType(mapped)) continue;
        if (!isIsoTimestamp(atRaw)) continue;
        add(row.symbol, mapped, atRaw);
      }
    }
  }

  for (const arch of opts.archived) {
    add(arch.symbol, "ARCHIVED", arch.eventAt);
  }

  if (opts.sessionTransition === "soft_pm_rth") {
    add(SESSION_EVENT_SYMBOL, "SESSION_PM_RTH", opts.sessionEventAt);
  }
  if (opts.sessionTransition === "soft_rth_ah") {
    add(SESSION_EVENT_SYMBOL, "SESSION_RTH_AH", opts.sessionEventAt);
  }

  return out;
}

export type PublishRadarResult =
  | { ok: true; applied?: boolean; reason?: RadarV2FenceReason }
  | { ok: false; code: "validation_failed" | "persist_failed" | "stale_generation" };

/** True only when a V2 RPC committed generation state (not fence reject). */
export function isRadarV2PublishCommitted(v2: PublishRadarResult): boolean {
  if (!v2.ok) return false;
  if (v2.applied === false) return false;
  return true;
}

function parseRadarV2RpcData(data: unknown): {
  applied: boolean;
  reason: RadarV2FenceReason | null;
} {
  if (data === null || data === undefined) {
    return { applied: true, reason: null };
  }
  if (typeof data === "number") {
    return { applied: true, reason: "replaced" };
  }
  if (typeof data === "object" && !Array.isArray(data)) {
    const rec = data as Record<string, unknown>;
    if (rec.applied === false) {
      const reason = rec.reason === "stale_generation"
        ? "stale_generation"
        : rec.reason === "already_current"
        ? "already_current"
        : rec.reason === "replaced"
        ? "replaced"
        : null;
      return {
        applied: false,
        reason: reason as RadarV2FenceReason | null,
      };
    }
    if (rec.reason === "already_current") {
      return { applied: true, reason: "already_current" };
    }
    if (rec.reason === "replaced") {
      return { applied: true, reason: "replaced" };
    }
  }
  return { applied: true, reason: null };
}

export async function publishRadarV2Generation(
  rpc: RadarV2RpcFn,
  input: ReplaceRadarV2Args,
): Promise<PublishRadarResult> {
  if (!validateRadarV2Generation(input)) {
    return { ok: false, code: "validation_failed" };
  }
  try {
    const result = await rpc(input);
    if (result.error) return { ok: false, code: "persist_failed" };
    const parsed = parseRadarV2RpcData(result.data);
    if (!parsed.applied) {
      if (parsed.reason === "stale_generation") {
        return { ok: false, code: "stale_generation" };
      }
      return { ok: false, code: "persist_failed" };
    }
    if (parsed.reason === "already_current") {
      return { ok: true, applied: true, reason: "already_current" };
    }
    if (parsed.reason === "replaced") {
      return { ok: true, applied: true, reason: "replaced" };
    }
  } catch {
    return { ok: false, code: "persist_failed" };
  }
  return { ok: true, applied: true };
}

/**
 * V1 runs first. V2 is skipped when `v2` is null (flag off).
 * V2 throw/failure never rejects the caller and cannot roll back V1.
 */
export async function dualWriteRadarPersistence(opts: {
  v1: () => Promise<PublishRadarResult>;
  v2: (() => Promise<PublishRadarResult>) | null;
}): Promise<{
  v1: PublishRadarResult;
  v2: PublishRadarResult | "skipped";
}> {
  const v1 = await opts.v1();
  if (opts.v2 === null) return { v1, v2: "skipped" };
  try {
    const v2 = await opts.v2();
    return { v1, v2 };
  } catch {
    return { v1, v2: { ok: false, code: "persist_failed" } };
  }
}

export type MemoryRadarV2Store = {
  candidates: RadarV22CandidateRow[];
  events: RadarV22EventRow[];
  v2GenerationId: string | null;
  v2SyncedAt: string | null;
  sessionKind: RadarV22SessionKind | null;
  lastProviderEventAt: string | null;
  apply(input: ReplaceRadarV2Args): {
    inserted: number;
    applied: boolean;
    reason: RadarV2FenceReason;
  };
};

export function createMemoryRadarV2Store(): MemoryRadarV2Store {
  const store: MemoryRadarV2Store = {
    candidates: [],
    events: [],
    v2GenerationId: null,
    v2SyncedAt: null,
    sessionKind: null,
    lastProviderEventAt: null,
    apply(input) {
      if (!validateRadarV2Generation(input)) {
        throw new Error("validation_failed");
      }
      const fence = decideRadarV2Fence({
        existingSyncedAt: store.v2SyncedAt,
        existingGenerationId: store.v2GenerationId,
        incomingSyncedAt: input.p_synced_at,
        incomingGenerationId: input.p_generation_id,
      });
      if (fence.action === "stale_generation") {
        return {
          inserted: store.candidates.length,
          applied: false,
          reason: "stale_generation",
        };
      }
      if (fence.action === "already_current") {
        return {
          inserted: store.candidates.length,
          applied: true,
          reason: "already_current",
        };
      }
      const nextCandidates = input.p_candidates.map((row) => ({ ...row }));
      const nextEvents = [...store.events];
      const seen = new Set(nextEvents.map(eventKey));
      for (const ev of input.p_events) {
        const key = eventKey(ev);
        if (seen.has(key)) continue;
        seen.add(key);
        nextEvents.push({ ...ev });
      }
      store.candidates = nextCandidates;
      store.events = nextEvents;
      store.v2GenerationId = input.p_generation_id;
      store.v2SyncedAt = input.p_synced_at;
      store.sessionKind = input.p_session_kind;
      store.lastProviderEventAt = monotonicProviderEventAt(
        store.lastProviderEventAt,
        input.p_last_provider_event_at,
      );
      return {
        inserted: nextCandidates.length,
        applied: true,
        reason: "replaced",
      };
    },
  };
  return store;
}

export type PersistenceV2View = {
  tradingDate: string;
  sessionKind: RadarV22SessionKind;
  liveSurveillance: boolean;
  sessionTransition: SessionTransition | null;
  sentinelEnabled: boolean;
  feedStale: boolean;
  lastReceiveAt: string | null;
  lastProviderEventAt: string | null;
  feedTelemetry?: MarketFeedTelemetry | null;
  candidates: RadarV22CandidateRow[];
  archived: Array<{ symbol: string; eventAt: string }>;
  scannerFirings: ScannerAlertFiring[];
};

function promotionReasonRecord(value: unknown): Record<string, unknown> | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export function resolvePromotionReasonPayload(opts: {
  tradingDate: string;
  sessionKind: RadarV22SessionKind;
  radarEvent?: {
    promotionReason: PromotionReason;
  };
  participation?: IntradayParticipationSnapshot | null;
  metrics: SymbolMetrics;
  eventNowMs?: number | null;
  minuteBars?: readonly MinuteBarSlice[] | null;
  lastPrice: number | null;
}): unknown {
  const basePromotion = opts.radarEvent?.promotionReason ?? null;
  const baseRecord = promotionReasonRecord(basePromotion);

  const observationMs = opts.eventNowMs ??
    opts.metrics.lastBarEndMs ??
    (opts.participation?.participation_calculated_at
      ? Date.parse(opts.participation.participation_calculated_at)
      : null);

  if (
    opts.sessionKind !== "market" ||
    !pennyPanelPriceEligible(opts.lastPrice) ||
    observationMs === null ||
    !Number.isFinite(observationMs) ||
    !opts.minuteBars ||
    opts.minuteBars.length === 0
  ) {
    return basePromotion;
  }

  const built = buildPennyPublisherVerifiedEvidenceFromMinuteBars({
    sessionDate: opts.tradingDate,
    eventNowMs: observationMs,
    bars: opts.minuteBars,
  });

  if (built.evidence) {
    return mergePromotionReasonWithPennyPublisherEvidence(baseRecord, built.evidence);
  }

  if (built.limitation !== "not_applicable") {
    const deferred = mergePromotionReasonWithPennyPublisherEvidence(baseRecord, null) ?? {};
    deferred.penny_publisher_evidence_limitation = built.limitation;
    return Object.keys(deferred).length > 0 ? deferred : basePromotion;
  }

  return basePromotion;
}

export function mapCandidateRow(opts: {
  generationId: string;
  tradingDate: string;
  sessionKind: RadarV22SessionKind;
  symbol: string;
  lifecycle: string;
  metrics: SymbolMetrics;
  intel: SessionIntelSnapshot | null;
  promotedAtMs: number | null;
  phaseEnteredAtMs: number | null;
  updatedAt: string;
  isoFromMs: (ms: number) => string | null;
  scanner?: {
    events: Array<{ type: string; triggered_at: string; active: boolean }>;
    primary: { type: string; triggered_at: string; active: boolean } | null;
  };
  radarEvent?: {
    lifecycle: string;
    promotionReason: PromotionReason;
    persistableEvents: Array<{ type: string; eventAt: string }>;
  };
  participation?: IntradayParticipationSnapshot | null;
  eventNowMs?: number | null;
  minuteBars?: readonly MinuteBarSlice[] | null;
  /**
   * Current enrichment quote for this surveillance date. Null when the symbol
   * has no quote in this generation. Not read from radar_v22_board.
   */
  previousSession?: Omit<PreviousSessionQuoteInput, "lastPrice"> | null;
  /** Polygon snapshot day.v when enrichment quote is available for this symbol. */
  snapshotDayVolume?: number | null;
}): RadarV22CandidateRow {
  const intel = opts.intel;
  const lastPrice = intel?.lastPrice ?? opts.metrics.lastPrice;
  const cumulativeSession = resolveCumulativeSessionVolume({
    providerAccumulatedVolume: opts.metrics.providerAccumulatedVolume,
    metricsSessionVolume: opts.metrics.sessionVolume,
    geometrySessionVolumeSum: intel?.sessionVolumeSum ?? null,
    snapshotDayVolume: opts.snapshotDayVolume ?? null,
  });
  const lastPriceAt = opts.metrics.lastBarEndMs !== null
    ? opts.isoFromMs(opts.metrics.lastBarEndMs)
    : null;
  const move15 = opts.metrics.move15s.complete &&
      opts.metrics.move15s.movePct !== null
    ? opts.metrics.move15s.movePct
    : null;
  const move60 = opts.metrics.move60s.complete &&
      opts.metrics.move60s.movePct !== null
    ? opts.metrics.move60s.movePct
    : null;
  const signal: RadarV22SignalStatus = isRadarV22BoardLifecycle(opts.lifecycle)
    ? signalStatusForLifecycle(opts.lifecycle, false)
    : "INACTIVE";
  const previousSession = candidatePreviousSessionFacts({
    regularClose: opts.previousSession?.regularClose,
    previousClose: opts.previousSession?.previousClose,
    changePercent: opts.previousSession?.changePercent,
    priorVolume: opts.previousSession?.priorVolume,
    lastPrice,
  });
  const iso = (ms: number | null): string | null =>
    ms === null ? null : opts.isoFromMs(ms);
  const hodPct = intel?.hodDistance !== null && intel?.hodDistance !== undefined
    ? intel.hodDistance * 100
    : null;
  const promotion_reason = resolvePromotionReasonPayload({
    tradingDate: opts.tradingDate,
    sessionKind: opts.sessionKind,
    radarEvent: opts.radarEvent,
    participation: opts.participation,
    metrics: opts.metrics,
    eventNowMs: opts.eventNowMs ?? null,
    minuteBars: opts.minuteBars ?? null,
    lastPrice,
  });
  return {
    generation_id: opts.generationId,
    trading_date: opts.tradingDate,
    session_kind: opts.sessionKind,
    symbol: opts.symbol,
    lifecycle: opts.lifecycle,
    signal_status: signal,
    last_price: lastPrice,
    last_price_at: lastPriceAt,
    move_15s_pct: move15,
    move_60s_pct: move60,
    volume_5s: opts.metrics.vol5s,
    volume_15s: opts.metrics.vol15s,
    volume_60s: opts.metrics.vol60s,
    session_volume: cumulativeSession.volume,
    dollar_volume_60s: opts.metrics.dollarVol60s,
    acceleration_5m: opts.metrics.acceleration5m,
    rvol_5m: opts.metrics.rvol5m,
    volume_velocity: opts.metrics.volumeVelocity,
    volume_acceleration_pct: opts.metrics.volumeAccelerationPct,
    session_high: intel?.sessionHigh ?? null,
    session_low: intel?.sessionLow ?? null,
    distance_from_hod_pct: hodPct,
    session_vwap: intel?.sessionVwap ?? null,
    vwap_side: intel?.vwapSide ?? "unknown",
    geometry_partial: intel?.geometryPartial ?? true,
    vwap_partial: intel?.vwapPartial ?? true,
    last_new_hod_at: iso(intel?.lastNewHodMs ?? null),
    last_hod_attempt_at: iso(intel?.lastHodAttemptMs ?? null),
    last_hod_break_at: iso(intel?.lastHodBreakMs ?? null),
    last_hod_reject_at: iso(intel?.lastHodRejectMs ?? null),
    last_vwap_cross_at: iso(intel?.lastVwapCrossMs ?? null),
    last_vwap_reclaim_at: iso(intel?.lastVwapReclaimMs ?? null),
    last_vwap_loss_at: iso(intel?.lastVwapLossMs ?? null),
    freshness_class: intel?.freshnessClass ?? "unknown",
    freshness_age_ms: intel?.freshnessAgeMs !== null &&
        intel !== null && intel.freshnessAgeMs >= 0
      ? Math.trunc(intel.freshnessAgeMs)
      : null,
    last_volume_burst_at: iso(intel?.lastVolumeBurstMs ?? null),
    last_price_move_at: iso(intel?.lastPriceMoveMs ?? null),
    last_acceleration_at: iso(intel?.lastAccelerationMs ?? null),
    promoted_at: iso(opts.promotedAtMs),
    lifecycle_entered_at: iso(opts.phaseEnteredAtMs),
    provider_as_of: lastPriceAt,
    primary_scanner_event: opts.scanner?.primary?.type ?? null,
    primary_scanner_event_at: opts.scanner?.primary?.triggered_at ?? null,
    scanner_events: opts.scanner?.events ?? [],
    promotion_reason,
    radar_event_lifecycle: opts.radarEvent?.lifecycle ?? null,
    radar_engine_events: opts.radarEvent?.persistableEvents ?? [],
    time_adjusted_rvol: opts.participation?.time_adjusted_rvol ?? null,
    volume_5m: opts.participation?.volume_5m ?? null,
    volume_15m: opts.participation?.volume_15m ?? null,
    volume_60m: opts.participation?.volume_60m ?? null,
    volume_velocity_5m: opts.participation?.volume_velocity_5m ?? null,
    volume_velocity_15m: opts.participation?.volume_velocity_15m ?? null,
    volume_velocity_60m: opts.participation?.volume_velocity_60m ?? null,
    dollar_volume_velocity_5m: opts.participation?.dollar_volume_velocity_5m ?? null,
    participation_state: opts.participation?.participation_state ?? null,
    participation_baseline_session_count:
      opts.participation?.participation_baseline_session_count ?? null,
    participation_calculated_at: opts.participation?.participation_calculated_at ?? null,
    participation_source_as_of: opts.participation?.participation_source_as_of ?? null,
    regular_session_close:
      opts.previousSession?.regularClose != null && opts.previousSession.regularClose > 0
        ? opts.previousSession.regularClose
        : null,
    previous_close: previousSession.previous_close,
    prior_session_volume: previousSession.prior_session_volume,
    updated_at: opts.updatedAt,
  };
}

export function replaceArgsFromView(opts: {
  generationId: string;
  syncedAt: string;
  view: PersistenceV2View;
}): ReplaceRadarV2Args {
  const events = buildRadarV2Events({
    generationId: opts.generationId,
    tradingDate: opts.view.tradingDate,
    sessionKind: opts.view.sessionKind,
    candidates: opts.view.candidates,
    sessionTransition: opts.view.sessionTransition,
    sessionEventAt: opts.view.lastProviderEventAt ?? opts.syncedAt,
    archived: opts.view.archived,
  });
  return {
    p_generation_id: opts.generationId,
    p_trading_date: opts.view.tradingDate,
    p_session_kind: opts.view.sessionKind,
    p_synced_at: opts.syncedAt,
    p_candidates: opts.view.candidates,
    p_events: events,
    p_sentinel_enabled: opts.view.sentinelEnabled,
    p_last_provider_event_at: opts.view.lastProviderEventAt,
    p_last_receive_at: opts.view.lastReceiveAt,
    p_scanner_firings: opts.view.scannerFirings ?? [],
    p_market_data_provider: opts.view.feedTelemetry?.provider ?? null,
    p_market_data_feed_mode: opts.view.feedTelemetry?.feed_mode ?? null,
    p_feed_latency_ms: opts.view.feedTelemetry?.latency_ms ?? null,
    p_feed_connection_state: opts.view.feedTelemetry?.connection_state ?? null,
    p_feed_last_message_at: opts.view.feedTelemetry?.last_message_at ?? null,
    p_feed_telemetry_stale: opts.view.feedTelemetry?.stale ?? null,
  };
}

export function shouldPublishRadarV2(
  flagEnabled: boolean,
  result: {
    staleTransition: boolean;
    liveSurveillance: boolean;
    sessionReset: boolean;
    persistEmpty: boolean;
    sessionKind: string;
    sessionTransition?: SessionTransition | null;
    feedStale?: boolean;
    board?: { feedStale?: boolean };
    persistenceV2?: { feedStale?: boolean };
  },
): boolean {
  if (!flagEnabled) return false;
  const mandatory = isMandatoryRadarV2Clear(result);
  if (resultFeedStale(result) && !mandatory) return false;
  return result.liveSurveillance || mandatory;
}

/**
 * Fingerprint numeric normalization. Applied only to the churn hash, not
 * to persisted values.
 *
 * - price / VWAP / session high-low: 4 decimal places (sub-penny equities)
 * - percentages (move, distance-from-HOD): 3 decimal places of percentage points
 * - share volumes: integer shares
 * - dollar_volume_60s: 2 decimal places (currency)
 * - acceleration_5m: 3 decimal places (ratio vs preceding 60s buckets)
 */
export const RADAR_V2_PRICE_DECIMALS = 4;
export const RADAR_V2_PCT_DECIMALS = 3;
export const RADAR_V2_VOLUME_DECIMALS = 0;
export const RADAR_V2_DOLLAR_DECIMALS = 2;
export const RADAR_V2_ACCEL_DECIMALS = 3;

export function normalizeRadarV2Number(
  value: number | null,
  decimals: number,
): string {
  if (value === null || !Number.isFinite(value)) return "";
  const f = 10 ** decimals;
  return (Math.round(value * f) / f).toFixed(decimals);
}

function fingerprintClock(value: string | null): string {
  return value ?? "";
}

/**
 * Material-state fingerprint for a candidate generation.
 *
 * Included: membership, trading_date, session_kind, lifecycle, signal_status,
 * normalized price/volume/geometry, previous_close, prior_session_volume,
 * honesty flags, freshness CLASS, HOD/VWAP clocks, freshness clocks,
 * promoted_at, lifecycle_entered_at.
 *
 * Excluded (would churn every eval): generation_id, updated_at,
 * freshness_age_ms, provider_as_of, last_price_at.
 */
export function fingerprintRadarV2Generation(
  tradingDate: string,
  sessionKind: string,
  candidates: RadarV22CandidateRow[],
): string {
  const lines = candidates
    .map((row) =>
      [
        row.symbol,
        row.trading_date,
        row.session_kind,
        row.lifecycle,
        row.signal_status,
        normalizeRadarV2Number(row.last_price, RADAR_V2_PRICE_DECIMALS),
        normalizeRadarV2Number(row.previous_close, RADAR_V2_PRICE_DECIMALS),
        normalizeRadarV2Number(row.prior_session_volume, RADAR_V2_VOLUME_DECIMALS),
        normalizeRadarV2Number(row.move_15s_pct, RADAR_V2_PCT_DECIMALS),
        normalizeRadarV2Number(row.move_60s_pct, RADAR_V2_PCT_DECIMALS),
        normalizeRadarV2Number(row.volume_5s, RADAR_V2_VOLUME_DECIMALS),
        normalizeRadarV2Number(row.volume_15s, RADAR_V2_VOLUME_DECIMALS),
        normalizeRadarV2Number(row.volume_60s, RADAR_V2_VOLUME_DECIMALS),
        normalizeRadarV2Number(row.session_volume, RADAR_V2_VOLUME_DECIMALS),
        normalizeRadarV2Number(
          row.dollar_volume_60s,
          RADAR_V2_DOLLAR_DECIMALS,
        ),
        normalizeRadarV2Number(row.acceleration_5m, RADAR_V2_ACCEL_DECIMALS),
        normalizeRadarV2Number(row.rvol_5m, 2),
        normalizeRadarV2Number(row.volume_velocity, RADAR_V2_VOLUME_DECIMALS),
        normalizeRadarV2Number(row.volume_acceleration_pct, 1),
        normalizeRadarV2Number(row.session_high, RADAR_V2_PRICE_DECIMALS),
        normalizeRadarV2Number(row.session_low, RADAR_V2_PRICE_DECIMALS),
        normalizeRadarV2Number(
          row.distance_from_hod_pct,
          RADAR_V2_PCT_DECIMALS,
        ),
        normalizeRadarV2Number(row.session_vwap, RADAR_V2_PRICE_DECIMALS),
        row.vwap_side,
        row.geometry_partial ? "1" : "0",
        row.vwap_partial ? "1" : "0",
        row.freshness_class,
        fingerprintClock(row.last_new_hod_at),
        fingerprintClock(row.last_hod_attempt_at),
        fingerprintClock(row.last_hod_break_at),
        fingerprintClock(row.last_hod_reject_at),
        fingerprintClock(row.last_vwap_cross_at),
        fingerprintClock(row.last_vwap_reclaim_at),
        fingerprintClock(row.last_vwap_loss_at),
        fingerprintClock(row.last_volume_burst_at),
        fingerprintClock(row.last_price_move_at),
        fingerprintClock(row.last_acceleration_at),
        fingerprintClock(row.promoted_at),
        fingerprintClock(row.lifecycle_entered_at),
        row.primary_scanner_event ?? "",
        fingerprintClock(row.primary_scanner_event_at),
      ].join("\t")
    )
    .sort();
  return `${tradingDate}|${sessionKind}|${candidates.length}\n${
    lines.join("\n")
  }`;
}

export type RadarV2WriteReason =
  | "bootstrap"
  | "session"
  | "events"
  | "fingerprint"
  | "checkpoint"
  | "backoff"
  | "skip";

/** Minimum backoff after a failed V2 RPC before another churn write. */
export const RADAR_V2_PERSIST_FAILURE_COOLDOWN_MS = 15_000;

/** Cap so sustained DB timeouts do not hammer replace RPC every eval tick. */
export const RADAR_V2_PERSIST_FAILURE_BACKOFF_CAP_MS = 60_000;

export function radarV2PersistFailureBackoffMs(checkpointMs: number): number {
  const cappedCheckpoint = Math.min(
    Math.max(checkpointMs, RADAR_V2_PERSIST_FAILURE_COOLDOWN_MS),
    RADAR_V2_PERSIST_FAILURE_BACKOFF_CAP_MS,
  );
  return Math.max(RADAR_V2_PERSIST_FAILURE_COOLDOWN_MS, cappedCheckpoint);
}
export {
  createRadarV2EventPublishQueue,
  RADAR_V2_MAX_EVENTS_PER_PUBLISH,
  type RadarV2EventPublishQueue,
} from "./radar-v2-event-queue.ts";

export type RadarV2WriteDecision = {
  shouldWrite: boolean;
  reason: RadarV2WriteReason;
  fingerprint: string;
  eventKeys: string[];
};

export type RadarV2ChurnInput = {
  wallNowMs: number;
  checkpointMs: number;
  tradingDate: string;
  sessionKind: string;
  candidates: RadarV22CandidateRow[];
  events: RadarV22EventRow[];
  sessionTransition: SessionTransition | null;
  sessionReset: boolean;
};

function isForcedSessionWrite(input: RadarV2ChurnInput): boolean {
  if (input.sessionReset) return true;
  const t = input.sessionTransition;
  return t === "hard_reset" || t === "soft_pm_rth" || t === "soft_rth_ah" ||
    t === "park_closed";
}

export type RadarV2WriteGate = {
  decide(input: RadarV2ChurnInput): RadarV2WriteDecision;
  /** Stages only events not yet persisted (see `lastEventKeys`). */
  stageIncoming(events: readonly RadarV22EventRow[]): void;
  markSuccess(
    decision: RadarV2WriteDecision,
    persistedAtMs: number,
    persistedEventKeys?: readonly string[],
  ): void;
  markFailure(failedAtMs: number): void;
  eventQueue: import("./radar-v2-event-queue.ts").RadarV2EventPublishQueue;
};

/**
 * Last-success fingerprint/event keys update only after a successful V2 RPC.
 * A failed write leaves the gate unchanged so the next eval retries.
 */
export function createRadarV2WriteGate(): RadarV2WriteGate {
  let lastFingerprint: string | null = null;
  let lastEventKeys = new Set<string>();
  let lastSuccessMs: number | null = null;
  let lastFailureMs: number | null = null;
  const eventQueue = createRadarV2EventPublishQueue();

  return {
    eventQueue,
    stageIncoming(events) {
      const novel = events.filter((ev) => !lastEventKeys.has(eventKey(ev)));
      eventQueue.stageIncoming(novel);
    },
    decide(input) {
      const fingerprint = fingerprintRadarV2Generation(
        input.tradingDate,
        input.sessionKind,
        input.candidates,
      );
      const pendingKeys = eventQueue.pendingKeys();
      const eventKeys = pendingKeys.length > 0
        ? pendingKeys
        : input.events.map(eventKey);
      const decision = (
        shouldWrite: boolean,
        reason: RadarV2WriteReason,
      ): RadarV2WriteDecision => ({
        shouldWrite,
        reason,
        fingerprint,
        eventKeys,
      });

      const failureBackoffMs = radarV2PersistFailureBackoffMs(
        input.checkpointMs,
      );
      if (
        lastFailureMs !== null &&
        input.wallNowMs - lastFailureMs < failureBackoffMs &&
        !isForcedSessionWrite(input)
      ) {
        return decision(false, "backoff");
      }

      if (eventQueue.pendingCount() > 0) return decision(true, "events");

      if (lastFingerprint === null) return decision(true, "bootstrap");
      if (isForcedSessionWrite(input)) return decision(true, "session");
      if (eventKeys.some((key) => !lastEventKeys.has(key))) {
        return decision(true, "events");
      }
      if (fingerprint !== lastFingerprint) {
        return decision(true, "fingerprint");
      }
      const elapsed = lastSuccessMs === null
        ? input.checkpointMs
        : input.wallNowMs - lastSuccessMs;
      if (elapsed >= input.checkpointMs) {
        return decision(true, "checkpoint");
      }
      return decision(false, "skip");
    },
    markSuccess(decision, persistedAtMs, persistedEventKeys) {
      lastFingerprint = decision.fingerprint;
      const merged = new Set(lastEventKeys);
      for (const key of persistedEventKeys ?? decision.eventKeys) merged.add(key);
      lastEventKeys = merged;
      lastSuccessMs = persistedAtMs;
      lastFailureMs = null;
    },
    markFailure(failedAtMs) {
      lastFailureMs = failedAtMs;
    },
  };
}

export type RadarV2PublishEligibility = {
  staleTransition: boolean;
  liveSurveillance: boolean;
  sessionReset: boolean;
  persistEmpty: boolean;
  sessionKind: string;
  sessionTransition?: SessionTransition | null;
  feedStale?: boolean;
  board?: { feedStale?: boolean };
};

/**
 * Flag/stale gate, then churn control. Marks the fingerprint only after
 * `publishRadarV2Generation` returns ok. Never throws.
 */
export async function publishRadarV2IfNeeded(opts: {
  flagEnabled: boolean;
  result: RadarV2PublishEligibility & {
    persistenceV2: PersistenceV2View;
    sessionTransition: SessionTransition | null;
  };
  gate: RadarV2WriteGate;
  wallNowMs: number;
  checkpointMs: number;
  generationId: string;
  syncedAt: string;
  rpc: RadarV2RpcFn;
  /** Clock after the RPC returns. Cooldown starts then, not at eval start. */
  nowMs?: () => number;
}): Promise<"skipped" | PublishRadarResult> {
  if (!shouldPublishRadarV2(opts.flagEnabled, opts.result)) {
    return "skipped";
  }
  try {
    let view = opts.result.persistenceV2;
    const stale = resultFeedStale(opts.result) || view.feedStale;
    const transition = opts.result.sessionTransition;
    if (
      stale &&
      (transition === "soft_pm_rth" || transition === "soft_rth_ah") &&
      view.candidates.length > 0
    ) {
      view = { ...view, candidates: [], archived: [] };
    }
    const args = replaceArgsFromView({
      generationId: opts.generationId,
      syncedAt: opts.syncedAt,
      view,
    });
    opts.gate.stageIncoming(args.p_events);
    const eventBatch = opts.gate.eventQueue.nextBatch();
    args.p_events = eventBatch;
    args.p_candidates = args.p_candidates.map((row) => ({
      ...row,
      generation_id: opts.generationId,
      updated_at: opts.syncedAt,
    }));
    const decision = opts.gate.decide({
      wallNowMs: opts.wallNowMs,
      checkpointMs: opts.checkpointMs,
      tradingDate: args.p_trading_date,
      sessionKind: args.p_session_kind,
      candidates: args.p_candidates,
      events: eventBatch,
      sessionTransition: opts.result.sessionTransition,
      sessionReset: opts.result.sessionReset,
    });
    if (!decision.shouldWrite) return "skipped";
    // Empty soft_rth_ah replaces would delete same-day AH rows without a
    // closed-session snapshot. Keep DB rows until park_closed archives them.
    // Allow the write only when non-session events still need a flush.
    if (
      transition === "soft_rth_ah" &&
      args.p_candidates.length === 0 &&
      !eventBatch.some((event) => event.symbol !== SESSION_EVENT_SYMBOL)
    ) {
      return "skipped";
    }
    const result = await publishRadarV2Generation(opts.rpc, args);
    if (result.ok && result.applied !== false) {
      const persistedKeys = eventBatch.map(eventKey);
      opts.gate.eventQueue.confirmPersisted(eventBatch);
      opts.gate.markSuccess(decision, opts.wallNowMs, persistedKeys);
    } else {
      opts.gate.markFailure(opts.nowMs?.() ?? opts.wallNowMs);
    }
    return result;
  } catch {
    opts.gate.markFailure(opts.nowMs?.() ?? opts.wallNowMs);
    return { ok: false, code: "persist_failed" };
  }
}

/**
 * Closed-session park: optionally flush the last live candidate generation,
 * then publish the empty closed replace that triggers RPC snapshot copy.
 *
 * Flush and empty-closed must use distinct generation ids and a strictly
 * later p_synced_at. Reusing the same fence keys returns already_current and
 * skips the closed-session snapshot branch.
 */
function flushStageCommitted(
  result: PublishRadarResult,
): boolean {
  if (!result.ok) return false;
  if (result.applied === false && result.reason === "stale_generation") {
    return false;
  }
  return result.applied !== false;
}

export async function publishRadarV2ClosedParkIfNeeded(opts: {
  flagEnabled: boolean;
  result: RadarV2PublishEligibility & {
    persistenceV2: PersistenceV2View;
    sessionTransition: SessionTransition | null;
    preParkFlush: PersistenceV2View | null;
  };
  gate: RadarV2WriteGate;
  wallNowMs: number;
  checkpointMs: number;
  generationId: string;
  syncedAt: string;
  rpc: RadarV2RpcFn;
  nowMs?: () => number;
  recovery?: ClosedParkRecovery | null;
  parkRetryIntervalMs?: number;
}): Promise<"skipped" | PublishRadarResult | ClosedParkBackoffResult> {
  if (!shouldPublishRadarV2(opts.flagEnabled, opts.result)) {
    return "skipped";
  }
  const recovery = opts.recovery;
  if (recovery && !shouldAttemptParkRpc(
    recovery,
    opts.wallNowMs,
    opts.parkRetryIntervalMs,
  )) {
    return parkBackoffResult();
  }

  const flush = opts.result.preParkFlush;
  const hasFlush = Boolean(flush && flush.candidates.length > 0);
  let closedGenerationId = opts.generationId;
  let closedSyncedAt = opts.syncedAt;

  if (hasFlush && recovery && recovery.stage === "flush") {
    if (recovery) markParkRpcAttempt(recovery, opts.wallNowMs);
    try {
      log("info", "radar_v2_park_flush_attempt", {
        trading_date: flush!.tradingDate,
        session_kind: flush!.sessionKind,
        candidate_count: flush!.candidates.length,
        generation_id: recovery.flushGenerationId,
      });
      const flushArgs = replaceArgsFromView({
        generationId: recovery.flushGenerationId,
        syncedAt: recovery.flushSyncedAt,
        view: flush!,
      });
      flushArgs.p_candidates = flushArgs.p_candidates.map((row) => ({
        ...row,
        generation_id: recovery.flushGenerationId,
        updated_at: recovery.flushSyncedAt,
      }));
      const flushDecision = opts.gate.decide({
        wallNowMs: opts.wallNowMs,
        checkpointMs: opts.checkpointMs,
        tradingDate: flushArgs.p_trading_date,
        sessionKind: flushArgs.p_session_kind,
        candidates: flushArgs.p_candidates,
        events: flushArgs.p_events,
        sessionTransition: "park_closed",
        sessionReset: false,
      });
      if (!flushDecision.shouldWrite) {
        return parkBackoffResult();
      }
      const flushResult = await publishRadarV2Generation(opts.rpc, flushArgs);
      const flushCommitted = flushStageCommitted(flushResult) ||
        (flushResult.ok && flushResult.reason === "already_current");
      if (!flushCommitted) {
        opts.gate.markFailure(opts.nowMs?.() ?? opts.wallNowMs);
        log("warn", "radar_v2_park_flush_failed", {
          ok: flushResult.ok,
          code: flushResult.ok ? null : flushResult.code,
          applied: flushResult.ok ? flushResult.applied : null,
          reason: flushResult.ok ? flushResult.reason ?? null : null,
        });
        return flushResult;
      }
      opts.gate.markSuccess(flushDecision, opts.wallNowMs, flushDecision.eventKeys);
      advanceParkStageAfterFlush(recovery, true);
      log("info", "radar_v2_park_flush_committed", {
        trading_date: flush!.tradingDate,
        session_kind: flush!.sessionKind,
        candidate_count: flush!.candidates.length,
        reason: flushResult.ok ? flushResult.reason ?? null : null,
      });
    } catch {
      opts.gate.markFailure(opts.nowMs?.() ?? opts.wallNowMs);
      log("error", "radar_v2_park_flush_failed", { code: "persist_failed" });
      return { ok: false, code: "persist_failed" };
    }
  }

  if (recovery) {
    closedGenerationId = recovery.closedGenerationId;
    closedSyncedAt = recovery.closedSyncedAt;
  } else if (hasFlush) {
    closedGenerationId = crypto.randomUUID();
    closedSyncedAt = new Date(opts.wallNowMs + 1).toISOString();
  }

  if (recovery && recovery.stage === "closed" && !hasFlush) {
    markParkRpcAttempt(recovery, opts.wallNowMs);
  } else if (recovery && recovery.stage === "closed" && hasFlush) {
    markParkRpcAttempt(recovery, opts.wallNowMs);
  }

  const closedOpts = {
    ...opts,
    generationId: closedGenerationId,
    syncedAt: closedSyncedAt,
  };
  log("info", "radar_v2_park_closed_attempt", {
    trading_date: opts.result.persistenceV2.tradingDate,
    generation_id: closedGenerationId,
    stage: recovery?.stage ?? null,
    has_pre_park_flush: hasFlush,
  });
  const closedResult = await publishRadarV2IfNeeded(closedOpts);
  if (closedResult === "skipped") {
    return parkBackoffResult();
  }
  const closedCommitted = closedResult.ok && closedResult.applied !== false ||
    (closedResult.ok && closedResult.reason === "already_current");
  if (!closedCommitted) {
    log("warn", "radar_v2_park_closed_failed", {
      ok: closedResult.ok,
      code: closedResult.ok ? null : closedResult.code,
      applied: closedResult.ok ? closedResult.applied : null,
      reason: closedResult.ok ? closedResult.reason ?? null : null,
    });
    opts.gate.markFailure(opts.nowMs?.() ?? opts.wallNowMs);
    return closedResult;
  }
  log("info", "radar_v2_park_closed_committed", {
    trading_date: opts.result.persistenceV2.tradingDate,
    reason: closedResult.reason ?? null,
  });
  return closedResult;
}

