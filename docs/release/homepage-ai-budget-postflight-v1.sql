-- Read-only postflight. Run in the managed SQL console after the authorized migration.
-- Every row must return pass = true. No budget reservations are made.
WITH objects AS (
  SELECT to_regclass('public.homepage_ai_budget_v1') AS tbl,
    to_regprocedure('public.reserve_homepage_ai_budget_v1(uuid,integer,boolean,integer)') AS rpc
)
SELECT 'table exists' AS check_name, tbl IS NOT NULL AS pass FROM objects
UNION ALL
SELECT 'table RLS enabled', COALESCE((SELECT relrowsecurity FROM pg_class WHERE oid = tbl), false) FROM objects
UNION ALL
SELECT 'RPC security definer', COALESCE((SELECT prosecdef FROM pg_proc WHERE oid = rpc), false) FROM objects
UNION ALL
SELECT 'RPC fixed search path', COALESCE((SELECT proconfig @> ARRAY['search_path=pg_catalog, public'] FROM pg_proc WHERE oid = rpc), false) FROM objects
UNION ALL
SELECT 'anon cannot execute RPC', CASE WHEN rpc IS NULL THEN false ELSE NOT has_function_privilege('anon', rpc, 'EXECUTE') END FROM objects
UNION ALL
SELECT 'authenticated cannot execute RPC', CASE WHEN rpc IS NULL THEN false ELSE NOT has_function_privilege('authenticated', rpc, 'EXECUTE') END FROM objects
UNION ALL
SELECT 'service role can execute RPC', CASE WHEN rpc IS NULL THEN false ELSE has_function_privilege('service_role', rpc, 'EXECUTE') END FROM objects
UNION ALL
SELECT 'anon has no table privileges', CASE WHEN tbl IS NULL THEN false ELSE NOT has_table_privilege('anon', tbl, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') END FROM objects
UNION ALL
SELECT 'authenticated has no table privileges', CASE WHEN tbl IS NULL THEN false ELSE NOT has_table_privilege('authenticated', tbl, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') END FROM objects;
