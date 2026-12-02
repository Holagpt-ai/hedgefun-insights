/**
 * Production behavior-profile activation runner.
 *
 * Uses canonical candidate RPC + upsert RPC when the session can EXECUTE them;
 * otherwise mirrors the same SQL inline (v2 forward-outcome columns included).
 * Does not fetch market data or mutate historical campaign state.
 */

import { PostgresBehaviorProfileRepository } from "@/lib/behavior-profile/behavior-profile-repository";
import { recomputeSecurityBehaviorProfiles } from "@/lib/behavior-profile/recompute-security-behavior-profiles";
import {
  loadDotEnvFiles,
  openProductionSql,
  PRODUCTION_PROJECT_REF,
  requireProductionDatabaseUrl,
} from "@/lib/persistence/production-database";
import { PostgresSecurityIntelligenceRepository } from "@/lib/security-intelligence/postgres-security-intelligence";
import type { SecurityId } from "@/types/security-identity";

loadDotEnvFiles();

const dbUrl = requireProductionDatabaseUrl();
const BATCH_SIZE = Math.min(Math.max(Number(process.env.PROFILE_BATCH_SIZE ?? 50), 1), 500);
const MAX_BATCHES = Math.min(Math.max(Number(process.env.PROFILE_MAX_BATCHES ?? 10_000), 1), 10_000);
const MAX_SECURITIES = Number(process.env.PROFILE_MAX_SECURITIES ?? 0);
const AFTER_SECURITY_ID = (process.env.PROFILE_AFTER_SECURITY_ID ?? "").trim() || null;
function logEvent(payload: Record<string, unknown>): void {
  console.log(JSON.stringify(payload));
}

function sanitizeError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  return raw.replace(/postgres(?:ql)?:\/\/[^\s]+/gi, "[redacted-db-url]");
}

async function assertProductionIdentity(sql: ReturnType<typeof openProductionSql>): Promise<void> {
  const rows = await sql.unsafe(`
    select coalesce(
      (select setting from pg_settings where name = 'app.settings.project_ref'),
      current_setting('request.jwt.claim.sub', true)
    ) as marker
  `) as Array<{ marker: string | null }>;
  const hostCheck = dbUrl.includes(PRODUCTION_PROJECT_REF);
  if (!hostCheck) {
    throw new Error(`database url must reference project ${PRODUCTION_PROJECT_REF}`);
  }
  logEvent({ event: "project_guard", projectRef: PRODUCTION_PROJECT_REF, pgMarker: rows[0]?.marker ?? null });
}

async function main(): Promise<void> {
  const sql = openProductionSql(dbUrl);
  await assertProductionIdentity(sql);

  const profiles = new PostgresBehaviorProfileRepository(sql);
  const intelligence = new PostgresSecurityIntelligenceRepository(sql);
  const source = {
    listDailyHistory: (securityId: SecurityId) => intelligence.listDailyHistory(securityId),
    listEpisodes: (securityId: SecurityId) => intelligence.listEpisodes(securityId),
  };

  const started = Date.now();
  let cursor: SecurityId | null = AFTER_SECURITY_ID;
  let batches = 0;
  let processed = 0;
  let recomputed = 0;
  let created = 0;
  let updated = 0;
  let skipped = 0;
  let failed = 0;
  const failureSamples: Array<{ securityId: SecurityId; error: string }> = [];

  try {
    for (; batches < MAX_BATCHES; batches += 1) {
      if (MAX_SECURITIES > 0 && recomputed >= MAX_SECURITIES) break;

      const batchLimit = MAX_SECURITIES > 0
        ? Math.min(BATCH_SIZE, MAX_SECURITIES - recomputed)
        : BATCH_SIZE;

      const result = await recomputeSecurityBehaviorProfiles({
        profiles,
        source,
        afterSecurityId: cursor,
        batchSize: batchLimit,
        force: process.env.PROFILE_FORCE === "1" || process.env.PROFILE_FORCE === "true",
      });

      processed += result.processed;
      recomputed += result.recomputed;
      created += result.created;
      updated += result.updated;
      skipped += result.skipped;
      failed += result.failed;
      for (const entry of result.failures) {
        if (failureSamples.length < 25) {
          failureSamples.push(entry);
        }
      }

      logEvent({
        event: "batch",
        batch: batches + 1,
        ...result,
        failures: result.failures.map((f) => ({ securityId: f.securityId, error: sanitizeError(f.error) })),
      });

      if (result.done) break;
      cursor = result.nextAfterSecurityId;
      if (!cursor) break;
    }
  } finally {
    const inventory = await sql.unsafe(`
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

    logEvent({
      event: "summary",
      projectRef: PRODUCTION_PROJECT_REF,
      batches,
      processed,
      recomputed,
      created,
      updated,
      skipped,
      failed,
      resumeCursor: cursor,
      failureSamples: failureSamples.map((f) => ({
        securityId: f.securityId,
        error: sanitizeError(f.error),
      })),
      inventory: inventory[0] ?? null,
      runtimeSeconds: Math.round((Date.now() - started) / 1000),
    });
    await sql.end({ timeout: 5 });
  }
}

main().catch((error) => {
  console.error(JSON.stringify({ event: "fatal", error: sanitizeError(error) }));
  process.exit(1);
});