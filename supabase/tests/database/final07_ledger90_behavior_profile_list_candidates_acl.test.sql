BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT plan(3);

SELECT ok(
  NOT has_function_privilege(
    'anon',
    'public.behavior_profile_list_candidates_v1(uuid, integer)',
    'EXECUTE'
  ),
  'ledger 90: anon cannot EXECUTE behavior_profile_list_candidates_v1'
);

SELECT ok(
  NOT has_function_privilege(
    'authenticated',
    'public.behavior_profile_list_candidates_v1(uuid, integer)',
    'EXECUTE'
  ),
  'ledger 90: authenticated cannot EXECUTE behavior_profile_list_candidates_v1'
);

SELECT ok(
  has_function_privilege(
    'service_role',
    'public.behavior_profile_list_candidates_v1(uuid, integer)',
    'EXECUTE'
  ),
  'ledger 90: service_role can EXECUTE behavior_profile_list_candidates_v1'
);

SELECT * FROM finish();
ROLLBACK;