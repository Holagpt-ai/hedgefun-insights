BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT no_plan();

-- Simulate Lovable Cloud default EXECUTE grants on a restricted RPC stand-in,
-- then apply the FINAL-07 remediate pattern.

CREATE OR REPLACE FUNCTION public._final07_acl_fixture_v1()
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$ SELECT 1; $$;

REVOKE ALL ON FUNCTION public._final07_acl_fixture_v1() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public._final07_acl_fixture_v1() TO service_role;

GRANT EXECUTE ON FUNCTION public._final07_acl_fixture_v1() TO anon, authenticated;

SELECT ok(
  has_function_privilege('anon', 'public._final07_acl_fixture_v1()', 'EXECUTE'),
  'fixture: anon has EXECUTE after Lovable-style grant'
);

REVOKE EXECUTE ON FUNCTION public._final07_acl_fixture_v1() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._final07_acl_fixture_v1() TO service_role;

SELECT ok(
  NOT has_function_privilege('anon', 'public._final07_acl_fixture_v1()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public._final07_acl_fixture_v1()', 'EXECUTE')
  AND has_function_privilege('service_role', 'public._final07_acl_fixture_v1()', 'EXECUTE'),
  'remediation removes anon/authenticated while preserving service_role'
);

DROP FUNCTION public._final07_acl_fixture_v1();

SELECT * FROM finish();
ROLLBACK;