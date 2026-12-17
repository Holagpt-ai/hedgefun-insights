// Isolated PostgreSQL acceptance test. Never connects to a configured external database.
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";

const directory = await mkdtemp(join(tmpdir(), "stocksist-homepage-pg-"));
const port = await new Promise((resolve, reject) => {
  const server = createServer();
  server.on("error", reject);
  server.listen(0, "127.0.0.1", () => {
    const address = server.address();
    server.close(() => resolve(address.port));
  });
});
const postgres = new EmbeddedPostgres({
  databaseDir: join(directory, "data"), user: "postgres", password: "local-test-only",
  port, persistent: false, postgresFlags: ["-c", "unix_socket_directories="],
});
let started = false;
let pool;
let closing = false;
try {
  await postgres.initialise();
  await postgres.start();
  started = true;
  pool = new pg.Pool({ host: "127.0.0.1", port, user: "postgres", password: "local-test-only", database: "postgres", max: 24 });
  pool.on("error", (error) => { if (!closing) { console.error(error); process.exitCode = 1; } });
  await pool.query("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS");
  const migration = await readFile("supabase/migrations/20261216230000_homepage_ai_budget_v1.sql", "utf8");
  await pool.query(migration);
  const postflight = await readFile("docs/release/homepage-ai-budget-postflight-v1.sql", "utf8");
  const checks = (await pool.query(postflight)).rows;
  assert.equal(checks.length, 9);
  for (const check of checks) assert.equal(check.pass, true, check.check_name);
  const acl = (await pool.query(`SELECT
    has_function_privilege('anon', 'public.reserve_homepage_ai_budget_v1(uuid,integer,boolean,integer)', 'EXECUTE') AS anon_execute,
    has_function_privilege('authenticated', 'public.reserve_homepage_ai_budget_v1(uuid,integer,boolean,integer)', 'EXECUTE') AS auth_execute,
    has_function_privilege('service_role', 'public.reserve_homepage_ai_budget_v1(uuid,integer,boolean,integer)', 'EXECUTE') AS service_execute,
    has_table_privilege('anon', 'public.homepage_ai_budget_v1', 'SELECT') AS anon_read,
    has_table_privilege('authenticated', 'public.homepage_ai_budget_v1', 'INSERT') AS auth_insert`)).rows[0];
  assert.deepEqual(acl, { anon_execute: false, auth_execute: false, service_execute: true, anon_read: false, auth_insert: false });
  const reserve = async (id, limit = 5, deep = false, deepLimit = 0) =>
    (await pool.query("SELECT public.reserve_homepage_ai_budget_v1($1::uuid,$2::integer,$3::boolean,$4::integer) AS result", [id, limit, deep, deepLimit])).rows[0].result;
  const id = "00000000-0000-0000-0000-000000000001";
  assert.equal((await reserve(null)).reason, "invalid");
  for (let i = 0; i < 3; i++) assert.equal((await reserve(id, 5, true, 5)).deep_allowed, true);
  assert.equal((await reserve(id)).reason, "minute");
  await pool.query("UPDATE public.homepage_ai_budget_v1 SET minute_bucket=0 WHERE scope=$1", ["user:" + id]);
  for (let i = 0; i < 2; i++) assert.equal((await reserve(id, 5, true, 5)).allowed, true);
  assert.equal((await reserve(id)).reason, "daily");
  await pool.query("TRUNCATE public.homepage_ai_budget_v1");
  const sameUser = await Promise.all(Array.from({ length: 12 }, () => reserve(id, 5)));
  assert.equal(sameUser.filter(x => x.allowed).length, 3);
  await pool.query("TRUNCATE public.homepage_ai_budget_v1");
  const distinct = await Promise.all(Array.from({ length: 120 }, (_, i) =>
    reserve("00000000-0000-0000-0000-" + String(i + 1).padStart(12, "0"), 5, true, 5)));
  assert.equal(distinct.filter(x => x.allowed).length, 100);
  assert.equal(distinct.filter(x => x.deep_allowed).length, 10);
  assert.equal(distinct.filter(x => x.reason === "global").length, 20);
  console.log("Homepage budget PostgreSQL acceptance passed: ACL, invalid identity, minute/daily caps, 120 concurrent reservations, global and deep caps.");
} finally {
  closing = true;
  if (pool) await pool.end();
  await new Promise((resolve) => setTimeout(resolve, 100));
  if (started) await postgres.stop();
  await rm(directory, { recursive: true, force: true });
}
