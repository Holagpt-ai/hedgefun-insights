/**
 * Production behavior-profile activation runner.
 *
 * Transport: radar-worker-bridge (preferred when RADAR_BRIDGE_URL is set) or direct Postgres.
 * Canonical list/upsert via behavior_profile_list_candidates / behavior_profile_upsert on the bridge,
 * or behavior_profile_list_candidates_v1 / behavior_profile_upsert_v1 over Postgres.
 * Does not fetch market data or mutate campaign state.
 */

import { parseBehaviorProfileRunnerConfig } from "@/lib/behavior-profile/behavior-profile-runner-config";
import {
  BridgeBehaviorProfileRepository,
  PostgresBehaviorProfileRepository,
} from "@/lib/behavior-profile/behavior-profile-repository";
import { verifyBehaviorProfileBridgeConnection } from "@/lib/behavior-profile/behavior-profile-bridge-guard";
import { recomputeSecurityBehaviorProfiles } from "@/lib/behavior-profile/recompute-security-behavior-profiles";
import {
  HistoricalBridgeClient,
  requireHistoricalBridgeConfig,
} from "@/lib/persistence/historical-bridge-client";
import {
  resolveHistoricalPersistenceTransport,
  type HistoricalPersistenceTransport,
} from "@/lib/persistence/historical-persistence";
import {
  loadDotEnvFiles,
  openProductionSql,
  PRODUCTION_PROJECT_REF,
  requireProductionDatabaseUrl,
  verifyProductionDatabaseConnection,
} from "@/lib/persistence/production-database";
import { BridgeSecurityIntelligenceRepository } from "@/lib/security-intelligence/bridge-security-intelligence";
import { PostgresSecurityIntelligenceRepository } from "@/lib/security-intelligence/postgres-security-intelligence";
import type { BehaviorProfileRepository } from "@/lib/behavior-profile/behavior-profile-repository";
import type { BehaviorProfileSourceReader } from "@/lib/behavior-profile/recompute-behavior-profile";
import type { SecurityId } from "@/types/security-identity";
import type { Sql } from "postgres";

export type BehaviorProfileRunStopReason =
  | "exhausted"
  | "max_securities"
  | "max_batches"
  | "failed_security"
  | "fatal";

loadDotEnvFiles();

const config = parseBehaviorProfileRunnerConfig();

function logEvent(payload: Record<string, unknown>): void {
  console.log(JSON.stringify(payload));
}

function sanitizeError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  return raw
    .replace(/postgres(?:ql)?:\/\/[^\s]+/gi, "[redacted-db-url]")
    .replace(/Bearer\s+\S+/gi, "[redacted-bearer]");
}

interface RunnerDeps {
  transport: HistoricalPersistenceTransport;
  profiles: BehaviorProfileRepository;
  source: BehaviorProfileSourceReader;
  close: () => Promise<void>;
  fetchInventory: () => Promise<Record<string, unknown> | null>;
  identityVerified: boolean;
  guardPayload: Record<string, unknown>;
}

async function openRunnerDeps(transport: HistoricalPersistenceTransport): Promise<RunnerDeps> {
  if (transport === "bridge") {
    const bridgeConfig = requireHistoricalBridgeConfig();
    const bridge = new HistoricalBridgeClient(bridgeConfig);
    const identity = await verifyBehaviorProfileBridgeConnection(bridge, bridgeConfig.bridgeUrl);
    if (!identity.verified) {
      throw new Error(
        "behavior-profile bridge identity check failed: production host or list_candidates probe",
      );
    }
    const profiles = new BridgeBehaviorProfileRepository(bridge);
    const intelligence = new BridgeSecurityIntelligenceRepository(bridge);
    return {
      transport,
      profiles,
      source: {
        listDailyHistory: (securityId: SecurityId) => intelligence.listDailyHistory(securityId),
        listEpisodes: (securityId: SecurityId) => intelligence.listEpisodes(securityId),
      },
      close: async () => {},
      fetchInventory: async () => ({ inventorySkipped: true, reason: "bridge_transport" }),
      identityVerified: identity.verified,
      guardPayload: {
        event: "project_guard",
        projectRef: PRODUCTION_PROJECT_REF,
        transport: "bridge",
        verified: identity.verified,
        bridgeHost: identity.hostname,
        bridgePath: identity.pathname,
        canListCandidates: identity.canListCandidates,
        pilotMode: config.pilotMode,
        maxSecurities: config.maxSecurities,
      },
    };
  }

  const configuredUrl = requireProductionDatabaseUrl();
  const sql = openProductionSql(configuredUrl);
  const identity = await verifyProductionDatabaseConnection(sql, configuredUrl);
  if (!identity.verified) {
    await sql.end({ timeout: 5 });
    throw new Error(
      "behavior-profile postgres identity check failed: RPC missing or EXECUTE denied for connected role",
    );
  }
  const profiles = new PostgresBehaviorProfileRepository(sql);
  const intelligence = new PostgresSecurityIntelligenceRepository(sql);
  return {
    transport,
    profiles,
    source: {
      listDailyHistory: (securityId: SecurityId) => intelligence.listDailyHistory(securityId),
      listEpisodes: (securityId: SecurityId) => intelligence.listEpisodes(securityId),
    },
    close: async () => {
      await sql.end({ timeout: 5 });
    },
    fetchInventory: async () => fetchPostgresInventory(sql),
    identityVerified: identity.verified,
    guardPayload: {
      event: "project_guard",
      projectRef: PRODUCTION_PROJECT_REF,
      transport: "postgres",
      verified: identity.verified,
      endpointMode: identity.endpoint.mode,
      endpointHost: identity.endpoint.hostname,
      endpointUser: identity.endpoint.username,
      currentDatabase: identity.currentDatabase,
      hasCandidatesRpc: identity.hasBehaviorProfileCandidatesRpc,
      hasUpsertRpc: identity.hasBehaviorProfileUpsertRpc,
      canExecuteCandidatesRpc: identity.canExecuteBehaviorProfileCandidatesRpc,
      canExecuteUpsertRpc: identity.canExecuteBehaviorProfileUpsertRpc,
      pilotMode: config.pilotMode,
      maxSecurities: config.maxSecurities,
    },
  };
}

async function fetchPostgresInventory(sql: Sql): Promise<Record<string, unknown> | null> {
  const rows = await sql.unsafe(`
    WITH daily AS (
      SELECT count(DISTINCT security_id)::int AS securities,
             count(*)::bigint AS daily_rows
      FROM public.security_daily_history
    ),
    episodes AS (SELECT count(*)::bigint AS episode_rows FROM public.market_behavior_episodes),
    profiles AS (SELECT count(*)::int AS profile_rows FROM public.security_behavior_profiles)
    SELECT daily.securities, daily.daily_rows, episodes.episode_rows, profiles.profile_rows
    FROM daily, episodes, profiles
  `) as Array<{
    securities: number;
    daily_rows: string;
    episode_rows: string;
    profile_rows: number;
  }>;
  return rows[0] ?? null;
}

async function main(): Promise<number> {
  let transport: HistoricalPersistenceTransport;
  try {
    transport = resolveHistoricalPersistenceTransport();
  } catch (error) {
    console.error(JSON.stringify({
      event: "fatal",
      error: sanitizeError(error),
    }));
    return 1;
  }

  let deps: RunnerDeps | null = null;
  const started = Date.now();
  let batchesCompleted = 0;
  let processed = 0;
  let recomputed = 0;
  let created = 0;
  let updated = 0;
  let skipped = 0;
  let failed = 0;
  let done = false;
  let stopReason: BehaviorProfileRunStopReason = "exhausted";
  let resumeCursor: SecurityId | null = config.afterSecurityId;
  const failedSecurityIds: SecurityId[] = [];
  const failureSamples: Array<{ securityId: SecurityId; error: string }> = [];
  let identityVerified = false;
  let inventory: Record<string, unknown> | null = null;

  try {
    deps = await openRunnerDeps(transport);
    identityVerified = deps.identityVerified;
    logEvent(deps.guardPayload);

    let cursor: SecurityId | null = config.afterSecurityId;
    while (batchesCompleted < config.maxBatches) {
      if (config.maxSecurities !== null && processed >= config.maxSecurities) {
        stopReason = "max_securities";
        break;
      }

      const remaining = config.maxSecurities === null
        ? config.batchSize
        : Math.min(config.batchSize, config.maxSecurities - processed);
      if (remaining < 1) {
        stopReason = "max_securities";
        break;
      }

      const result = await recomputeSecurityBehaviorProfiles({
        profiles: deps.profiles,
        source: deps.source,
        afterSecurityId: cursor,
        batchSize: remaining,
        force: config.force,
      });

      batchesCompleted += 1;
      processed += result.processed;
      recomputed += result.recomputed;
      created += result.created;
      updated += result.updated;
      skipped += result.skipped;
      failed += result.failed;

      for (const entry of result.failures) {
        if (!failedSecurityIds.includes(entry.securityId)) {
          failedSecurityIds.push(entry.securityId);
        }
        if (failureSamples.length < 25) {
          failureSamples.push(entry);
        }
      }

      logEvent({
        event: "batch",
        transport: deps.transport,
        batch: batchesCompleted,
        ...result,
        failures: result.failures.map((f) => ({
          securityId: f.securityId,
          error: sanitizeError(f.error),
        })),
      });

      if (result.stoppedOnFailure) {
        stopReason = "failed_security";
        resumeCursor = result.nextAfterSecurityId;
        done = false;
        break;
      }

      if (result.done) {
        done = true;
        stopReason = "exhausted";
        resumeCursor = null;
        break;
      }

      cursor = result.nextAfterSecurityId;
      resumeCursor = cursor;
      if (!cursor) {
        done = true;
        stopReason = "exhausted";
        resumeCursor = null;
        break;
      }

      if (config.maxSecurities !== null && processed >= config.maxSecurities) {
        stopReason = "max_securities";
        done = false;
        break;
      }
    }

    if (batchesCompleted >= config.maxBatches && !done && stopReason !== "failed_security" && stopReason !== "max_securities") {
      stopReason = "max_batches";
      done = false;
    }
  } catch (error) {
    stopReason = "fatal";
    done = false;
    throw error;
  } finally {
    if (deps) {
      try {
        inventory = await deps.fetchInventory();
      } catch (inventoryError) {
        inventory = { error: sanitizeError(inventoryError) };
      }

      logEvent({
        event: "summary",
        projectRef: PRODUCTION_PROJECT_REF,
        transport: deps.transport,
        identityVerified,
        done,
        stopReason,
        batchesCompleted,
        processed,
        recomputed,
        created,
        updated,
        skipped,
        failed,
        failedSecurityIds,
        resumeCursor: done ? null : resumeCursor,
        pilotMode: config.pilotMode,
        maxSecurities: config.maxSecurities,
        failureSamples: failureSamples.map((f) => ({
          securityId: f.securityId,
          error: sanitizeError(f.error),
        })),
        inventory,
        runtimeSeconds: Math.round((Date.now() - started) / 1000),
      });

      await deps.close();
    }
  }

  return failed > 0 ? 2 : 0;
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    console.error(JSON.stringify({ event: "fatal", error: sanitizeError(error) }));
    process.exit(1);
  });