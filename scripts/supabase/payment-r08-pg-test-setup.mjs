#!/usr/bin/env node
/**
 * Bootstrap disposable Postgres for R08 payment RPC integration tests.
 *
 *   PAYMENT_R08_PG_TEST_URL=postgresql://postgres:pass@127.0.0.1:5432/postgres \
 *     node scripts/supabase/payment-r08-pg-test-setup.mjs
 *
 * Never point at Lovable production.
 */

import { join } from "node:path";
import { spawnSync } from "node:child_process";

const url = process.env.PAYMENT_R08_PG_TEST_URL;
if (!url) {
  console.error("Set PAYMENT_R08_PG_TEST_URL to a disposable database.");
  process.exit(1);
}
if (/lovable|supabase\.co|zcjptaolpumhtlwhlemq/i.test(url)) {
  console.error("Refusing to run against production-like host.");
  process.exit(1);
}

const cwd = process.cwd();
const bootstrapDir = join(cwd, "supabase", "tests", "payment-r08-pg");
const migrationsDir = join(cwd, "supabase", "migrations");

function runSql(label, filePath) {
  const psql = spawnSync(
    "psql",
    [url, "-v", "ON_ERROR_STOP=1", "-f", filePath],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  );
  if (psql.status !== 0) {
    console.error(`Failed on ${label}:\n${psql.stderr || psql.stdout}`);
    process.exit(psql.status ?? 1);
  }
  process.stdout.write(".");
}

function runSqlText(label, sql) {
  const psql = spawnSync("psql", [url, "-v", "ON_ERROR_STOP=1", "-c", sql], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (psql.status !== 0) {
    console.error(`Failed on ${label}:\n${psql.stderr || psql.stdout}`);
    process.exit(psql.status ?? 1);
  }
  process.stdout.write(".");
}

if (!spawnSync("psql", ["--version"], { encoding: "utf8" }).stdout) {
  console.error("psql not found — use: node scripts/supabase/payment-r08-pg-embedded-runner.mjs");
  process.exit(1);
}

console.log("Payment R08 PG bootstrap…");
runSql("00-bootstrap", join(bootstrapDir, "00-bootstrap.sql"));
runSql(
  "20261211210000_payment_provider_events_r08.sql",
  join(migrationsDir, "20261211210000_payment_provider_events_r08.sql"),
);
runSql("02-test-hooks", join(bootstrapDir, "02-test-hooks.sql"));
runSqlText("grant service execute", "GRANT EXECUTE ON FUNCTION public.apply_payment_provider_event_v1(jsonb) TO service_role;");

console.log("\nRunning payment_r08_integration.test.sql …");
const test = spawnSync(
  "psql",
  [url, "-v", "ON_ERROR_STOP=1", "-f", join(bootstrapDir, "payment_r08_integration.test.sql")],
  { encoding: "utf8" },
);
process.stdout.write(test.stdout ?? "");
if (test.status !== 0) {
  console.error(test.stderr ?? "payment R08 integration tests failed");
  process.exit(test.status ?? 1);
}

const concurrent = spawnSync(
  "node",
  [join(cwd, "scripts", "supabase", "payment-r08-pg-concurrent.mjs")],
  { encoding: "utf8", env: { ...process.env, PAYMENT_R08_PG_TEST_URL: url } },
);
process.stdout.write(concurrent.stdout ?? "");
if (concurrent.status !== 0) {
  console.error(concurrent.stderr ?? "concurrent payment test failed");
  process.exit(concurrent.status ?? 1);
}

console.log("Payment R08 PG tests passed.");