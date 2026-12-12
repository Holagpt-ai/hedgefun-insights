BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT no_plan();

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'apply_payment_provider_event_v1'
  ),
  'apply_payment_provider_event_v1 exists after R08 migration'
);

SELECT ok(
  NOT has_function_privilege(
    'anon',
    'public.apply_payment_provider_event_v1(jsonb)',
    'EXECUTE'
  ),
  'anon cannot EXECUTE apply_payment_provider_event_v1'
);

SELECT ok(
  NOT has_function_privilege(
    'authenticated',
    'public.apply_payment_provider_event_v1(jsonb)',
    'EXECUTE'
  ),
  'authenticated cannot EXECUTE apply_payment_provider_event_v1'
);

SELECT ok(
  has_function_privilege(
    'service_role',
    'public.apply_payment_provider_event_v1(jsonb)',
    'EXECUTE'
  ),
  'service_role can EXECUTE apply_payment_provider_event_v1'
);

SELECT ok(
  NOT has_table_privilege('authenticated', 'public.payment_provider_events', 'SELECT'),
  'authenticated cannot SELECT payment_provider_events'
);

SELECT ok(
  NOT has_table_privilege('anon', 'public.payment_provider_events', 'INSERT'),
  'anon cannot INSERT payment_provider_events'
);

SELECT finish();
ROLLBACK;