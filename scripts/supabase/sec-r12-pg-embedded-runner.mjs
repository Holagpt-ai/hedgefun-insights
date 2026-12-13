#!/usr/bin/env node
import { readFileSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import pg from "pg";
import EmbeddedPostgres from "embedded-postgres";

const cwd = process.cwd();
const embeddedPlatform =
  process.platform === "win32" ? "windows-x64" : process.platform === "linux" ? "linux-x64" : "darwin-arm64";
const hydrate = join(cwd, "node_modules", "@embedded-postgres", embeddedPlatform, "scripts", "hydrate-symlinks.js");
if (existsSync(hydrate)) spawnSync("node", [hydrate], { stdio: "ignore" });

const dataDir = join(cwd, ".tmp", "sec-r12-pg-v13");
rmSync(dataDir, { recursive: true, force: true });
const ep = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: "postgres",
  password: "postgres",
  port: 55445,
  persistent: false,
  autoRehydrateSymlinks: true,
});
await ep.initialise();
await ep.start();
const client = new pg.Client({ connectionString: "postgresql://postgres:postgres@127.0.0.1:55445/postgres" });
try {
  await client.connect();
  await client.query(`
    CREATE ROLE anon NOLOGIN;
    CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE service_role NOLOGIN;
    GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated;
    CREATE SCHEMA IF NOT EXISTS auth;
    CREATE TABLE IF NOT EXISTS auth.users (id uuid PRIMARY KEY);
    CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $fn$ SELECT NULL::uuid $fn$;
  `);
  const migrations = [
    "supabase/migrations/20260725164408_3a3df029-eea9-4d35-aee0-922964b6dee0.sql",
    "supabase/migrations/20260907180000_sec_edgar_sync_state_v1.sql",
    "supabase/migrations/20261024103000_sec_edgar_recurring_ingestion_v1.sql",
    "supabase/migrations/20261024153000_sec_edgar_ingestion_circuit_breaker_v1.sql",
    "supabase/migrations/20261204180000_sec_edgar_gap_recovery_state_v1.sql",
    "supabase/migrations/20261204190000_sec_edgar_gap_recovery_partition_outcomes_v1.sql",
    "supabase/migrations/20261204200000_sec_edgar_gap_recovery_safety_v1.sql",
    "supabase/migrations/20261212220000_r12_sec_gap_recovery_integrity_v1.sql",
    "supabase/migrations/20261213140000_r12_recovery_accounting_and_resume_v1.sql",
    "supabase/migrations/20261213170000_r12_issuer_filing_evidence_v1.sql",
    "supabase/migrations/20261213180000_r12_issuer_security_attribution_conflict_v1.sql",
  ];
  const migrationIss076 = "supabase/migrations/20261213180000_r12_issuer_security_attribution_conflict_v1.sql";
  for (const file of migrations.filter((path) => path !== migrationIss076)) {
    await client.query(readFileSync(join(cwd, file), "utf8"));
  }

  const legacyProvenance = JSON.stringify({ source: "gap_recovery", recovery_id: "issuer_direct_oct26_dec03_v1" });
  await client.query(`
    INSERT INTO public.sec_edgar_issuer_filing_evidence (
      issuer_identity, recovery_id, partition_date, accession_number, cik, company_name,
      form_type, filing_date, attribution_reason, candidate_securities,
      publication_timestamp_status, provenance, created_at
    ) VALUES
    (
      'sec:0000070858-26-000001:issuer',
      'issuer_direct_oct26_dec03_v1',
      '2026-10-26'::date,
      '0000070858-26-000001',
      '0000070858',
      'Bank of America',
      '424B5',
      '2026-10-26'::date,
      'ISSUER_LEVEL_MULTI_TICKER',
      '[{"ticker":"BAC","exchange":"NYSE","verified_filing_target":false}]'::jsonb,
      'unavailable',
      $1::jsonb,
      '2026-11-01T12:00:00+00'::timestamptz
    ),
    (
      'sec:0001045810-26-000002:issuer',
      'issuer_direct_oct26_dec03_v1',
      '2026-11-02'::date,
      '0001045810-26-000002',
      '0001045810',
      'NVIDIA CORP',
      '424B5',
      '2026-11-02'::date,
      'ISSUER_LEVEL_MULTI_TICKER',
      '[{"ticker":"NVDA","exchange":"Nasdaq","verified_filing_target":false}]'::jsonb,
      'unavailable',
      $1::jsonb,
      '2026-11-01T12:00:00+00'::timestamptz
    )
  `, [legacyProvenance]);
  const beforeBackfill = await client.query(`
    SELECT count(*)::integer AS row_count,
           jsonb_agg(jsonb_build_object(
             'accession_number', accession_number,
             'cik', cik,
             'attribution_reason', attribution_reason,
             'provenance', provenance,
             'created_at', created_at
           ) ORDER BY accession_number) AS preserved
    FROM public.sec_edgar_issuer_filing_evidence
  `);
  if (beforeBackfill.rows[0].row_count !== 2) throw new Error("ledger-97 legacy issuer seed must insert two rows");

  await client.query(readFileSync(join(cwd, migrationIss076), "utf8"));

  const afterBackfill = await client.query(`
    SELECT count(*)::integer AS row_count,
           bool_and(issuer_identity = public.sec_edgar_issuer_identity_key(accession_number, cik)) AS identities_valid,
           jsonb_agg(jsonb_build_object(
             'accession_number', accession_number,
             'cik', cik,
             'attribution_reason', attribution_reason,
             'provenance', provenance,
             'created_at', created_at
           ) ORDER BY accession_number) AS preserved
    FROM public.sec_edgar_issuer_filing_evidence
  `);
  if (afterBackfill.rows[0].row_count !== 2) throw new Error("ISS-076 backfill must retain every issuer evidence row");
  if (!afterBackfill.rows[0].identities_valid) throw new Error("ISS-076 backfill must produce CIK-scoped issuer identities");
  if (JSON.stringify(afterBackfill.rows[0].preserved) !== JSON.stringify(beforeBackfill.rows[0].preserved)) {
    throw new Error("ISS-076 backfill must not mutate non-identity issuer evidence fields");
  }
  const coFilerOnlyB = await client.query(`
    SELECT public.sec_edgar_issuer_evidence_present_v1(
      ARRAY['sec:0000070858-26-000001:0001045810:issuer']
    ) AS ids
  `);
  if (JSON.stringify(coFilerOnlyB.rows[0].ids) !== "[]") {
    throw new Error("legacy backfill rows must not false-satisfy a different co-filer identity");
  }
  try {
    await client.query("SET ROLE anon");
    await client.query(`SELECT public.sec_edgar_issuer_identity_key('0000070858-26-000010', '70858')`);
    throw new Error("anon must not execute sec_edgar_issuer_identity_key");
  } catch (error) {
    if (!(error instanceof Error) || !/permission denied|must not execute/i.test(error.message)) throw error;
  } finally {
    await client.query("RESET ROLE");
  }
  console.log("ISS-076 populated-table migration backfill ok (2 legacy rows).");
  await client.query(`
    INSERT INTO public.sec_edgar_sync_state (
      stream_key, anchor_accessions, revision, anchor_observed_at, last_success_at, head_updated_at, pages_fetched, ingestion_paused
    ) VALUES (
      'issuer_direct_latest_filings',
      '["0000320193-24-000123"]'::jsonb,
      15,
      '2026-10-26T16:00:00Z',
      '2026-10-26T16:00:00Z',
      '2026-10-26T16:00:00Z',
      1,
      false
    );
    INSERT INTO public.sec_edgar_gap_recovery_state (
      recovery_id, stream_key, coverage_start, coverage_end, next_partition_date, status,
      canonical_checkpoint_revision, rows_inserted, partitions_completed, lease_holder, lease_expires_at,
      historical_anchor_accessions, anchors_recovered, anchors_missing
    ) VALUES (
      'issuer_direct_oct26_dec03_v1', 'issuer_direct_latest_filings', '2026-10-26', '2026-12-03', '2026-10-27', 'running',
      15, 224, '["2026-10-26"]'::jsonb, 'worker-a', now() + interval '2 minutes',
      '["0000320193-24-000123"]'::jsonb, '["0000320193-24-000123"]'::jsonb, '[]'::jsonb
    );
  `);
  const fns = [
    "apply_sec_edgar_gap_recovery_state_v1(text, text, jsonb)",
    "extend_sec_edgar_gap_recovery_coverage_v1(text, text, date, bigint)",
    "commit_sec_edgar_gap_partition_outcome_v1(text, text, date, integer, integer, integer, jsonb, jsonb)",
    "insert_sec_edgar_gap_recovery_filings_v1(text, text, bigint, jsonb)",
    "record_sec_edgar_gap_bridge_v1(text, text, jsonb)",
    "record_sec_edgar_gap_independent_validation_v1(text, bigint, boolean)",
    "reconcile_sec_edgar_gap_checkpoint_v1(text, text, bigint, jsonb, timestamptz, timestamptz, boolean)",
    "resume_sec_edgar_ingestion_v1(text)",
    "insert_sec_edgar_issuer_filing_evidence_v1(text, text, bigint, text, jsonb)",
    "insert_sec_edgar_stream_issuer_evidence_v1(jsonb)",
    "sec_edgar_issuer_evidence_present_v1(text[])",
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

  const unpaused = await call(`SELECT public.extend_sec_edgar_gap_recovery_coverage_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '2026-12-04', 15) AS ok`);
  if (unpaused.rows[0].ok) throw new Error("unpaused ingestion must block coverage extension");
  await client.query(`UPDATE public.sec_edgar_sync_state SET ingestion_paused = true, ingestion_paused_at = '2026-10-26T16:00:04.923698+00', ingestion_pause_reason = 'consecutive_failures', consecutive_failures = 4`);

  const future = await call(`SELECT public.extend_sec_edgar_gap_recovery_coverage_v1('issuer_direct_oct26_dec03_v1', 'worker-a', (clock_timestamp() AT TIME ZONE 'UTC')::date, 15) AS ok`);
  if (future.rows[0].ok) throw new Error("future coverage must be rejected");
  await client.query(`UPDATE public.sec_edgar_gap_recovery_state SET lease_holder = NULL, lease_expires_at = NULL`);
  const missingLease = await call(`SELECT public.extend_sec_edgar_gap_recovery_coverage_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '2026-12-04', 15) AS ok`);
  if (missingLease.rows[0].ok) throw new Error("missing lease must be rejected");
  await client.query(`UPDATE public.sec_edgar_gap_recovery_state SET lease_holder = 'worker-a', lease_expires_at = now() + interval '2 minutes'`);
  const shrink = await call(`SELECT public.extend_sec_edgar_gap_recovery_coverage_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '2026-12-03', 15) AS ok`);
  if (shrink.rows[0].ok) throw new Error("coverage shrink must be rejected");

  await client.query(`UPDATE public.sec_edgar_gap_recovery_state SET status = 'completed'`);
  const extended = await call(`SELECT public.extend_sec_edgar_gap_recovery_coverage_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '2026-12-04', 15) AS ok`);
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
  const expired = await call(`SELECT public.commit_sec_edgar_gap_partition_outcome_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '2026-10-27', 0, 0, 0, '{"status":"completed"}'::jsonb, '[]'::jsonb) AS ok`);
  if (expired.rows[0].ok) throw new Error("expired lease must be rejected at the write boundary");
  await client.query(`UPDATE public.sec_edgar_gap_recovery_state SET lease_expires_at = now() + interval '2 minutes', status = 'running'`);

  const skip = await call(`SELECT public.commit_sec_edgar_gap_partition_outcome_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '2026-10-28', 0, 0, 0, '{"status":"completed"}'::jsonb, '[]'::jsonb) AS ok`);
  if (skip.rows[0].ok) throw new Error("commit must not skip an earlier missing date");
  const badCount = await call(`SELECT public.commit_sec_edgar_gap_partition_outcome_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '2026-10-27', 5, 0, 1, '{"status":"completed"}'::jsonb, '[]'::jsonb) AS ok`);
  if (badCount.rows[0].ok) throw new Error("a total date count must not be accepted as newly inserted rows");
  const first = await call(`SELECT public.commit_sec_edgar_gap_partition_outcome_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '2026-10-27', 2, 0, 2, '{"status":"completed"}'::jsonb, '[]'::jsonb) AS ok`);
  if (!first.rows[0].ok) throw new Error("next missing partition commit should succeed");
  const replaySame = await call(`SELECT public.commit_sec_edgar_gap_partition_outcome_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '2026-10-27', 0, 2, 2, '{"status":"completed"}'::jsonb, '[]'::jsonb) AS ok`);
  if (!replaySame.rows[0].ok) throw new Error("idempotent partition retry should succeed");
  const counted = await client.query(`SELECT rows_inserted, historical_anchor_accessions FROM public.sec_edgar_gap_recovery_state`);
  if (Number(counted.rows[0].rows_inserted) !== 226) throw new Error(`partition accounting expected 226, got ${counted.rows[0].rows_inserted}`);
  if (JSON.stringify(counted.rows[0].historical_anchor_accessions) !== '["0000320193-24-000123"]') throw new Error("historical anchors changed during partition commit");

  const filing = `'[{"dedupe_key":"sec:0000320193-26-000010:AAPL","symbol":"AAPL","event_type":"sec_filing_news","verification_state":"provider_reported","event_date":"2026-10-27","recovery_partition_date":"2026-10-27","source_name":"SEC EDGAR","provider":"sec_edgar","provider_article_id":"0000320193-26-000010","related_symbols":[],"facts":{}}]'::jsonb`;
  const staleWrite = await call(`SELECT public.insert_sec_edgar_gap_recovery_filings_v1('issuer_direct_oct26_dec03_v1', 'worker-b', 15, ${filing}) AS inserted`);
  if (staleWrite.rows[0].inserted !== null) throw new Error("stale worker must not insert filings");
  const filed = await call(`SELECT public.insert_sec_edgar_gap_recovery_filings_v1('issuer_direct_oct26_dec03_v1', 'worker-a', 15, ${filing}) AS inserted`);
  if (Number(filed.rows[0].inserted) !== 1) throw new Error("lease holder should insert one new filing");
  const filedAgain = await call(`SELECT public.insert_sec_edgar_gap_recovery_filings_v1('issuer_direct_oct26_dec03_v1', 'worker-a', 15, ${filing}) AS inserted`);
  if (Number(filedAgain.rows[0].inserted) !== 0) throw new Error("retry must not count an existing filing as a new insert");

  await client.query("BEGIN");
  await client.query(`
    UPDATE public.sec_edgar_gap_recovery_state
    SET rows_inserted = 692,
        coverage_start = '2026-10-26',
        coverage_end = '2026-12-03',
        next_partition_date = '2026-10-28',
        status = 'running',
        partitions_completed = '["2026-10-26","2026-10-27"]'::jsonb,
        partition_outcomes = '{"2026-10-26":{"status":"completed","rows_inserted":224,"entries_parsed":3545},"2026-10-27":{"status":"completed","rows_inserted":468,"entries_parsed":5071}}'::jsonb
  `);
  const chunk = (keys) => `'[${keys.map((key) => `{"dedupe_key":"${key}","symbol":"AAPL","event_type":"sec_filing_news","verification_state":"provider_reported","event_date":"2026-10-28","recovery_partition_date":"2026-10-28","source_name":"SEC EDGAR","provider":"sec_edgar","provider_article_id":"${key.split(":")[1]}","related_symbols":[],"facts":{}}`).join(",")}]'::jsonb`;
  const firstChunk = await call(`SELECT public.insert_sec_edgar_gap_recovery_filings_v1('issuer_direct_oct26_dec03_v1', 'worker-a', 15, ${chunk(["sec:0000320193-26-000028:AAPL", "sec:0000320193-26-000029:AAPL"])}) AS inserted`);
  if (Number(firstChunk.rows[0].inserted) !== 2) throw new Error("the first committed chunk should insert two filings");
  const replayChunk = await call(`SELECT public.insert_sec_edgar_gap_recovery_filings_v1('issuer_direct_oct26_dec03_v1', 'worker-a', 15, ${chunk(["sec:0000320193-26-000028:AAPL", "sec:0000320193-26-000029:AAPL"])}) AS inserted`);
  if (Number(replayChunk.rows[0].inserted) !== 0) throw new Error("retrying a committed chunk must not insert duplicates");
  const rest = await call(`SELECT public.insert_sec_edgar_gap_recovery_filings_v1('issuer_direct_oct26_dec03_v1', 'worker-a', 15, ${chunk(["sec:0000320193-26-000030:AAPL"])}) AS inserted`);
  if (Number(rest.rows[0].inserted) !== 1) throw new Error("the remainder of the partition should insert once");
  const accountedCommit = await call(`SELECT public.commit_sec_edgar_gap_partition_outcome_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '2026-10-28', 1, 2, 3, '{"status":"completed"}'::jsonb, '[]'::jsonb) AS ok`);
  if (!accountedCommit.rows[0].ok) throw new Error("partition completion should count the durable insertion ledger");
  const baseline = await client.query(`SELECT rows_inserted, partition_outcomes->'2026-10-26'->>'rows_inserted' AS oct26, partition_outcomes->'2026-10-27'->>'rows_inserted' AS oct27, partition_outcomes->'2026-10-28'->>'rows_inserted' AS oct28 FROM public.sec_edgar_gap_recovery_state`);
  if (Number(baseline.rows[0].rows_inserted) !== 695) throw new Error(`interrupted recovery accounting expected 695, got ${baseline.rows[0].rows_inserted}`);
  if (baseline.rows[0].oct26 !== "224" || baseline.rows[0].oct27 !== "468" || baseline.rows[0].oct28 !== "3") {
    throw new Error("completed partition counts must stay immutable while the new partition uses the ledger");
  }
  const outcomeRow = await client.query(`SELECT partition_outcomes->'2026-10-26' AS oct26, partition_outcomes->'2026-10-27' AS oct27, partition_outcomes->'2026-10-28' AS oct28 FROM public.sec_edgar_gap_recovery_state`);
  const oct28 = outcomeRow.rows[0].oct28;
  if (Number(oct28.rows_inserted_this_invocation) !== 1 || Number(oct28.rows_inserted_earlier_recovery) !== 2 || Number(oct28.rows_present_before_recovery) !== 0 || Number(oct28.rows_already_present) !== 0 || Number(oct28.eligible_expected) !== 3) {
    throw new Error(`terminal outcome must separate this invocation, earlier recovery, and pre-recovery rows: ${JSON.stringify(oct28)}`);
  }
  if (Number(oct28.rows_inserted_this_invocation) + Number(oct28.rows_inserted_earlier_recovery) + Number(oct28.rows_present_before_recovery) !== Number(oct28.eligible_expected)) {
    throw new Error("terminal outcome categories must reconcile without overlap");
  }
  if (outcomeRow.rows[0].oct26.rows_inserted !== 224 || outcomeRow.rows[0].oct26.rows_inserted_this_invocation != null || outcomeRow.rows[0].oct27.rows_inserted !== 468) {
    throw new Error("completed October 26 and October 27 outcomes must stay unchanged");
  }
  const accountedRetry = await call(`SELECT public.commit_sec_edgar_gap_partition_outcome_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '2026-10-28', 0, 3, 3, '{"status":"completed"}'::jsonb, '[]'::jsonb) AS ok`);
  if (!accountedRetry.rows[0].ok) throw new Error("retrying a completed partition should succeed without another increment");
  const still = await client.query(`SELECT rows_inserted FROM public.sec_edgar_gap_recovery_state`);
  if (Number(still.rows[0].rows_inserted) !== 695) throw new Error("a completed partition retry must not double-count");
  const staleLedger = await call(`SELECT public.insert_sec_edgar_gap_recovery_filings_v1('issuer_direct_oct26_dec03_v1', 'worker-b', 15, ${chunk(["sec:0000320193-26-000031:AAPL"])}) AS inserted`);
  if (staleLedger.rows[0].inserted !== null) throw new Error("a stale worker must not write a recovery insertion");
  await client.query("ROLLBACK");

  await client.query("BEGIN");
  await client.query(`
    UPDATE public.sec_edgar_gap_recovery_state
    SET historical_anchor_accessions = '["0000320193-24-000123","0000320193-26-000010"]'::jsonb,
        anchors_recovered = '["0000320193-24-000123"]'::jsonb,
        anchors_missing = '["0000320193-26-000010"]'::jsonb
  `);
  const accounted = await call(`SELECT public.commit_sec_edgar_gap_partition_outcome_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '2026-10-28', 0, 0, 0, '{"status":"completed"}'::jsonb, '["0000320193-26-000010"]'::jsonb) AS ok`);
  if (!accounted.rows[0].ok) throw new Error("a later partition should account a previously missing historical anchor");
  const accountedRow = await client.query(`SELECT historical_anchor_accessions, anchors_recovered, anchors_missing FROM public.sec_edgar_gap_recovery_state`);
  if (JSON.stringify(accountedRow.rows[0].historical_anchor_accessions) !== '["0000320193-24-000123","0000320193-26-000010"]') {
    throw new Error("partition accounting must not replace the original historical anchors");
  }
  if (JSON.stringify(accountedRow.rows[0].anchors_missing) !== "[]") throw new Error("accounted historical anchors must leave no missing list");
  await client.query(`
    UPDATE public.sec_edgar_gap_recovery_state
    SET coverage_start = '2026-10-26', coverage_end = '2026-10-28', next_partition_date = '2026-10-28',
        status = 'completed', anchors_missing = '["0000320193-26-000010"]'::jsonb
  `);
  const staleBridge = await call(`SELECT public.record_sec_edgar_gap_bridge_v1('issuer_direct_oct26_dec03_v1','worker-a','{"status":"complete","expected_revision":15,"coverage_end":"2026-10-28","boundary_accession":"0000320193-24-000123","eligible_required":0,"eligible_persisted":0,"pages_fetched":1}'::jsonb) AS ok`);
  if (!staleBridge.rows[0].ok) throw new Error("bridge evidence should record before the stale-anchor reconcile");
  const staleReconcile = await call(`SELECT public.reconcile_sec_edgar_gap_checkpoint_v1('issuer_direct_oct26_dec03_v1','worker-a',15,'["0000320193-26-000001"]'::jsonb, now(), now(), true) AS result`);
  if (staleReconcile.rows[0].result !== "ok") throw new Error(`stale anchors_missing must not block reconciliation, got ${staleReconcile.rows[0].result}`);
  await client.query("ROLLBACK");

  await client.query("BEGIN");
  await client.query(`
    UPDATE public.sec_edgar_gap_recovery_state
    SET coverage_start = '2026-10-30', coverage_end = '2026-11-02', next_partition_date = '2026-10-30',
        partitions_completed = '[]'::jsonb, status = 'running', rows_inserted = 224
  `);
  for (const [date, status] of [
    ["2026-10-30", "completed"],
    ["2026-10-31", "no_index"],
    ["2026-11-01", "no_index"],
    ["2026-11-02", "completed"],
  ]) {
    const outcome = status === "no_index"
      ? `'{"status":"no_index","non_publication_reason":"weekend"}'::jsonb`
      : `'{"status":"completed"}'::jsonb`;
    const step = await call(`SELECT public.commit_sec_edgar_gap_partition_outcome_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '${date}', 0, 0, 0, ${outcome}, '[]'::jsonb) AS ok`);
    if (!step.rows[0].ok) throw new Error(`partition ${date} should commit as ${status}`);
  }
  const weekend = await client.query(`SELECT partition_outcomes->'2026-10-31'->>'status' AS saturday, partition_outcomes->'2026-11-02'->>'status' AS monday, rows_inserted FROM public.sec_edgar_gap_recovery_state`);
  if (weekend.rows[0].saturday !== "no_index" || weekend.rows[0].monday !== "completed") throw new Error("no_index must stay a non-publication outcome");
  if (Number(weekend.rows[0].rows_inserted) !== 224) throw new Error("no_index must not add filing insertions");
  for (const holiday of ["2026-11-11", "2026-11-26"]) {
    await client.query(`
      UPDATE public.sec_edgar_gap_recovery_state
      SET coverage_start = '${holiday}', coverage_end = '${holiday}', next_partition_date = '${holiday}',
          partitions_completed = '[]'::jsonb, status = 'running'
    `);
    const closed = await call(`SELECT public.commit_sec_edgar_gap_partition_outcome_v1('issuer_direct_oct26_dec03_v1', 'worker-a', '${holiday}', 0, 0, 0, '{"status":"no_index","non_publication_reason":"sec_holiday"}'::jsonb, '[]'::jsonb) AS ok`);
    if (!closed.rows[0].ok) throw new Error(`${holiday} should commit as no_index`);
  }
  await client.query("ROLLBACK");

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
  const advanced = await client.query(`SELECT s.revision, s.last_success_at, s.anchor_observed_at, g.reconciliation_status, g.anchors_missing, g.canonical_checkpoint_revision, g.historical_anchor_accessions FROM public.sec_edgar_sync_state s, public.sec_edgar_gap_recovery_state g`);
  if (Number(advanced.rows[0].revision) !== 16) throw new Error("successful reconciliation must advance revision once");
  if (new Date(advanced.rows[0].last_success_at).toISOString() !== "2026-10-26T16:00:00.000Z") throw new Error("reconciliation must preserve last_success_at");
  if (!advanced.rows[0].anchor_observed_at) throw new Error("reconciliation must write anchor_observed_at");
  if (JSON.stringify(advanced.rows[0].historical_anchor_accessions) !== '["0000320193-24-000123"]') throw new Error("reconciliation must preserve historical anchors");
  const observedColumn = await client.query(`SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'sec_edgar_sync_state' AND column_name = 'observed_at'`);
  if (observedColumn.rows.length !== 0) throw new Error("checkpoint schema must not gain a duplicate observed_at column");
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
  const accepted = await client.query(`SELECT recovery_acceptance->>'revision' AS revision FROM public.sec_edgar_gap_recovery_state`);
  if (accepted.rows[0].revision !== "16") throw new Error("initial R12 acceptance must stay on the reconciled revision");

  await client.query(`
    UPDATE public.sec_edgar_sync_state
    SET ingestion_paused = true,
        ingestion_paused_at = clock_timestamp(),
        consecutive_failures = 2,
        ingestion_pause_reason = 'consecutive_failures'
  `);
  const reusedValidation = await call(`SELECT public.resume_sec_edgar_ingestion_v1('issuer_direct_latest_filings') AS ok`);
  if (reusedValidation.rows[0].ok) throw new Error("validation recorded before this pause must not authorize resume");
  const freshPauseValidation = await call(`SELECT public.record_sec_edgar_gap_independent_validation_v1('issuer_direct_latest_filings', 16, true) AS ok`);
  if (!freshPauseValidation.rows[0].ok) throw new Error("fresh validation should record against the current pause");
  const pauseResume = await call(`SELECT public.resume_sec_edgar_ingestion_v1('issuer_direct_latest_filings') AS ok`);
  if (!pauseResume.rows[0].ok) throw new Error("fresh validation should permit a separately authorized resume");
  const acceptanceKept = await client.query(`SELECT recovery_acceptance->>'revision' AS revision FROM public.sec_edgar_gap_recovery_state`);
  const pauseReset = await client.query(`SELECT consecutive_failures, ingestion_paused FROM public.sec_edgar_sync_state`);
  if (acceptanceKept.rows[0].revision !== "16" || Number(pauseReset.rows[0].consecutive_failures) !== 0 || pauseReset.rows[0].ingestion_paused !== false) {
    throw new Error("the later resume must keep initial acceptance and reset the failure counter");
  }

  await client.query(`
    UPDATE public.sec_edgar_sync_state
    SET revision = 17, ingestion_paused = true, consecutive_failures = 4, ingestion_pause_reason = 'consecutive_failures'
  `);
  const staleResume = await call(`SELECT public.resume_sec_edgar_ingestion_v1('issuer_direct_latest_filings') AS ok`);
  if (staleResume.rows[0].ok) throw new Error("resume without validation at the current revision must be denied");
  const laterValidation = await call(`SELECT public.record_sec_edgar_gap_independent_validation_v1('issuer_direct_latest_filings', 17, true) AS ok`);
  if (!laterValidation.rows[0].ok) throw new Error("current-revision validation should record after ordinary ingestion");
  const acceptancePreserved = await client.query(`SELECT recovery_acceptance->>'revision' AS accepted, independent_validation->>'revision' AS validated FROM public.sec_edgar_gap_recovery_state`);
  if (acceptancePreserved.rows[0].accepted !== "16" || acceptancePreserved.rows[0].validated !== "17") {
    throw new Error("later validation must not erase the initial R12 acceptance");
  }
  const laterResume = await call(`SELECT public.resume_sec_edgar_ingestion_v1('issuer_direct_latest_filings') AS ok`);
  if (!laterResume.rows[0].ok) throw new Error("validated current revision should permit an authorized resume");
  const reset = await client.query(`SELECT consecutive_failures, ingestion_paused FROM public.sec_edgar_sync_state`);
  if (Number(reset.rows[0].consecutive_failures) !== 0 || reset.rows[0].ingestion_paused !== false) {
    throw new Error("authorized resume must reset the failure counter and clear the pause");
  }
  await client.query(`UPDATE public.sec_edgar_sync_state SET ingestion_paused = true, consecutive_failures = 1, ingestion_pause_reason = 'consecutive_failures'`);
  await client.query(`
    UPDATE public.sec_edgar_gap_recovery_state
    SET coverage_end = '2026-10-27', status = 'running'
  `);
  const gapped = await call(`SELECT public.resume_sec_edgar_ingestion_v1('issuer_direct_latest_filings') AS ok`);
  if (gapped.rows[0].ok) throw new Error("a new uncovered partition must keep resume blocked");
  await client.query(`
    UPDATE public.sec_edgar_gap_recovery_state
    SET coverage_end = '2026-10-26', status = 'completed'
  `);

  await client.query("BEGIN");
  await client.query(`DELETE FROM public.sec_edgar_gap_recovery_state`);
  const normal = await call(`SELECT public.resume_sec_edgar_ingestion_v1('issuer_direct_latest_filings') AS ok`);
  await client.query("ROLLBACK");
  if (!normal.rows[0].ok) throw new Error("resume without an active recovery row must remain available");

  const insertionPrivileges = await client.query(`
    SELECT privilege_type
    FROM information_schema.role_table_grants
    WHERE table_schema = 'public' AND table_name = 'sec_edgar_gap_recovery_insertions' AND grantee = 'service_role'
    ORDER BY privilege_type
  `);
  const insertionGrant = insertionPrivileges.rows.map((row) => row.privilege_type).join(",");
  if (insertionGrant !== "INSERT,SELECT") throw new Error(`service_role insertion grants must be SELECT and INSERT, got ${insertionGrant}`);
  const issuerGrants = await client.query(`
    SELECT count(*)::integer AS grants
    FROM information_schema.role_table_grants
    WHERE table_schema = 'public' AND table_name = 'sec_edgar_issuer_filing_evidence' AND grantee IN ('service_role', 'anon', 'authenticated')
  `);
  if (issuerGrants.rows[0].grants !== 0) throw new Error("issuer evidence must not be granted to anon, authenticated, or service_role");
  const issuerRls = await client.query(`SELECT relrowsecurity FROM pg_class WHERE relname = 'sec_edgar_issuer_filing_evidence'`);
  if (issuerRls.rows[0].relrowsecurity !== true) throw new Error("issuer evidence must keep row level security enabled");
  const tableDefaults = await client.query(`
    SELECT count(*)::integer AS defaults
    FROM pg_default_acl d
    JOIN pg_namespace n ON n.oid = d.defaclnamespace
    WHERE n.nspname = 'public' AND d.defaclobjtype = 'r'
  `);
  if (tableDefaults.rows[0].defaults !== 0) throw new Error("this migration must not change table default privileges");

  await client.query("BEGIN");
  await client.query(`
    UPDATE public.sec_edgar_sync_state
    SET revision = 15, ingestion_paused = true, ingestion_paused_at = clock_timestamp()
  `);
  await client.query(`
    UPDATE public.sec_edgar_gap_recovery_state
    SET rows_inserted = 692,
        canonical_checkpoint_revision = 15,
        coverage_start = '2026-10-26',
        coverage_end = '2026-12-03',
        next_partition_date = '2026-10-28',
        status = 'running',
        reconciliation_status = 'unreconciled',
        lease_holder = 'worker-a',
        lease_expires_at = now() + interval '2 minutes',
        partitions_completed = '["2026-10-26","2026-10-27"]'::jsonb,
        partition_outcomes = '{"2026-10-26":{"status":"completed","rows_inserted":224},"2026-10-27":{"status":"completed","rows_inserted":468}}'::jsonb
  `);
  const issuerRow = `'[{
    "issuer_identity":"sec:0000070858-26-000010:0000070858:issuer",
    "accession_number":"0000070858-26-000010",
    "cik":"0000070858",
    "company_name":"Bank of America",
    "form_type":"424B5",
    "filing_date":"2026-10-28",
    "source_url":"https://www.sec.gov/Archives/edgar/data/70858/000007085826000010/0000070858-26-000010-index.html",
    "attribution_reason":"ISSUER_LEVEL_MULTI_TICKER",
    "candidate_securities":[
      {"ticker":"BAC","exchange":"NYSE","verified_filing_target":false},
      {"ticker":"BOA","exchange":"NYSE","verified_filing_target":false}
    ],
    "publication_timestamp_status":"unavailable",
    "partition_date":"2026-10-28"
  }]'::jsonb`;
  const chosen = issuerRow.replace('"verified_filing_target":false', '"verified_filing_target":true');
  const rejectedTarget = await call(`SELECT public.insert_sec_edgar_issuer_filing_evidence_v1('issuer_direct_oct26_dec03_v1','worker-a',15,'gap_recovery', ${chosen}) AS inserted`);
  if (rejectedTarget.rows[0].inserted !== null) throw new Error("a verified filing target must be rejected");
  const staleIssuer = await call(`SELECT public.insert_sec_edgar_issuer_filing_evidence_v1('issuer_direct_oct26_dec03_v1','worker-b',15,'gap_recovery', ${issuerRow}) AS inserted`);
  if (staleIssuer.rows[0].inserted !== null) throw new Error("a stale worker must not write issuer evidence");
  const issuerInserted = await call(`SELECT public.insert_sec_edgar_issuer_filing_evidence_v1('issuer_direct_oct26_dec03_v1','worker-a',15,'gap_recovery', ${issuerRow}) AS inserted`);
  if (Number(issuerInserted.rows[0].inserted) !== 1) throw new Error("the lease holder should persist one issuer filing");
  const issuerRetry = await call(`SELECT public.insert_sec_edgar_issuer_filing_evidence_v1('issuer_direct_oct26_dec03_v1','worker-a',15,'gap_recovery', ${issuerRow}) AS inserted`);
  if (Number(issuerRetry.rows[0].inserted) !== 0) throw new Error("retrying issuer evidence must not insert a duplicate");
  const present = await call(`SELECT public.sec_edgar_issuer_evidence_present_v1(ARRAY['sec:0000070858-26-000010:0000070858:issuer']) AS ids`);
  if (JSON.stringify(present.rows[0].ids) !== '["sec:0000070858-26-000010:0000070858:issuer"]') throw new Error("read-back must find the issuer identity");
  const coFilerB = `sec:0000070858-26-000010:0001045810:issuer`;
  const coFilerOnlyA = await call(`SELECT public.sec_edgar_issuer_evidence_present_v1(ARRAY['${coFilerB}']) AS ids`);
  if (JSON.stringify(coFilerOnlyA.rows[0].ids) !== "[]") throw new Error("co-filer B must not be satisfied by co-filer A row on the same accession");
  const short = await call(`SELECT public.commit_sec_edgar_gap_partition_outcome_v1('issuer_direct_oct26_dec03_v1','worker-a','2026-10-28',0,0,0,'{"status":"completed","issuer_evidence_expected":2}'::jsonb,'[]'::jsonb) AS ok`);
  if (short.rows[0].ok) throw new Error("a short issuer-evidence count must block completion");
  const issuerCommit = await call(`SELECT public.commit_sec_edgar_gap_partition_outcome_v1('issuer_direct_oct26_dec03_v1','worker-a','2026-10-28',0,0,0,'{"status":"completed","issuer_evidence_expected":1}'::jsonb,'[]'::jsonb) AS ok`);
  if (!issuerCommit.rows[0].ok) throw new Error("issuer evidence read-back should allow partition completion");
  const preserved = await client.query(`
    SELECT rows_inserted,
           partition_outcomes->'2026-10-26'->>'rows_inserted' AS oct26,
           partition_outcomes->'2026-10-27'->>'rows_inserted' AS oct27,
           partition_outcomes->'2026-10-28'->>'rows_inserted' AS oct28,
           partition_outcomes->'2026-10-28'->>'issuer_evidence_persisted' AS issuer_rows
    FROM public.sec_edgar_gap_recovery_state
  `);
  if (Number(preserved.rows[0].rows_inserted) !== 692 || preserved.rows[0].oct26 !== "224" || preserved.rows[0].oct27 !== "468" || preserved.rows[0].oct28 !== "0" || preserved.rows[0].issuer_rows !== "1") {
    throw new Error(`issuer evidence must stay outside the 692 catalyst baseline: ${JSON.stringify(preserved.rows[0])}`);
  }
  const catalystCount = await client.query(`SELECT count(*)::integer AS filings FROM public.catalyst_events WHERE provider = 'sec_edgar' AND provider_article_id = '0000070858-26-000010'`);
  if (catalystCount.rows[0].filings !== 0) throw new Error("issuer evidence must not create a catalyst row");
  const conflictRow = `'[{
    "issuer_identity":"sec:0000070858-26-000099:0000070858:issuer",
    "accession_number":"0000070858-26-000099",
    "cik":"0000070858",
    "company_name":"Bank of America (NYSE: ZZZZ)",
    "form_type":"8-K",
    "filing_date":"2026-10-28",
    "attribution_reason":"NO_ELIGIBLE_TICKER",
    "unverified_security_symbol":"ZZZZ",
    "candidate_securities":[{"ticker":"BAC","exchange":"NYSE","verified_filing_target":false}],
    "publication_timestamp_status":"unavailable",
    "partition_date":"2026-10-28"
  }]'::jsonb`;
  const conflictMissing = conflictRow.replace('"unverified_security_symbol":"ZZZZ",', "");
  const rejectedConflict = await call(`SELECT public.insert_sec_edgar_issuer_filing_evidence_v1('issuer_direct_oct26_dec03_v1','worker-a',15,'gap_recovery', ${conflictMissing}) AS inserted`);
  if (rejectedConflict.rows[0].inserted !== null) throw new Error("NO_ELIGIBLE_TICKER without conflicting symbol must be rejected");
  const conflictInserted = await call(`SELECT public.insert_sec_edgar_issuer_filing_evidence_v1('issuer_direct_oct26_dec03_v1','worker-a',15,'gap_recovery', ${conflictRow}) AS inserted`);
  if (Number(conflictInserted.rows[0].inserted) !== 1) throw new Error("NO_ELIGIBLE_TICKER issuer evidence should persist");
  const conflictProvenance = await client.query(`
    SELECT provenance->>'unverified_security_symbol' AS symbol, attribution_reason
    FROM public.sec_edgar_issuer_filing_evidence
    WHERE issuer_identity = 'sec:0000070858-26-000099:0000070858:issuer'
  `);
  if (conflictProvenance.rows[0].symbol !== "ZZZZ" || conflictProvenance.rows[0].attribution_reason !== "NO_ELIGIBLE_TICKER") {
    throw new Error("conflicting security symbol should round-trip in provenance");
  }
  await client.query("ROLLBACK");

  console.log("SEC R12 PG integrity tests passed.");
} finally {
  await client.end().catch(() => {});
  await ep.stop().catch(() => {});
}
