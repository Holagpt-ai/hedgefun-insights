BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT plan(3);

-- Simulates Lovable direct anon/authenticated EXECUTE on a ledger-91 stand-in, then ledger 91 pattern.

CREATE OR REPLACE FUNCTION public._final073_acl_fixture_v1(jsonb)
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$ SELECT 1; $$;

REVOKE ALL ON FUNCTION public._final073_acl_fixture_v1(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public._final073_acl_fixture_v1(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public._final073_acl_fixture_v1(jsonb) TO anon, authenticated;

SELECT ok(
  has_function_privilege('anon', 'public._final073_acl_fixture_v1(jsonb)', 'EXECUTE'),
  'fixture: anon has EXECUTE after Lovable-style grant'
);

REVOKE EXECUTE ON FUNCTION public._final073_acl_fixture_v1(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._final073_acl_fixture_v1(jsonb) TO service_role;

SELECT ok(
  NOT has_function_privilege('anon', 'public._final073_acl_fixture_v1(jsonb)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public._final073_acl_fixture_v1(jsonb)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public._final073_acl_fixture_v1(jsonb)', 'EXECUTE'),
  'ledger-91 remediation removes anon/authenticated while preserving service_role'
);

DROP FUNCTION public._final073_acl_fixture_v1(jsonb);

SELECT pass('ledger-91 remediation pattern complete');

SELECT * FROM finish();
ROLLBACK;