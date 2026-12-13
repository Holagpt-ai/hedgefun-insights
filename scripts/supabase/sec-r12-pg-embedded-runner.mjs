#!/usr/bin/env node
import { readFileSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import pg from "pg";
import EmbeddedPostgres from "embedded-postgres";

const cwd = process.cwd();
const hydrate = join(cwd, "node_modules", "@embedded-postgres", "windows-x64", "scripts", "hydrate-symlinks.js");
if (process.platform === "win32" && existsSync(hydrate)) spawnSync("node", [hydrate], { stdio: "ignore" });

const dataDir = join(cwd, ".tmp", "sec-r12-pg-v6");
rmSync(dataDir, { recursive: true, force: true });
const ep = new EmbeddedPostgres({ databaseDir: dataDir, user: "postgres", password: "postgres", port: 55438, persistent: false });
await ep.initialise();
await ep.start();
const client = new pg.Client({ connectionString: "postgresql://postgres:postgres@127.0.0.1:55438/postgres" });
try {
  await client.connect();
  await client.query(`
    CREATE ROLE anon NOLOGIN;
    CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE service_role NOLOGIN;
    GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated;
    CREATE TABLE public.sec_edgar_sync_state (
      stream_key text PRIMARY KEY,
      anchor_accessions jsonb NOT NULL DEFAULT '[]'::jsonb,
      revision bigint NOT NULL,
      anchor_observed_at timestamptz,
      head_updated_at timestamptz,
      observed_at timestamptz,
      updated_at timestamptz NOT NULL DEFAULT now(),
      last_success_at timestamptz,
      ingestion_paused boolean NOT NULL DEFAULT false,
      ingestion_pause_reason text,
      consecutive_failures integer NOT NULL DEFAULT 0
    );
    INSERT INTO public.sec_edgar_sync_state (stream_key, revision, ingestion_paused) VALUES ('issuer_direct_latest_filings', 15, false);
    CREATE TABLE public.sec_edgar_gap_recovery_state (
      recovery_id text PRIMARY KEY,
      stream_key text NOT NULL,
      coverage_start date NOT NULL,
      coverage_end date NOT NULL,
      next_partition_date date NOT NULL,
      status text NOT NULL,
      canonical_checkpoint_revision bigint,
      required_anchor_accessions jsonb NOT NULL DEFAULT '[]',
      anchors_recovered jsonb NOT NULL DEFAULT '[]',
      anchors_missing jsonb NOT NULL DEFAULT '[]',
      partitions_completed jsonb NOT NULL DEFAULT '[]',
      rows_inserted integer NOT NULL DEFAULT 0,
      last_error text,
      lease_holder text,
      lease_expires_at timestamptz,
      updated_at timestamptz NOT NULL DEFAULT now(),
      historical_anchor_accessions jsonb NOT NULL DEFAULT '["0000320193-24-000123"]',
      reconciliation_status text NOT NULL DEFAULT 'unreconciled',
      fresh_anchor_accessions jsonb NOT NULL DEFAULT '[]',
      reconciled_at timestamptz,
      partition_outcomes jsonb NOT NULL DEFAULT '{}'
    );
    INSERT INTO public.sec_edgar_gap_recovery_state (
      recovery_id, stream_key, coverage_start, coverage_end, next_partition_date, status,
      canonical_checkpoint_revision, rows_inserted, partitions_completed, lease_holder, lease_expires_at
    ) VALUES (
      'issuer_direct_oct26_dec03_v1', 'issuer_direct_latest_filings', '2026-10-26', '2026-12-03', '2026-10-27', 'running',
      15, 224, '["2026-10-26"]'::jsonb, 'worker-a', now() + interval '2 minutes'
    );
  `);
  await client.query(readFileSync(join(cwd, "supabase/migrations/20261212220000_r12_sec_gap_recovery_integrity_v1.sql"), "utf8"));
  const fns = [
    "apply_sec_edgar_gap_recovery_state_v1(text, text, jsonb)",
    "extend_sec_edgar_gap_recovery_coverage_v1(text, text, date, bigint, date)",
    "commit_sec_edgar_gap_partition_outcome_v1(text, text, date, integer, jsonb)",
    "record_sec_edgar_gap_bridge_v1(text, text, jsonb)",
    "record_sec_edgar_gap_independent_validation_v1(text, bigint, boolean)",
    "reconcile_sec_edgar_gap_checkpoint_v1(text, text, bigint, jsonb, timestamptz, timestamptz, boolean)",
    "resume_sec_edgar_ingestion_v1(text)",
  ];
  for (const fn of fns) {
    const acl = await client.query(
      `SELECT has_function_privilege('anon', $1, 'EXECUTE') AS anon,
              has_function_privilege('authenticated', $1, 'EXECUTE') AS auth,
              has_function_privilege('service_role', $1, 'EXECUTE') AS svc,
              pg_get_functiondef(p.oid) IS NOT NULL AS present,
              p.proacl::text AS acl
       FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'public' AND p.oid = $1::regprocedure`,
      [`public.${fn}`],
    );
    const row = acl.rows[0];
    if (!row?.svc) throw new Error(`service_role must EXECUTE ${fn}`);
    if (row.anon || row.auth) throw new Error(`anon/authenticated must not EXECUTE ${fn}`);
    if (/(?:^\{|,)=X\//.test(row.acl ?? "")) throw new Error(`PUBLIC must not EXECUTE ${fn}: ${row.acl}`);
  }

  const call = async (sql) => {
    await client.query("SET ROLE service_role");
    const result = await client.query(sql);
    await client.query("RESET ROLE");
    return result;
  };

  const stale = await call(`SELECT public.apply_sec_edgar_gap_recovery_state_v1('issuer_direct_oct26_dec03_v1', 'worker-b', '{"status":"failed"}'::jsonb) AS ok`);
  if (stale.rows[0].ok) throw new Error("stale lease holder must be rejected");

  const unpaused = await call(`SELECT public.extend_sec_edgar_gap_recovery_coverage_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '2026-12-04', 15, '2026-12-04') AS ok`);
  if (unpaused.rows[0].ok) throw new Error("unpaused ingestion must block coverage extension");
  await client.query(`UPDATE public.sec_edgar_sync_state SET ingestion_paused = true`);

  const future = await call(`SELECT public.extend_sec_edgar_gap_recovery_coverage_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '2026-12-12', 15, '2026-12-11') AS ok`);
  if (future.rows[0].ok) throw new Error("future coverage must be rejected");
  const shrink = await call(`SELECT public.extend_sec_edgar_gap_recovery_coverage_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '2026-12-03', 15, '2026-12-11') AS ok`);
  if (shrink.rows[0].ok) throw new Error("coverage shrink must be rejected");

  await client.query(`UPDATE public.sec_edgar_gap_recovery_state SET status = 'completed'`);
  const extended = await call(`SELECT public.extend_sec_edgar_gap_recovery_coverage_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '2026-12-04', 15, '2026-12-04') AS ok`);
  if (!extended.rows[0].ok) throw new Error("authorized coverage extension should succeed");
  const afterExtend = await client.query(`SELECT coverage_end::text, status, rows_inserted, partitions_completed FROM public.sec_edgar_gap_recovery_state`);
  if (afterExtend.rows[0].coverage_end !== "2026-12-04") throw new Error("coverage end should extend");
  if (afterExtend.rows[0].status !== "running") throw new Error("extension with missing dates must reopen running status");
  if (Number(afterExtend.rows[0].rows_inserted) !== 224) throw new Error("extension must preserve 224 insertions");

  const generic = await call(`SELECT public.apply_sec_edgar_gap_recovery_state_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '{"status":"failed","coverage_end":"2026-10-01","historical_anchor_accessions":["tampered"],"canonical_checkpoint_revision":1}'::jsonb) AS ok`);
  if (!generic.rows[0].ok) throw new Error("lease holder may record a failure status");
  const protectedRow = await client.query(`SELECT coverage_end::text, historical_anchor_accessions, canonical_checkpoint_revision, rows_inserted FROM public.sec_edgar_gap_recovery_state`);
  if (protectedRow.rows[0].coverage_end !== "2026-12-04") throw new Error("generic persistence changed coverage");
  if (JSON.stringify(protectedRow.rows[0].historical_anchor_accessions) !== '["0000320193-24-000123"]') throw new Error("generic persistence changed historical anchors");
  if (Number(protectedRow.rows[0].canonical_checkpoint_revision) !== 15) throw new Error("generic persistence changed revision");

  const terminal = await call(`SELECT public.apply_sec_edgar_gap_recovery_state_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '{"status":"completed"}'::jsonb) AS ok`);
  if (terminal.rows[0].ok) throw new Error("generic persistence must not mark a terminal completed outcome");

  await client.query(`UPDATE public.sec_edgar_gap_recovery_state SET lease_expires_at = now() - interval '1 minute'`);
  const expired = await call(`SELECT public.commit_sec_edgar_gap_partition_outcome_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '2026-10-27', 5, '{"status":"completed"}'::jsonb) AS ok`);
  if (expired.rows[0].ok) throw new Error("expired lease must be rejected at the write boundary");
  await client.query(`UPDATE public.sec_edgar_gap_recovery_state SET lease_expires_at = now() + interval '2 minutes', status = 'running'`);

  const skip = await call(`SELECT public.commit_sec_edgar_gap_partition_outcome_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '2026-10-28', 1, '{"status":"completed"}'::jsonb) AS ok`);
  if (skip.rows[0].ok) throw new Error("commit must not skip an earlier missing date");
  const first = await call(`SELECT public.commit_sec_edgar_gap_partition_outcome_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '2026-10-27', 5, '{"status":"completed"}'::jsonb) AS ok`);
  if (!first.rows[0].ok) throw new Error("next missing partition commit should succeed");
  const replayLow = await call(`SELECT public.commit_sec_edgar_gap_partition_outcome_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '2026-10-27', 4, '{"status":"completed"}'::jsonb) AS ok`);
  if (replayLow.rows[0].ok) throw new Error("retry must not reduce a completed partition count");
  const replaySame = await call(`SELECT public.commit_sec_edgar_gap_partition_outcome_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '2026-10-27', 5, '{"status":"completed"}'::jsonb) AS ok`);
  if (!replaySame.rows[0].ok) throw new Error("idempotent partition retry should succeed");
  const counted = await client.query(`SELECT rows_inserted FROM public.sec_edgar_gap_recovery_state`);
  if (Number(counted.rows[0].rows_inserted) !== 229) throw new Error(`partition accounting expected 229, got ${counted.rows[0].rows_inserted}`);

  const missingCoverage = await call(`SELECT public.reconcile_sec_edgar_gap_checkpoint_v1('issuer_direct_oct26_dec03_v1','worker-a',15,'["0000320193-26-000001"]'::jsonb, now(), now(), true) AS result`);
  if (missingCoverage.rows[0].result === "ok") throw new Error("missing coverage must block reconciliation");
  const revAfterReject = await client.query(`SELECT revision FROM public.sec_edgar_sync_state`);
  if (Number(revAfterReject.rows[0].revision) !== 15) throw new Error("rejected reconciliation must not advance revision");

  await client.query(`
    UPDATE public.sec_edgar_gap_recovery_state
    SET coverage_start = '2026-10-26', coverage_end = '2026-10-26', next_partition_date = '2026-10-26',
        status = 'completed', partitions_completed = '["2026-10-26"]'::jsonb, rows_inserted = 224,
        anchors_missing = '[]'::jsonb, partition_outcomes = '{"2026-10-26":{"status":"completed","rows_inserted":224}}'::jsonb
  `);
  const noBridge = await call(`SELECT public.reconcile_sec_edgar_gap_checkpoint_v1('issuer_direct_oct26_dec03_v1','worker-a',15,'["0000320193-26-000001"]'::jsonb, now(), now(), true) AS result`);
  if (noBridge.rows[0].result === "ok") throw new Error("missing bridge evidence must block reconciliation");

  const bridged = await call(`SELECT public.record_sec_edgar_gap_bridge_v1('issuer_direct_oct26_dec03_v1','worker-a','{"status":"complete","expected_revision":15,"coverage_end":"2026-10-26","boundary_accession":"0000320193-24-000123","eligible_required":0,"eligible_persisted":0,"pages_fetched":1}'::jsonb) AS ok`);
  if (!bridged.rows[0].ok) throw new Error("bridge evidence should record for the current revision");

  await client.query(`UPDATE public.sec_edgar_sync_state SET ingestion_paused = false`);
  const pausedGate = await call(`SELECT public.reconcile_sec_edgar_gap_checkpoint_v1('issuer_direct_oct26_dec03_v1','worker-a',15,'["0000320193-26-000001"]'::jsonb, now(), now(), true) AS result`);
  if (pausedGate.rows[0].result === "ok") throw new Error("unpaused ingestion must block reconciliation");
  await client.query(`UPDATE public.sec_edgar_sync_state SET ingestion_paused = true`);

  const emptyAnchors = await call(`SELECT public.reconcile_sec_edgar_gap_checkpoint_v1('issuer_direct_oct26_dec03_v1','worker-a',15,'[]'::jsonb, now(), now(), true) AS result`);
  if (emptyAnchors.rows[0].result !== "denied") throw new Error("empty fresh anchors must be rejected");
  const unauthorized = await call(`SELECT public.reconcile_sec_edgar_gap_checkpoint_v1('issuer_direct_oct26_dec03_v1','worker-a',15,'["0000320193-26-000001"]'::jsonb, now(), now(), false) AS result`);
  if (unauthorized.rows[0].result !== "denied") throw new Error("disabled authorization must block reconciliation");

  await client.query(`ALTER TABLE public.sec_edgar_gap_recovery_state ADD CONSTRAINT r12_force_reconcile_rollback CHECK (reconciliation_status <> 'reconciled')`);
  const forced = await call(`SELECT public.reconcile_sec_edgar_gap_checkpoint_v1('issuer_direct_oct26_dec03_v1','worker-a',15,'["0000320193-26-000001"]'::jsonb, now(), now(), true) AS result`);
  await client.query(`ALTER TABLE public.sec_edgar_gap_recovery_state DROP CONSTRAINT r12_force_reconcile_rollback`);
  if (forced.rows[0].result !== "error") throw new Error(`forced reconcile failure should return error, got ${forced.rows[0].result}`);
  const rolled = await client.query(`SELECT s.revision, s.last_success_at, g.reconciliation_status FROM public.sec_edgar_sync_state s, public.sec_edgar_gap_recovery_state g`);
  if (Number(rolled.rows[0].revision) !== 15 || rolled.rows[0].reconciliation_status !== "unreconciled") {
    throw new Error("forced failure after checkpoint update must roll back both changes");
  }

  const success = await call(`SELECT public.reconcile_sec_edgar_gap_checkpoint_v1('issuer_direct_oct26_dec03_v1','worker-a',15,'["0000320193-26-000001"]'::jsonb, now(), now(), true) AS result`);
  if (success.rows[0].result !== "ok") throw new Error(`valid reconciliation should succeed, got ${success.rows[0].result}`);
  const advanced = await client.query(`SELECT s.revision, s.last_success_at, g.reconciliation_status, g.anchors_missing, g.canonical_checkpoint_revision FROM public.sec_edgar_sync_state s, public.sec_edgar_gap_recovery_state g`);
  if (Number(advanced.rows[0].revision) !== 16) throw new Error("successful reconciliation must advance revision once");
  if (advanced.rows[0].last_success_at !== null) throw new Error("reconciliation must not update last_success_at");
  if (advanced.rows[0].reconciliation_status !== "reconciled") throw new Error("recovery must record reconciled");
  if (JSON.stringify(advanced.rows[0].anchors_missing) !== "[]") throw new Error("reconciled state must not keep a missing-anchor list");

  const replay = await call(`SELECT public.reconcile_sec_edgar_gap_checkpoint_v1('issuer_direct_oct26_dec03_v1','worker-a',16,'["0000320193-26-000001"]'::jsonb, now(), now(), true) AS result`);
  const afterReplay = await client.query(`SELECT revision FROM public.sec_edgar_sync_state`);
  if (replay.rows[0].result === "ok" || Number(afterReplay.rows[0].revision) !== 16) throw new Error("reconciliation replay must not increment revision twice");

  const resumeBlocked = await call(`SELECT public.resume_sec_edgar_ingestion_v1('issuer_direct_latest_filings') AS ok`);
  if (resumeBlocked.rows[0].ok) throw new Error("resume must be denied without independent validation");
  const recorded = await call(`SELECT public.record_sec_edgar_gap_independent_validation_v1('issuer_direct_latest_filings', 16, true) AS ok`);
  if (!recorded.rows[0].ok) throw new Error("independent validation should record against the reconciled revision");
  const resumed = await call(`SELECT public.resume_sec_edgar_ingestion_v1('issuer_direct_latest_filings') AS ok`);
  if (!resumed.rows[0].ok) throw new Error("resume should succeed after independent validation");

  await client.query("BEGIN");
  await client.query(`DELETE FROM public.sec_edgar_gap_recovery_state`);
  const normal = await call(`SELECT public.resume_sec_edgar_ingestion_v1('issuer_direct_latest_filings') AS ok`);
  await client.query("ROLLBACK");
  if (!normal.rows[0].ok) throw new Error("resume without an active recovery row must remain available");

  console.log("SEC R12 PG integrity tests passed.");
} finally {
  await client.end().catch(() => {});
  await ep.stop().catch(() => {});
}
