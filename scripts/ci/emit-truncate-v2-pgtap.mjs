import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  TRUNCATE_REMEDIATION_V2_TABLE_COUNT,
  TRUNCATE_REMEDIATION_V2_TABLES,
} from "../../src/lib/security/truncate-remediation-v2-tables.ts";

const values = TRUNCATE_REMEDIATION_V2_TABLES.map((t) => `  ('${t}')`).join(",\n");

const sql = `BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT no_plan();

CREATE TEMP TABLE truncate_v2_scope (tab text primary key);
INSERT INTO truncate_v2_scope (tab) VALUES
${values};

SELECT is(
  (SELECT count(*)::integer FROM truncate_v2_scope),
  ${TRUNCATE_REMEDIATION_V2_TABLE_COUNT},
  'v2 remediation scope lists exactly ${TRUNCATE_REMEDIATION_V2_TABLE_COUNT} manifest tables'
);

DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT s.tab
    FROM truncate_v2_scope s
    WHERE to_regclass(format('public.%I', s.tab)) IS NULL
  LOOP
    PERFORM diag(format('v2 manifest table absent from catalog: %s', r.tab));
  END LOOP;
END $$;

SELECT ok(
  COALESCE(current_setting('stocksist.truncate_v2_lean_ok', true), '') = 'on'
    OR (
      SELECT count(*)::integer
      FROM truncate_v2_scope s
      WHERE to_regclass(format('public.%I', s.tab)) IS NULL
    ) = 0,
  'production acceptance: all ${TRUNCATE_REMEDIATION_V2_TABLE_COUNT} v2 manifest tables present (or stocksist.truncate_v2_lean_ok=on)'
);

SELECT ok(
  COALESCE(
    (
      SELECT NOT bool_or(has_table_privilege('anon', format('public.%I', s.tab), 'TRUNCATE'))
      FROM truncate_v2_scope s
      WHERE to_regclass(format('public.%I', s.tab)) IS NOT NULL
    ),
    true
  ),
  'fail-closed: anon effective TRUNCATE denied on every present v2 manifest table'
);

SELECT ok(
  COALESCE(
    (
      SELECT NOT bool_or(has_table_privilege('authenticated', format('public.%I', s.tab), 'TRUNCATE'))
      FROM truncate_v2_scope s
      WHERE to_regclass(format('public.%I', s.tab)) IS NOT NULL
    ),
    true
  ),
  'fail-closed: authenticated effective TRUNCATE denied on every present v2 manifest table'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM truncate_v2_scope s
    WHERE to_regclass(format('public.%I', s.tab)) IS NOT NULL
      AND has_table_privilege('anon', format('public.%I', s.tab), 'TRUNCATE')
  ),
  0,
  'anon: zero catalog TRUNCATE grants on present v2 tables (includes PUBLIC inheritance)'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM truncate_v2_scope s
    WHERE to_regclass(format('public.%I', s.tab)) IS NOT NULL
      AND has_table_privilege('authenticated', format('public.%I', s.tab), 'TRUNCATE')
  ),
  0,
  'authenticated: zero catalog TRUNCATE grants on present v2 tables (includes PUBLIC inheritance)'
);

SELECT ok(
  has_table_privilege('authenticated', 'public.profiles', 'SELECT'),
  'authenticated SELECT on profiles preserved'
);

SELECT ok(
  has_table_privilege('service_role', 'public.profiles', 'SELECT'),
  'service_role SELECT on profiles preserved'
);

SELECT finish();
ROLLBACK;
`;

writeFileSync(resolve("supabase/tests/database/truncate_remediation_private_v2.test.sql"), sql, "utf8");
console.log(`wrote pgtap for ${TRUNCATE_REMEDIATION_V2_TABLE_COUNT} tables`);