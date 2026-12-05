BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT no_plan();

SELECT ok(
  (
    SELECT COUNT(*) = 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'newsletter_subscribers'
      AND column_name = 'unsubscribed_at'
  ),
  'newsletter_subscribers.unsubscribed_at exists (FINAL-05 prerequisite)'
);

-- service_role-only FINAL-07 RPCs (after ledger 89 / canonical 20261205231500)

SELECT ok(
  NOT has_function_privilege(
    'anon',
    'public.behavior_profile_list_stale_v1(uuid, integer, timestamptz, boolean)',
    'EXECUTE'
  ),
  'anon cannot EXECUTE behavior_profile_list_stale_v1'
);

SELECT ok(
  NOT has_function_privilege(
    'authenticated',
    'public.behavior_profile_list_stale_v1(uuid, integer, timestamptz, boolean)',
    'EXECUTE'
  ),
  'authenticated cannot EXECUTE behavior_profile_list_stale_v1'
);

SELECT ok(
  has_function_privilege(
    'service_role',
    'public.behavior_profile_list_stale_v1(uuid, integer, timestamptz, boolean)',
    'EXECUTE'
  ),
  'service_role can EXECUTE behavior_profile_list_stale_v1'
);

SELECT ok(
  NOT has_function_privilege(
    'anon',
    'public.newsletter_list_dispatch_candidates_v1(text, integer)',
    'EXECUTE'
  ),
  'anon cannot EXECUTE newsletter_list_dispatch_candidates_v1'
);

SELECT ok(
  NOT has_function_privilege(
    'authenticated',
    'public.newsletter_try_claim_delivery_v1(uuid, text, text, uuid)',
    'EXECUTE'
  ),
  'authenticated cannot EXECUTE newsletter_try_claim_delivery_v1'
);

SELECT ok(
  NOT has_function_privilege(
    'anon',
    'public.penny_continuation_handoff_upsert_v1(jsonb)',
    'EXECUTE'
  ),
  'anon cannot EXECUTE penny continuation upsert'
);

SELECT ok(
  has_function_privilege(
    'authenticated',
    'public.penny_continuation_handoff_list_active_v1(date, jsonb)',
    'EXECUTE'
  ),
  'authenticated can EXECUTE penny continuation list_active'
);

SELECT ok(
  NOT has_function_privilege(
    'anon',
    'public.penny_continuation_handoff_list_active_v1(date, jsonb)',
    'EXECUTE'
  ),
  'anon cannot EXECUTE penny continuation list_active'
);

SELECT * FROM finish();
ROLLBACK;