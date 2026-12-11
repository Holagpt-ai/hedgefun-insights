import type { CalendarExceptionLoader } from "../baseline/persist.ts";
import type { FetchLike } from "../baseline/grouped.ts";
import type { WorkerEnv } from "../env.ts";
import { log } from "../log.ts";
import { isoFromMs } from "./time.ts";
import { mergeRadarConfig, type RadarV22Config } from "./config.ts";
import { createRadarEngine, persistableGeneration } from "./engine.ts";
import { createTod5mBaselineCache } from "./tod-5m-baseline-cache.ts";
import { createParticipationBaselineCache } from "./participation-baseline-cache.ts";
import { createRadarBridge } from "../bridge.ts";
import { type LeaseClient } from "./lease.ts";
import {
  publishRadarGeneration,
  type RadarRpcFn,
  type SetStatusFn,
} from "./persist.ts";
import {
  createClosedParkRecovery,
  createRadarV2WriteGate,
  isClosedParkFullyCommitted,
  isParkBackoffResult,
  isRadarV2PublishCommitted,
  publishRadarV2ClosedParkIfNeeded,
  publishRadarV2IfNeeded,
  type ClosedParkBackoffResult,
  type ClosedParkRecovery,
  type PublishRadarResult,
  type RadarV2RpcFn,
} from "./persist_v2.ts";

type V2LoopOutcome =
  | PublishRadarResult
  | "skipped"
  | ClosedParkBackoffResult;

function v2ForHealthAndTelemetry(
  v2: V2LoopOutcome,
): PublishRadarResult | "skipped" {
  return isParkBackoffResult(v2) ? "skipped" : v2;
}
import { refreshEligibleUniverse } from "./snapshot.ts";
import type { RadarConnectionState, RadarHealthSnapshot } from "./types.ts";
import { createFeedTelemetryTracker } from "./feed-telemetry.ts";
import {
  OVERNIGHT_SCANNER_PIPELINE_READY,
} from "../../../../supabase/functions/_shared/markets/equity-session-control.ts";
import { realtimeTapeExpectedAt, type RadarTapeSessionContext } from "./session.ts";
import { parseAggregateEvent } from "./parse.ts";
import { createRadarSocket, type RadarWsConnect } from "./ws.ts";
import type { EvaluateResult } from "./engine.ts";
import {
  healthStatusOnWsSubscribed,
  resolveRadarLoopHealth,
  shouldClearPersistFailureTelemetry,
} from "./run-health.ts";

export type RadarHealthSink = {
  applyRadar(snapshot: RadarHealthSnapshot): void;
  noteRadarPersistFailure?: (code: string) => void;
};

function interruptibleSleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      resolve();
    }, { once: true });
  });
}

export type RadarRuntime = {
  stop: () => Promise<void>;
};

export function startRadarV22(opts: {
  env: WorkerEnv;
  fetch: FetchLike;
  loadExceptions: CalendarExceptionLoader;
  health: RadarHealthSink;
  signal: AbortSignal;
  config?: Partial<RadarV22Config>;
  connect?: RadarWsConnect;
  nowMs?: () => number;
  newId?: () => string;
  sleep?: (ms: number) => Promise<void>;
  lease?: LeaseClient;
  rpc?: RadarRpcFn;
  rpcV2?: RadarV2RpcFn;
  setStatus?: SetStatusFn;
  holderId?: string;
}): RadarRuntime {
  const config = mergeRadarConfig({
    sentinelEnabled: opts.env.radarSentinelEnabled,
    ...opts.config,
  });
  const nowMs = opts.nowMs ?? (() => Date.now());
  const newId = opts.newId ?? (() => crypto.randomUUID());
  const sleep = opts.sleep ??
    ((ms) => interruptibleSleep(ms, opts.signal));
  const bridged = createRadarBridge({
    bridgeUrl: opts.env.radarBridgeUrl,
    workerSecret: opts.env.radarWorkerSecret,
    fetch: opts.fetch,
    sleep: opts.sleep,
  });
  const lease = opts.lease ?? bridged.lease;
  const rpc = opts.rpc ?? bridged.radarRpc;
  const rpcV2 = opts.rpcV2 ?? bridged.radarV2Rpc;
  const setStatus = opts.setStatus ?? bridged.setStatus;
  const holderId = opts.holderId ?? `radar-${crypto.randomUUID()}`;
  let calendarExceptions: Awaited<ReturnType<CalendarExceptionLoader>> = [];
  const todBaselineCache = createTod5mBaselineCache({
    apiKey: opts.env.polygonApiKey,
    fetch: opts.fetch,
    exceptions: () => calendarExceptions,
  });
  const participationBaselineCache = createParticipationBaselineCache({
    apiKey: opts.env.polygonApiKey,
    fetch: opts.fetch,
    exceptions: () => calendarExceptions,
  });
  const engine = createRadarEngine({
    config,
    exceptions: [],
    todBaselineCache,
    participationBaselineCache,
  });
  const tapeContext: RadarTapeSessionContext = {
    activation: opts.env.equity23x5Activation,
    overnightPipelineReady: OVERNIGHT_SCANNER_PIPELINE_READY,
  };
  const feedTracker = createFeedTelemetryTracker({
    provider: opts.env.marketDataProvider,
    configuredFeedMode: opts.env.marketDataFeedMode,
    tapeExpectedAt: (atMs) => realtimeTapeExpectedAt(atMs, calendarExceptions, tapeContext),
  });
  let lastPersistFailedAt: string | null = null;
  let lastPersistErrorCode: string | null = null;
  /** Set on V1 RPC failure; cleared only on a later successful V1 publish. */
  let v1RecoveryRequired = false;
  let leaseHeld = false;
  let connectionState: RadarConnectionState = "idle";
  let lastPublishedGeneration: string | null = null;
  const v2Gate = createRadarV2WriteGate();
  let closedParkRecovery: ClosedParkRecovery | null = null;
  let running = true;
  let socket: ReturnType<typeof createRadarSocket> | null = null;

  function healthSnapshot(
    status: RadarHealthSnapshot["status"],
  ): RadarHealthSnapshot {
    const counters = engine.counters();
    const board = engine.snapshot();
    const eventMs = engine.eventNowMs();
    const sentinel = engine.sentinelStats();
    return {
      status,
      connection_state: connectionState,
      last_provider_event_at: eventMs !== null ? isoFromMs(eventMs) : null,
      last_published_generation: lastPublishedGeneration ??
        board.generationId,
      active_symbol_count:
        board.rows.filter((row) =>
          row.lifecycle === "ACTIVE" || row.lifecycle === "REACTIVATED"
        ).length,
      correction_count: counters.correctionCount,
      duplicate_count: counters.duplicateCount,
      out_of_order_count: counters.outOfOrderCount,
      reconnect_count: counters.reconnectCount,
      lease_held: leaseHeld,
      sentinel_enabled: sentinel.enabled,
      sentinel_live: sentinel.live,
      promoted_count: sentinel.promoted,
      promotion_cap: sentinel.cap,
      sentinel_evictions: sentinel.evictions,
      promotions_total: sentinel.promotionsTotal,
      demotions_total: sentinel.demotionsTotal,
      cap_rejections: sentinel.capRejections,
      rss_bytes: sentinel.rssBytes,
      market_feed: feedTracker.snapshot(nowMs()),
      last_persist_failed_at: lastPersistFailedAt,
      last_persist_error_code: lastPersistErrorCode,
    };
  }

  function notePersistFailure(code: string): void {
    lastPersistErrorCode = code;
    lastPersistFailedAt = isoFromMs(nowMs()) ??
      new Date(nowMs()).toISOString();
    opts.health.noteRadarPersistFailure?.(code);
  }

  function tryClearPersistFailure(input: {
    v2: V2LoopOutcome;
    v1Attempted: boolean;
    v1Ok: boolean;
  }): void {
    if (
      !shouldClearPersistFailureTelemetry({
        persistenceV2Enabled: opts.env.radarPersistenceV2Enabled,
        v1RecoveryRequired,
        v2: v2ForHealthAndTelemetry(input.v2),
        v1Attempted: input.v1Attempted,
        v1Ok: input.v1Ok,
      })
    ) {
      return;
    }
    lastPersistErrorCode = null;
    lastPersistFailedAt = null;
  }

  function attachFeedTelemetry(
    result: EvaluateResult,
    wallNow: number,
  ): EvaluateResult {
    const snap = feedTracker.snapshot(wallNow);
    return {
      ...result,
      persistenceV2: {
        ...result.persistenceV2,
        feedTelemetry: snap,
        feedStale: result.persistenceV2.feedStale || snap.stale,
      },
    };
  }

  async function publishV2ForResult(
    result: EvaluateResult,
    generationId: string,
    syncedAt: string,
    wallNow: number,
  ) {
    const publishOpts = {
      flagEnabled: opts.env.radarPersistenceV2Enabled,
      result,
      gate: v2Gate,
      wallNowMs: wallNow,
      checkpointMs: opts.env.radarPersistenceV2CheckpointMs,
      generationId,
      syncedAt,
      rpc: rpcV2,
      nowMs,
      recovery: closedParkRecovery,
    };
    if (result.sessionTransition === "park_closed") {
      return await publishRadarV2ClosedParkIfNeeded(publishOpts);
    }
    return await publishRadarV2IfNeeded(publishOpts);
  }

  function ensureClosedParkRecovery(
    result: EvaluateResult,
    generationId: string,
    syncedAt: string,
    wallNow: number,
  ): void {
    if (result.sessionTransition !== "park_closed") return;
    if (closedParkRecovery !== null) return;
    const closedGenerationId = newId();
    const closedSyncedAt = new Date(wallNow + 1).toISOString();
    closedParkRecovery = createClosedParkRecovery({
      tradingDate: result.persistenceV2.tradingDate,
      flushGenerationId: generationId,
      flushSyncedAt: syncedAt,
      closedGenerationId,
      closedSyncedAt,
    });
    const flushCount = result.preParkFlush?.candidates.length ?? 0;
    if (flushCount === 0) {
      closedParkRecovery.stage = "closed";
    }
  }

  function pushHealth(status: RadarHealthSnapshot["status"]): void {
    opts.health.applyRadar(healthSnapshot(status));
  }

  pushHealth("degraded");

  const evaluateAndPublish = async () => {
    const generationId = newId();
    const wallNow = nowMs();
    const tradingDate = engine.surveillanceDateAt(wallNow);
    const tapeSymbols = engine.symbolsWithTape();
    if (tradingDate && tapeSymbols.length > 0) {
      // History hydrates the cache for a later cycle. This cycle publishes
      // with whatever baselines are already verified.
      void todBaselineCache.warm(tapeSymbols, tradingDate).catch(() => {
        log("warn", "radar_tod_baseline_warm_failed", {
          code: "baseline_unavailable",
        });
      });
      void participationBaselineCache.warm(tapeSymbols, tradingDate).catch(() => {
        log("warn", "radar_participation_baseline_warm_failed", {
          code: "baseline_unavailable",
        });
      });
    }
    const result = attachFeedTelemetry(
      engine.evaluate(wallNow, generationId),
      wallNow,
    );
    const syncedAt = isoFromMs(wallNow) ?? new Date(wallNow).toISOString();
    if (result.sessionReset) {
      closedParkRecovery = null;
    }
    ensureClosedParkRecovery(result, generationId, syncedAt, wallNow);
    if (result.staleTransition) {
      await setStatus({
        p_status: result.board.rows.length > 0 ? "stale" : "empty",
        p_last_provider_event_at: result.board.lastProviderEventAt,
        p_synced_at: syncedAt,
      });
      const v2 = await publishV2ForResult(result, generationId, syncedAt, wallNow);
      if (isParkBackoffResult(v2)) {
        // Paced park retry; keep prior failure telemetry.
      } else if (v2 !== "skipped" && !v2.ok) {
        notePersistFailure(v2.code ?? "persist_failed");
        log("error", "radar_persist_v2_failed", { code: v2.code });
      } else {
        tryClearPersistFailure({ v2, v1Attempted: false, v1Ok: true });
      }
      pushHealth(
        resolveRadarLoopHealth({
          leaseHeld,
          feedStale: true,
          persistenceV2Enabled: opts.env.radarPersistenceV2Enabled,
          v2: v2ForHealthAndTelemetry(v2),
          v1Attempted: false,
          v1Ok: true,
          unresolvedPersistFailure: lastPersistErrorCode !== null ||
            v1RecoveryRequired,
        }),
      );
      return;
    }
    let v1PersistOk = true;
    if (result.published) {
      const persist = persistableGeneration(result);
      const published = await publishRadarGeneration(rpc, {
        p_generation_id: generationId,
        p_rows: persist.rows.map((row) => ({
          ...row,
          generation_id: generationId,
          updated_at: syncedAt,
        })),
        p_archive: persist.archives.map((row) => ({
          ...row,
          generation_id: generationId,
          archived_at: syncedAt,
        })),
        p_session_date: persist.sessionDate,
        p_synced_at: syncedAt,
        p_status: persist.status,
        p_last_provider_event_at: result.board.lastProviderEventAt,
      });
      v1PersistOk = published.ok;
      if (published.ok) {
        v1RecoveryRequired = false;
        lastPublishedGeneration = generationId;
        if (
          !opts.env.radarPersistenceV2Enabled &&
          shouldClearPersistFailureTelemetry({
            persistenceV2Enabled: false,
            v1RecoveryRequired: false,
            v2: "skipped",
            v1Attempted: true,
            v1Ok: true,
          })
        ) {
          lastPersistErrorCode = null;
          lastPersistFailedAt = null;
        }
      } else {
        v1RecoveryRequired = true;
        notePersistFailure(published.code);
        log("error", "radar_persist_failed", { code: published.code });
      }
    }

    const v2 = await publishV2ForResult(result, generationId, syncedAt, wallNow);
    if (isParkBackoffResult(v2)) {
      // Paced retry; keep failure telemetry until a committed park outcome.
    } else if (v2 !== "skipped" && !v2.ok) {
      notePersistFailure(v2.code ?? "persist_failed");
      log("error", "radar_persist_v2_failed", { code: v2.code });
    } else {
      tryClearPersistFailure({ v2, v1Attempted: result.published, v1Ok: v1PersistOk });
    }
    if (
      result.sessionTransition === "park_closed" &&
      isClosedParkFullyCommitted(v2, closedParkRecovery, result.preParkFlush)
    ) {
      engine.acknowledgeClosedParkCommitted();
      closedParkRecovery = null;
      tryClearPersistFailure({ v2, v1Attempted: result.published, v1Ok: v1PersistOk });
      log("info", "radar_v2_park_acknowledged", {
        trading_date: result.persistenceV2.tradingDate,
      });
    } else if (
      result.sessionTransition === "park_closed" &&
      engine.hasPendingClosedPark() &&
      !isParkBackoffResult(v2)
    ) {
      log("warn", "radar_v2_park_outstanding", {
        trading_date: result.persistenceV2.tradingDate,
        stage: closedParkRecovery?.stage ?? null,
        v2_ok: v2 !== "skipped" && v2.ok,
        v2_committed: v2 !== "skipped" && isRadarV2PublishCommitted(v2),
      });
    }

    if (!result.published && !opts.env.radarPersistenceV2Enabled) {
      pushHealth(leaseHeld ? "running" : "degraded");
      return;
    }
    pushHealth(
      resolveRadarLoopHealth({
        leaseHeld,
        feedStale: result.board.feedStale,
        persistenceV2Enabled: opts.env.radarPersistenceV2Enabled,
        v2: v2ForHealthAndTelemetry(v2),
        v1Attempted: result.published,
        v1Ok: v1PersistOk,
        unresolvedPersistFailure: lastPersistErrorCode !== null ||
          v1RecoveryRequired ||
          (result.sessionTransition === "park_closed" &&
            engine.hasPendingClosedPark()),
      }),
    );
  };

  const startSocket = () => {
    socket?.stop();
    socket = createRadarSocket({
      feedMode: opts.env.marketDataFeedMode,
      apiKey: opts.env.polygonApiKey,
      config,
      connect: opts.connect,
      sleep,
      nowMs,
      exceptions: () => calendarExceptions,
      tapeContext,
      onEvent: (raw, receiveMs) => {
        engine.ingest(raw, receiveMs);
        const bar = parseAggregateEvent(raw);
        if (bar) feedTracker.noteMarketMessage(bar.e, receiveMs);
      },
      onState: (state) => {
        connectionState = state;
        feedTracker.setConnectionState(state);
        const subscribedHealth = healthStatusOnWsSubscribed({
          leaseHeld,
          connectionState: state,
          unresolvedPersistFailure: lastPersistErrorCode !== null ||
            v1RecoveryRequired,
        });
        if (subscribedHealth !== null) pushHealth(subscribedHealth);
        if (
          leaseHeld && (state === "disconnected" || state === "reconnecting")
        ) {
          pushHealth("degraded");
        }
      },
      onEndpointChange: (endpoint) => {
        feedTracker.setActiveEndpoint(endpoint);
      },
      onReconnect: () => {
        engine.incrementReconnect();
      },
      shouldRun: () => running && leaseHeld && !opts.signal.aborted,
    });
    socket.start();
  };

  const MEMORY_LOG_MS = 30_000;

  function logMemory(): void {
    const mem = engine.memorySnapshot();
    log("info", "radar_memory", {
      heap_used_bytes: mem.heapUsedBytes,
      rss_bytes: mem.rssBytes,
      universe_size: mem.universeSize,
      sentinel_live: mem.sentinelLive,
      promoted_count: mem.promotedCount,
      radar_book_symbols: mem.radarBookSymbols,
      radar_book_bars: mem.radarBookBars,
      candidate_rows: mem.candidateRows,
      v2_candidate_rows: mem.v2CandidateRows,
    });
  }

  const loop = async () => {
    let lastSnapshotMs = 0;
    let lastEvalMs = 0;
    let lastHeartbeatMs = 0;
    let lastMemoryLogMs = 0;

    while (running && !opts.signal.aborted) {
      const wallNow = nowMs();
      try {
        if (!leaseHeld) {
          leaseHeld = await lease.tryAcquire(holderId, config.leaseTtlMs);
          if (!leaseHeld) {
            pushHealth("degraded");
            await sleep(config.leaseRenewMs);
            continue;
          }
          log("info", "radar_lease_acquired", {});
          lastHeartbeatMs = wallNow;
          try {
            const exceptions = await opts.loadExceptions();
            calendarExceptions = exceptions;
            engine.setExceptions(exceptions);
          } catch {
            log("warn", "radar_calendar_load_failed", {
              code: "calendar_unavailable",
            });
          }
          startSocket();
        }

        if (wallNow - lastHeartbeatMs >= config.leaseRenewMs) {
          const ok = await lease.heartbeat(holderId, config.leaseTtlMs);
          lastHeartbeatMs = wallNow;
          if (!ok) {
            leaseHeld = false;
            socket?.stop();
            connectionState = "idle";
            pushHealth("degraded");
            log("warn", "radar_lease_lost", {});
            continue;
          }
        }

        if (
          wallNow - lastSnapshotMs >= config.snapshotRefreshMs ||
          lastSnapshotMs === 0
        ) {
          try {
            const universe = await refreshEligibleUniverse({
              apiKey: opts.env.polygonApiKey,
              fetch: opts.fetch,
              config,
              sleep,
            });
            engine.setUniverse(universe);
            lastSnapshotMs = wallNow;
            const sentinel = engine.sentinelStats();
            log("info", "radar_universe_refreshed", {
              size: universe.size,
              sentinel_enabled: sentinel.enabled,
              sentinel_live: sentinel.live,
              promoted_count: sentinel.promoted,
              promotion_cap: sentinel.cap,
            });
            logMemory();
            lastMemoryLogMs = wallNow;
          } catch {
            log("error", "radar_snapshot_failed", {
              code: "provider_unavailable",
            });
            if (lastSnapshotMs === 0) lastSnapshotMs = wallNow;
          }
        }

        if (wallNow - lastEvalMs >= config.evaluationIntervalMs) {
          await evaluateAndPublish();
          lastEvalMs = wallNow;
        }

        if (leaseHeld && wallNow - lastMemoryLogMs >= MEMORY_LOG_MS) {
          logMemory();
          lastMemoryLogMs = wallNow;
        }
      } catch (error) {
        const code = error && typeof error === "object" && "code" in error
          ? String((error as { code: unknown }).code)
          : "internal_error";
        log("error", "radar_loop_failed", { code });
        pushHealth("degraded");
      }
      await sleep(250);
    }

    socket?.stop();
    if (leaseHeld) {
      await lease.release(holderId);
      leaseHeld = false;
    }
    pushHealth("degraded");
  };

  const runningLoop = loop();

  return {
    async stop() {
      running = false;
      socket?.stop();
      if (leaseHeld) {
        await lease.release(holderId);
        leaseHeld = false;
      }
      await runningLoop;
    },
  };
}
