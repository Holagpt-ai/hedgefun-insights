import { readFileSync } from "node:fs";
import postgres, { type Sql } from "postgres";

export const PRODUCTION_PROJECT_REF = "zcjptaolpumhtlwhlemq";

const PRODUCTION_DIRECT_DB_HOST = `db.${PRODUCTION_PROJECT_REF}.supabase.co`;
const PRODUCTION_POOLER_USER = `postgres.${PRODUCTION_PROJECT_REF}`;

export interface ProductionDatabaseEndpoint {
  hostname: string;
  username: string;
  database: string;
  mode: "direct" | "pooler";
}

export function parseProductionDatabaseEndpoint(url: string): ProductionDatabaseEndpoint {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("production database url is invalid");
  }
  if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") {
    throw new Error("production database url must use postgres");
  }
  if (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost") {
    throw new Error("production database url must not be localhost");
  }
  const hostname = parsed.hostname.toLowerCase();
  const username = decodeURIComponent(parsed.username || "");
  const database = (parsed.pathname || "/postgres").replace(/^\//, "") || "postgres";

  const isDirect = hostname === PRODUCTION_DIRECT_DB_HOST;
  const isPooler = hostname.endsWith(".pooler.supabase.com");

  if (isDirect) {
    return { hostname, username, database, mode: "direct" };
  }
  if (isPooler) {
    if (username !== PRODUCTION_POOLER_USER) {
      throw new Error(
        `Supavisor pooler username must be exactly ${PRODUCTION_POOLER_USER}`,
      );
    }
    return { hostname, username, database, mode: "pooler" };
  }

  throw new Error(
    `production database host must be ${PRODUCTION_DIRECT_DB_HOST} or *.pooler.supabase.com with user ${PRODUCTION_POOLER_USER}`,
  );
}

export function loadDotEnvFiles(): void {
  for (const file of [".env", ".env.local"]) {
    try {
      const text = readFileSync(file, "utf8");
      for (const line of text.split(/\r?\n/)) {
        if (!line || line.startsWith("#")) continue;
        const index = line.indexOf("=");
        if (index <= 0) continue;
        const key = line.slice(0, index);
        let value = line.slice(index + 1).trim();
        if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
        if (process.env[key] === undefined) process.env[key] = value;
      }
    } catch {
      // optional files
    }
  }
}

/** Requires a direct Postgres URL for the Stocksist production project. */
export function requireProductionDatabaseUrl(env: NodeJS.Dict<string> = process.env): string {
  const url = (
    env.HISTORICAL_PRODUCTION_DATABASE_URL
    ?? env.LOVABLE_DB_MIGRATION_URL
    ?? env.SUPABASE_DB_URL
    ?? env.DATABASE_URL
    ?? ""
  ).trim();
  if (!url) {
    throw new Error("HISTORICAL_PRODUCTION_DATABASE_URL is required");
  }
  parseProductionDatabaseEndpoint(url);
  return url;
}

export interface ProductionDatabaseIdentity {
  endpoint: ProductionDatabaseEndpoint;
  currentDatabase: string;
  hasBehaviorProfileCandidatesRpc: boolean;
  hasBehaviorProfileUpsertRpc: boolean;
  canExecuteBehaviorProfileCandidatesRpc: boolean;
  canExecuteBehaviorProfileUpsertRpc: boolean;
  connectedRole: string;
  verified: boolean;
}

/** Live connection must expose canonical behavior-profile RPCs for this project. */
export async function verifyProductionDatabaseConnection(
  sql: Sql,
  configuredUrl: string,
): Promise<ProductionDatabaseIdentity> {
  const endpoint = parseProductionDatabaseEndpoint(configuredUrl);

  const rows = await sql.unsafe(`
    SELECT
      current_database()::text AS current_database,
      current_user::text AS connected_role,
      to_regprocedure('public.behavior_profile_list_candidates_v1(uuid, integer)') IS NOT NULL AS has_candidates_rpc,
      to_regprocedure('public.behavior_profile_upsert_v1(jsonb)') IS NOT NULL AS has_upsert_rpc,
      has_function_privilege(
        current_user,
        'public.behavior_profile_list_candidates_v1(uuid, integer)',
        'EXECUTE'
      ) AS can_exec_candidates_rpc,
      has_function_privilege(
        current_user,
        'public.behavior_profile_upsert_v1(jsonb)',
        'EXECUTE'
      ) AS can_exec_upsert_rpc
  `) as Array<{
    current_database: string;
    connected_role: string;
    has_candidates_rpc: boolean;
    has_upsert_rpc: boolean;
    can_exec_candidates_rpc: boolean;
    can_exec_upsert_rpc: boolean;
  }>;
  const row = rows[0];
  if (!row?.has_candidates_rpc || !row.has_upsert_rpc) {
    throw new Error(
      "connected database is missing canonical behavior_profile_list_candidates_v1 or behavior_profile_upsert_v1",
    );
  }
  if (!row.can_exec_candidates_rpc || !row.can_exec_upsert_rpc) {
    throw new Error(
      `connected role ${row.connected_role ?? "unknown"} lacks EXECUTE on canonical behavior_profile_list_candidates_v1 or behavior_profile_upsert_v1`,
    );
  }

  return {
    endpoint,
    currentDatabase: row.current_database,
    hasBehaviorProfileCandidatesRpc: row.has_candidates_rpc,
    hasBehaviorProfileUpsertRpc: row.has_upsert_rpc,
    canExecuteBehaviorProfileCandidatesRpc: row.can_exec_candidates_rpc,
    canExecuteBehaviorProfileUpsertRpc: row.can_exec_upsert_rpc,
    connectedRole: row.connected_role,
    verified: true,
  };
}

export function openProductionSql(url: string): Sql {
  return postgres(url, { max: 4, prepare: false, connect_timeout: 30, idle_timeout: 20 });
}
