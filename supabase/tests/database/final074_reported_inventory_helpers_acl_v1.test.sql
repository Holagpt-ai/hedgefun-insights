BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT plan(6);

-- Intentionally public calendar (preserve visitor + authenticated EXECUTE).

SELECT ok(
  has_function_privilege(
    'anon',
    'public.public_catalyst_calendar_range_v1(date, date, integer, integer)',
    'EXECUTE'
  ),
  'public_catalyst_calendar_range_v1: anon may EXECUTE (intentional public read)'
);

SELECT ok(
  has_function_privilege(
    'authenticated',
    'public.public_catalyst_calendar_range_v1(date, date, integer, integer)',
    'EXECUTE'
  ),
  'public_catalyst_calendar_range_v1: authenticated may EXECUTE'
);

-- has_role: RLS policy helper (SECURITY DEFINER). Direct PostgREST exposure is not required;
-- authenticated EXECUTE supports policy evaluation. No corrective migration in FINAL-07.4.

SELECT ok(
  has_function_privilege('authenticated', 'public.has_role(uuid, public.app_role)', 'EXECUTE'),
  'has_role: authenticated EXECUTE present (RLS helper contract)'
);

-- Trigger functions: bound to table triggers; not treated as visitor RPC surface in FINAL-07.4.

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_trigger t
    JOIN pg_proc p ON p.oid = t.tgfoid
    WHERE p.proname = 'archive_radar_carryover_snapshot'
      AND NOT t.tgisinternal
  ),
  'archive_radar_carryover_snapshot is trigger-bound'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'trigger_watchlist_analysis'
      AND p.prorettype = 'trigger'::regtype
  ),
  'trigger_watchlist_analysis exists as TRIGGER-returning function'
);

SELECT pass('inventory helper/trigger classification regression complete');

SELECT * FROM finish();
ROLLBACK;