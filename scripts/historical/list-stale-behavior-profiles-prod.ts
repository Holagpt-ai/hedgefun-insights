/**
 * Read-only: stale / missing behavior-profile inventory.
 * Bridge or Postgres transport. Does not mutate data.
 */

import {
  listStaleBehaviorProfilesViaBridge,
  listStaleBehaviorProfilesViaPostgres,
  parseStaleBehaviorProfileInventoryConfig,
} from "@/lib/historical-derived/stale-behavior-profile-inventory";
import {
  HistoricalBridgeClient,
  requireHistoricalBridgeConfig,
} from "@/lib/persistence/historical-bridge-client";
import {
  loadDotEnvFiles,
  openProductionSql,
  requireProductionDatabaseUrl,
  verifyProductionDatabaseConnection,
} from "@/lib/persistence/production-database";
import { resolveHistoricalPersistenceTransport } from "@/lib/persistence/historical-persistence";

loadDotEnvFiles();

const config = parseStaleBehaviorProfileInventoryConfig();

async function main(): Promise<void> {
  const transport = resolveHistoricalPersistenceTransport();
  if (transport === "bridge") {
    const bridge = new HistoricalBridgeClient(requireHistoricalBridgeConfig());
    const result = await listStaleBehaviorProfilesViaBridge({ bridge, config });
    console.log(JSON.stringify({
      event: "stale_profile_inventory",
      ...result,
      resume_env: result.resumeAfterSecurityId
        ? { STALE_PROFILE_AFTER_SECURITY_ID: result.resumeAfterSecurityId }
        : null,
    }));
    return;
  }

  const sql = openProductionSql(requireProductionDatabaseUrl());
  await verifyProductionDatabaseConnection(sql);
  const result = await listStaleBehaviorProfilesViaPostgres({ sql, config });
  console.log(JSON.stringify({
    event: "stale_profile_inventory",
    ...result,
    resume_env: result.resumeAfterSecurityId
      ? { STALE_PROFILE_AFTER_SECURITY_ID: result.resumeAfterSecurityId }
      : null,
  }));
  await sql.end({ timeout: 5 });
}

main().catch((error) => {
  console.error(JSON.stringify({ fatal: true, message: String(error) }));
  process.exit(1);
});