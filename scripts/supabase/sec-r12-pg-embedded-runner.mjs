#!/usr/bin/env node
import { readFileSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import pg from "pg";
import EmbeddedPostgres from "embedded-postgres";

const cwd = process.cwd();
const hydrate = join(cwd, "node_modules", "@embedded-postgres", "windows-x64", "scripts", "hydrate-symlinks.js");
if (process.platform === "win32" && existsSync(hydrate)) spawnSync("node", [hydrate], { stdio: "ignore" });

const dataDir = join(cwd, ".tmp", "sec-r12-pg-v2");
rmSync(dataDir, { recursive: true, force: true });
const ep = new EmbeddedPostgres({ databaseDir: dataDir, user: "postgres", password: "postgres", port: 55436, persistent: false });
await ep.initialise();
await ep.start();
const client = new pg.Client({ connectionString: "postgresql://postgres:postgres@127.0.0.1:55436/postgres" });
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
      updated_at timestamptz NOT NULL DEFAULT now(),
      last_success_at timestamptz
    );
    INSERT INTO public.sec_edgar_sync_state (stream_key, revision) VALUES ('issuer_direct_latest_filings', 15);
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
      historical_anchor_accessions jsonb NOT NULL DEFAULT '[]',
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
  const anon = await client.query(`
    SELECT has_function_privilege('anon', 'public.apply_sec_edgar_gap_recovery_state_v1(text, text, jsonb)', 'EXECUTE') AS anon_apply,
           has_function_privilege('service_role', 'public.reconcile_sec_edgar_gap_checkpoint_v1(text, text, bigint, jsonb, timestamptz, timestamptz, boolean)', 'EXECUTE') AS svc
  `);
  if (anon.rows[0].anon_apply) throw new Error("anon must not EXECUTE apply RPC");
  if (!anon.rows[0].svc) throw new Error("service_role must EXECUTE reconcile RPC");
  await client.query("SET ROLE service_role");
  const stale = await client.query(`
    SELECT public.apply_sec_edgar_gap_recovery_state_v1('issuer_direct_oct26_dec03_v1', 'worker-b', '{"status":"failed"}'::jsonb) AS ok
  `);
  if (stale.rows[0].ok) throw new Error("stale lease holder must be rejected");
  const ext = await client.query(`
    SELECT public.extend_sec_edgar_gap_recovery_coverage_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '2026-12-11') AS ok
  `);
  if (!ext.rows[0].ok) throw new Error("coverage extension should succeed for lease holder");
  await client.query("RESET ROLE");
  const rev = await client.query(`SELECT revision, last_success_at FROM public.sec_edgar_sync_state`);
  if (Number(rev.rows[0].revision) !== 15) throw new Error("checkpoint revision must stay 15");
  console.log("SEC R12 PG integrity tests passed.");
} finally {
  await client.end().catch(() => {});
  await ep.stop().catch(() => {});
}
