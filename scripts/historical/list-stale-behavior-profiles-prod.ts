/**
 * Read-only: list behavior profiles whose derived_at is older than linked episode activity.
 * Bridge or Postgres transport. Does not mutate data.
 */

import {
  loadDotEnvFiles,
  openProductionSql,
  requireProductionDatabaseUrl,
  verifyProductionDatabaseConnection,
} from "@/lib/persistence/production-database";

loadDotEnvFiles();

const LIMIT = Number(process.env.STALE_PROFILE_LIST_LIMIT ?? 200);
const MAX_AGE_DAYS = Number(process.env.STALE_PROFILE_MAX_AGE_DAYS ?? 45);

async function main() {
  const cutoff = new Date(Date.now() - MAX_AGE_DAYS * 86_400_000).toISOString();

  const sql = openProductionSql(requireProductionDatabaseUrl());
  await verifyProductionDatabaseConnection(sql);
  const rows = await sql<Array<Record<string, unknown>>>`
    SELECT security_id, computed_at, profile_version
    FROM security_behavior_profiles
    WHERE computed_at < ${cutoff}::timestamptz
    ORDER BY computed_at ASC
    LIMIT ${LIMIT}
  `;
  console.log(JSON.stringify({
    transport: "postgres",
    cutoff,
    count: rows.length,
    candidates: rows,
  }));
  await sql.end();
}

main().catch((error) => {
  console.error(JSON.stringify({ fatal: true, message: String(error) }));
  process.exit(1);
});