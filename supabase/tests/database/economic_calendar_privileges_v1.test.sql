BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT no_plan();

SELECT ok(
  to_regclass('public.economic_events') IS NOT NULL,
  'economic_events table exists'
);

SELECT ok(
  to_regclass('public.economic_sync_status') IS NOT NULL,
  'economic_sync_status table exists'
);

SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.economic_events'::regclass),
  'RLS enabled on economic_events'
);

SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.economic_sync_status'::regclass),
  'RLS enabled on economic_sync_status'
);

-- economic_events RLS policy contract
SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND p.tablename = 'economic_events'
      AND p.policyname = 'economic_events_public_read'
      AND p.cmd = 'SELECT'
      AND p.roles @> ARRAY['anon'::name, 'authenticated'::name]
      AND coalesce(p.qual, '') IN ('true', '(true)')
  ),
  'economic_events_public_read SELECT policy for anon and authenticated with USING (true)'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND p.tablename = 'economic_sync_status'
      AND p.policyname = 'economic_sync_status_public_read'
      AND p.cmd = 'SELECT'
      AND p.roles @> ARRAY['anon'::name, 'authenticated'::name]
      AND coalesce(p.qual, '') IN ('true', '(true)')
  ),
  'economic_sync_status_public_read SELECT policy for anon and authenticated with USING (true)'
);

-- Importance check constraint (migration 1 fingerprint)
SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.economic_events'::regclass
      AND conname = 'economic_events_importance_check'
  ),
  'economic_events_importance_check constraint present'
);

-- Catalog matrix: only approved privileges on economic_events
SELECT is(
  (
    SELECT count(*)::integer
    FROM information_schema.role_table_grants g
    WHERE g.table_schema = 'public'
      AND g.table_name = 'economic_events'
      AND g.grantee = 'anon'
      AND g.privilege_type NOT IN ('SELECT')
  ),
  0,
  'economic_events anon: no privileges other than SELECT in catalog'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM information_schema.role_table_grants g
    WHERE g.table_schema = 'public'
      AND g.table_name = 'economic_events'
      AND g.grantee = 'authenticated'
      AND g.privilege_type NOT IN ('SELECT')
  ),
  0,
  'economic_events authenticated: no privileges other than SELECT in catalog'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM information_schema.role_table_grants g
    WHERE g.table_schema = 'public'
      AND g.table_name = 'economic_events'
      AND g.grantee = 'service_role'
      AND g.privilege_type NOT IN ('SELECT', 'INSERT', 'UPDATE')
  ),
  0,
  'economic_events service_role: only SELECT/INSERT/UPDATE in catalog'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM information_schema.role_table_grants g
    WHERE g.table_schema = 'public'
      AND g.table_name = 'economic_sync_status'
      AND g.grantee = 'anon'
      AND g.privilege_type NOT IN ('SELECT')
  ),
  0,
  'economic_sync_status anon: no privileges other than SELECT in catalog'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM information_schema.role_table_grants g
    WHERE g.table_schema = 'public'
      AND g.table_name = 'economic_sync_status'
      AND g.grantee = 'authenticated'
      AND g.privilege_type NOT IN ('SELECT')
  ),
  0,
  'economic_sync_status authenticated: no privileges other than SELECT in catalog'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM information_schema.role_table_grants g
    WHERE g.table_schema = 'public'
      AND g.table_name = 'economic_sync_status'
      AND g.grantee = 'service_role'
      AND g.privilege_type NOT IN ('SELECT', 'INSERT', 'UPDATE')
  ),
  0,
  'economic_sync_status service_role: only SELECT/INSERT/UPDATE in catalog'
);

-- Effective privileges (includes inheritance) — economic_events
SELECT ok(
  has_table_privilege('service_role', 'public.economic_events', 'SELECT')
  AND has_table_privilege('service_role', 'public.economic_events', 'INSERT')
  AND has_table_privilege('service_role', 'public.economic_events', 'UPDATE'),
  'service_role effective SELECT/INSERT/UPDATE on economic_events'
);

SELECT ok(
  NOT has_table_privilege('service_role', 'public.economic_events', 'DELETE')
  AND NOT has_table_privilege('service_role', 'public.economic_events', 'TRUNCATE'),
  'service_role effective DELETE/TRUNCATE denied on economic_events'
);

SELECT ok(
  has_table_privilege('anon', 'public.economic_events', 'SELECT')
  AND NOT has_table_privilege('anon', 'public.economic_events', 'INSERT')
  AND NOT has_table_privilege('anon', 'public.economic_events', 'UPDATE')
  AND NOT has_table_privilege('anon', 'public.economic_events', 'DELETE')
  AND NOT has_table_privilege('anon', 'public.economic_events', 'TRUNCATE'),
  'anon effective read-only on economic_events'
);

SELECT ok(
  has_table_privilege('authenticated', 'public.economic_events', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.economic_events', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.economic_events', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.economic_events', 'DELETE')
  AND NOT has_table_privilege('authenticated', 'public.economic_events', 'TRUNCATE'),
  'authenticated effective read-only on economic_events'
);

-- economic_sync_status
SELECT ok(
  has_table_privilege('service_role', 'public.economic_sync_status', 'SELECT')
  AND has_table_privilege('service_role', 'public.economic_sync_status', 'INSERT')
  AND has_table_privilege('service_role', 'public.economic_sync_status', 'UPDATE'),
  'service_role effective SELECT/INSERT/UPDATE on economic_sync_status'
);

SELECT ok(
  NOT has_table_privilege('service_role', 'public.economic_sync_status', 'DELETE')
  AND NOT has_table_privilege('service_role', 'public.economic_sync_status', 'TRUNCATE'),
  'service_role effective DELETE/TRUNCATE denied on economic_sync_status'
);

SELECT ok(
  has_table_privilege('anon', 'public.economic_sync_status', 'SELECT')
  AND NOT has_table_privilege('anon', 'public.economic_sync_status', 'INSERT')
  AND NOT has_table_privilege('anon', 'public.economic_sync_status', 'UPDATE')
  AND NOT has_table_privilege('anon', 'public.economic_sync_status', 'DELETE')
  AND NOT has_table_privilege('anon', 'public.economic_sync_status', 'TRUNCATE'),
  'anon effective read-only on economic_sync_status'
);

SELECT ok(
  has_table_privilege('authenticated', 'public.economic_sync_status', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.economic_sync_status', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.economic_sync_status', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.economic_sync_status', 'DELETE')
  AND NOT has_table_privilege('authenticated', 'public.economic_sync_status', 'TRUNCATE'),
  'authenticated effective read-only on economic_sync_status'
);

-- Catalyst calendar boundary + RPC
SELECT ok(
  NOT has_table_privilege('anon', 'public.catalyst_events', 'SELECT'),
  'anon cannot SELECT catalyst_events directly'
);

SELECT ok(
  has_table_privilege('authenticated', 'public.catalyst_events', 'SELECT'),
  'authenticated direct SELECT on catalyst_events preserved'
);

SELECT ok(
  has_function_privilege(
    'anon',
    'public.public_catalyst_calendar_range_v1(date, date, integer, integer)',
    'EXECUTE'
  )
  AND has_function_privilege(
    'authenticated',
    'public.public_catalyst_calendar_range_v1(date, date, integer, integer)',
    'EXECUTE'
  ),
  'public_catalyst_calendar_range_v1 EXECUTE for anon and authenticated'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'public_catalyst_calendar_range_v1'
      AND pg_get_function_identity_arguments(p.oid) = 'p_from date, p_to date, p_limit integer, p_offset integer'
      AND format_type(p.prorettype, NULL) = 'jsonb'
  ),
  'paginated public_catalyst_calendar_range_v1 signature and jsonb return'
);

SELECT * FROM finish();
ROLLBACK;