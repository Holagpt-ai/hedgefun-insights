import {
  parseOptionalUuidCursor,
  parseStrictPositiveInt,
} from "@/lib/historical-derived/historical-derived-execution-contract";
import type { HistoricalBridgeClient } from "@/lib/persistence/historical-bridge-client";
import type { Sql } from "postgres";

export type StaleProfileFreshnessClass = "stale" | "current" | "missing" | "unavailable";

export interface StaleBehaviorProfileRow {
  securityId: string;
  computedAt: string | null;
  profileVersion: string | null;
  maxEpisodeDate: string | null;
  maxHistoryDate: string | null;
  freshnessClass: StaleProfileFreshnessClass;
}

export interface StaleBehaviorProfileInventoryConfig {
  limit: number;
  maxAgeDays: number;
  afterSecurityId: string | null;
  includeMissing: boolean;
}

export function parseStaleBehaviorProfileInventoryConfig(
  env: NodeJS.Dict<string> = process.env,
): StaleBehaviorProfileInventoryConfig {
  const limit = parseStrictPositiveInt(
    env.STALE_PROFILE_LIST_LIMIT,
    "STALE_PROFILE_LIST_LIMIT",
    1,
    500,
    200,
  );
  const maxAgeDays = parseStrictPositiveInt(
    env.STALE_PROFILE_MAX_AGE_DAYS,
    "STALE_PROFILE_MAX_AGE_DAYS",
    1,
    3650,
    45,
  );
  return {
    limit,
    maxAgeDays,
    afterSecurityId: parseOptionalUuidCursor(
      env.STALE_PROFILE_AFTER_SECURITY_ID,
      "STALE_PROFILE_AFTER_SECURITY_ID",
    ),
    includeMissing: env.STALE_PROFILE_INCLUDE_MISSING === "1"
      || env.STALE_PROFILE_INCLUDE_MISSING === "true",
  };
}

function cutoffIso(maxAgeDays: number, nowMs: number): string {
  return new Date(nowMs - maxAgeDays * 86_400_000).toISOString();
}

function mapBridgeRow(row: Record<string, unknown>): StaleBehaviorProfileRow {
  return {
    securityId: String(row.security_id),
    computedAt: typeof row.computed_at === "string" ? row.computed_at : null,
    profileVersion: typeof row.profile_version === "string" ? row.profile_version : null,
    maxEpisodeDate: row.max_episode_date == null ? null : String(row.max_episode_date).slice(0, 10),
    maxHistoryDate: row.max_history_date == null ? null : String(row.max_history_date).slice(0, 10),
    freshnessClass: (row.freshness_class === "stale"
      || row.freshness_class === "current"
      || row.freshness_class === "missing"
      || row.freshness_class === "unavailable")
      ? row.freshness_class
      : "stale",
  };
}

export async function listStaleBehaviorProfilesViaBridge(input: {
  bridge: HistoricalBridgeClient;
  config: StaleBehaviorProfileInventoryConfig;
  nowMs?: number;
}): Promise<{
  transport: "bridge";
  cutoff: string;
  count: number;
  candidates: StaleBehaviorProfileRow[];
  resumeAfterSecurityId: string | null;
}> {
  const cutoff = cutoffIso(input.config.maxAgeDays, input.nowMs ?? Date.now());
  const result = await input.bridge.call("behavior_profile_list_stale", {
    after_security_id: input.config.afterSecurityId,
    page_limit: input.config.limit,
    cutoff,
    include_missing: input.config.includeMissing,
  });
  const rows = Array.isArray(result.result) ? result.result as Record<string, unknown>[] : [];
  const candidates = rows.map(mapBridgeRow);
  const resumeAfterSecurityId = candidates.length === 0
    ? input.config.afterSecurityId
    : candidates[candidates.length - 1]!.securityId;
  return {
    transport: "bridge",
    cutoff,
    count: candidates.length,
    candidates,
    resumeAfterSecurityId: candidates.length < input.config.limit ? null : resumeAfterSecurityId,
  };
}

export async function listStaleBehaviorProfilesViaPostgres(input: {
  sql: Sql;
  config: StaleBehaviorProfileInventoryConfig;
  nowMs?: number;
}): Promise<{
  transport: "postgres";
  cutoff: string;
  count: number;
  candidates: StaleBehaviorProfileRow[];
  resumeAfterSecurityId: string | null;
}> {
  const cutoff = cutoffIso(input.config.maxAgeDays, input.nowMs ?? Date.now());
  const after = input.config.afterSecurityId;
  const rows = await input.sql<Array<Record<string, unknown>>>`
    SELECT
      p.security_id,
      p.computed_at,
      p.profile_version,
      ep.max_episode_date,
      daily.max_history_date,
      CASE
        WHEN p.computed_at < ${cutoff}::timestamptz THEN 'stale'
        ELSE 'current'
      END AS freshness_class
    FROM public.security_behavior_profiles p
    LEFT JOIN LATERAL (
      SELECT max(e.episode_start::date) AS max_episode_date
      FROM public.market_behavior_episodes e
      WHERE e.security_id = p.security_id
    ) ep ON true
    LEFT JOIN LATERAL (
      SELECT max(d.session_date) AS max_history_date
      FROM public.security_daily_history d
      WHERE d.security_id = p.security_id
    ) daily ON true
    WHERE p.computed_at < ${cutoff}::timestamptz
      AND (${after}::uuid IS NULL OR p.security_id > ${after}::uuid)
    ORDER BY p.security_id
    LIMIT ${input.config.limit}
  `;

  const candidates = rows.map((row) => mapBridgeRow({
    security_id: row.security_id,
    computed_at: row.computed_at,
    profile_version: row.profile_version,
    max_episode_date: row.max_episode_date,
    max_history_date: row.max_history_date,
    freshness_class: row.freshness_class,
  }));

  const resumeAfterSecurityId = candidates.length === 0
    ? input.config.afterSecurityId
    : candidates[candidates.length - 1]!.securityId;

  return {
    transport: "postgres",
    cutoff,
    count: candidates.length,
    candidates,
    resumeAfterSecurityId: candidates.length < input.config.limit ? null : resumeAfterSecurityId,
  };
}