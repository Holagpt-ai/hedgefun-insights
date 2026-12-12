#!/usr/bin/env node
/**
 * R08 payment RPC tests on embedded PostgreSQL (default) or PAYMENT_R08_PG_TEST_URL.
 */

import { readFileSync, existsSync } from "node:fs";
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

const bootstrapDir = join(cwd, "supabase", "tests", "payment-r08-pg");
const migrationsDir = join(cwd, "supabase", "migrations");

async function runSqlFile(client, label, filePath) {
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
  const dataDir = join(cwd, ".tmp", "payment-r08-pg-data");
  const ep = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: "postgres",
    password: "postgres",
    port: 55432,
    persistent: false,
  });
  await ep.initialise();
  await ep.start();
  const url = "postgresql://postgres:postgres@127.0.0.1:55432/postgres";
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
  await runSqlFile(client, "00-bootstrap", join(bootstrapDir, "00-bootstrap.sql"));
  await runSqlFile(
    client,
    "migration",
    join(migrationsDir, "20261211210000_payment_provider_events_r08.sql"),
  );
  await runSqlFile(client, "hooks", join(bootstrapDir, "02-test-hooks.sql"));
  console.log("\nIntegration assertions");
  await runSqlFile(
    client,
    "integration",
    join(bootstrapDir, "payment_r08_integration.test.sql"),
  );
  await client.end();

  process.env.PAYMENT_R08_PG_TEST_URL = url;
  const { spawn } = await import("node:child_process");
  await new Promise((resolve, reject) => {
    spawn("node", [join(cwd, "scripts", "supabase", "payment-r08-pg-concurrent.mjs")], {
      stdio: "inherit",
      env: process.env,
    }).on("close", (code) =>
      code === 0 ? resolve() : reject(new Error(`concurrent exit ${code}`))
    );
  });
}

async function main() {
  ensureEmbeddedPostgresHydrated();
  const external = process.env.PAYMENT_R08_PG_TEST_URL;
  if (external) {
    await runSuite(external);
  } else {
    console.log("Starting embedded PostgreSQL…");
    await withEmbedded(runSuite);
  }
  console.log("\nPayment R08 PG tests passed.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});