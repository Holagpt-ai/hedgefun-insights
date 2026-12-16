-- Run only against an isolated test database after applying the prepared migration.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;
SELECT no_plan();
SELECT ok(NOT has_function_privilege('anon', 'public.reserve_homepage_ai_budget_v1(uuid,integer,boolean,integer)', 'EXECUTE'), 'anon cannot reserve');
SELECT ok(NOT has_function_privilege('authenticated', 'public.reserve_homepage_ai_budget_v1(uuid,integer,boolean,integer)', 'EXECUTE'), 'authenticated cannot reserve');
SELECT ok(has_function_privilege('service_role', 'public.reserve_homepage_ai_budget_v1(uuid,integer,boolean,integer)', 'EXECUTE'), 'service role can reserve');
SELECT ok(NOT has_table_privilege('anon', 'public.homepage_ai_budget_v1', 'SELECT'), 'anon cannot read budgets');
SELECT ok(NOT has_table_privilege('authenticated', 'public.homepage_ai_budget_v1', 'INSERT'), 'authenticated cannot write budgets');
SELECT is((public.reserve_homepage_ai_budget_v1(NULL, 5, false, 0)->>'reason'), 'invalid', 'null identity fails closed');
-- The following state changes are transaction-local and require an isolated test database.
DELETE FROM public.homepage_ai_budget_v1;
SELECT is((public.reserve_homepage_ai_budget_v1('00000000-0000-0000-0000-000000000001', 5, true, 5)->>'allowed'), 'true', 'first reservation allowed');
SELECT is((public.reserve_homepage_ai_budget_v1('00000000-0000-0000-0000-000000000001', 5, true, 5)->>'deep_allowed'), 'true', 'deep reservation allowed');
SELECT is((public.reserve_homepage_ai_budget_v1('00000000-0000-0000-0000-000000000001', 5, true, 5)->>'allowed'), 'true', 'third reservation allowed');
SELECT is((public.reserve_homepage_ai_budget_v1('00000000-0000-0000-0000-000000000001', 5, false, 0)->>'reason'), 'minute', 'minute cap enforced');
UPDATE public.homepage_ai_budget_v1 SET minute_bucket = 0 WHERE scope = 'user:00000000-0000-0000-0000-000000000001';
SELECT is((public.reserve_homepage_ai_budget_v1('00000000-0000-0000-0000-000000000001', 5, true, 5)->>'allowed'), 'true', 'new minute allowed');
SELECT is((public.reserve_homepage_ai_budget_v1('00000000-0000-0000-0000-000000000001', 5, true, 5)->>'allowed'), 'true', 'fifth daily request allowed');
SELECT is((public.reserve_homepage_ai_budget_v1('00000000-0000-0000-0000-000000000001', 5, true, 5)->>'reason'), 'daily', 'daily cap enforced');
UPDATE public.homepage_ai_budget_v1 SET request_count = 100 WHERE scope = 'global';
SELECT is((public.reserve_homepage_ai_budget_v1('00000000-0000-0000-0000-000000000002', 5, false, 0)->>'reason'), 'global', 'global cap enforced');
SELECT finish();
ROLLBACK;
