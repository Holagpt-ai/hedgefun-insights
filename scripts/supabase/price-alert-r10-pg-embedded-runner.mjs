#!/usr/bin/env node
/**
 * R10 price-alert RPC tests on embedded PostgreSQL or PRICE_ALERT_R10_PG_TEST_URL.
 */

import { readFileSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import pg from "pg";
import EmbeddedPostgres from "embedded-postgres";

const cwd = process.cwd();

function ensureEmbeddedPostgresHydrated() {
  const hydrate = join(
    cwd,
    "node_modules",
    "@embedded-postgres",
    "windows-x64",
    "scripts",
    "hydrate-symlinks.js",
  );
  if (process.platform === "win32" && existsSync(hydrate)) {
    spawnSync("node", [hydrate], { stdio: "ignore" });
  }
}

const bootstrapDir = join(cwd, "supabase", "tests", "price-alert-r10-pg");
const migrationsDir = join(cwd, "supabase", "migrations");

async function runSqlFile(client, filePath) {
  const sql = readFileSync(filePath, "utf8");
  await client.query(sql);
  process.stdout.write(".");
}

function attachPgErrorGuard(client) {
  client.on("error", () => {
    /* ignore shutdown races on Windows */
  });
}

async function withEmbedded(fn) {
  const dataDir = join(cwd, ".tmp", "price-alert-r10-pg-data-v2");
  try {
    rmSync(dataDir, { recursive: true, force: true });
  } catch {
    /* Windows may hold the data dir until postgres exits */
  }
  const ep = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: "postgres",
    password: "postgres",
    port: 55435,
    persistent: false,
  });
  await ep.initialise();
  await ep.start();
  const url = "postgresql://postgres:postgres@127.0.0.1:55435/postgres";
  try {
    await fn(url);
  } finally {
    try {
      await ep.stop();
    } catch {
      /* embedded stop may race on Windows */
    }
  }
}

async function runSuite(url) {
  const client = new pg.Client({ connectionString: url });
  attachPgErrorGuard(client);
  await client.connect();
  console.log("\nBootstrap");
  await runSqlFile(client, join(bootstrapDir, "00-bootstrap.sql"));
  await runSqlFile(client, join(bootstrapDir, "01-lovable-default-privileges.sql"));
  await runSqlFile(client, join(migrationsDir, "20260927200000_user_price_alerts_v1.sql"));
  await runSqlFile(client, join(migrationsDir, "20261212153000_r10_price_alert_atomic_evaluation_v1.sql"));
  await runSqlFile(client, join(bootstrapDir, "03-iss071-simulate-production-anon-grants.sql"));
  await runSqlFile(
    client,
    join(migrationsDir, "20261212210000_iss071_revoke_anon_user_price_alert_table_grants_v1.sql"),
  );
  await runSqlFile(client, join(bootstrapDir, "02-test-hooks.sql"));
  console.log("\nACL production-default regression");
  await runSqlFile(client, join(bootstrapDir, "price_alert_r10_acl_production_defaults.test.sql"));
  await runSqlFile(client, join(bootstrapDir, "r10_privileged_rpc_execute_remediation.sql"));
  await runSqlFile(client, join(bootstrapDir, "price_alert_r10_acl_after_remediation.test.sql"));
  console.log("\nISS-071 anon table grant remediation");
  await runSqlFile(client, join(bootstrapDir, "price_alert_iss071_anon_table_grants.test.sql"));
  console.log("\nIntegration assertions");
  await runSqlFile(client, join(bootstrapDir, "price_alert_r10_integration.test.sql"));
  await client.end();

  process.env.PRICE_ALERT_R10_PG_TEST_URL = url;
  const { spawn } = await import("node:child_process");
  await new Promise((resolve, reject) => {
    spawn("node", [join(cwd, "scripts", "supabase", "price-alert-r10-pg-concurrent.mjs")], {
      stdio: "inherit",
      env: process.env,
    }).on("close", (code) =>
      code === 0 ? resolve() : reject(new Error(`concurrent exit ${code}`)),
    );
  });
}

async function main() {
  ensureEmbeddedPostgresHydrated();
  const external = process.env.PRICE_ALERT_R10_PG_TEST_URL;
  if (external) {
    await runSuite(external);
  } else {
    console.log("Starting embedded PostgreSQL…");
    await withEmbedded(runSuite);
  }
  console.log("\nPrice alert R10 PG tests passed.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});