BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT no_plan(19);

-- Policy removed (RLS alone must not re-open intake).
SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND p.tablename = 'newsletter_subscribers'
      AND p.policyname = 'Allow anonymous insert'
      AND p.cmd = 'INSERT'
  ),
  'Allow anonymous insert policy dropped on newsletter_subscribers'
);

-- Catalog INSERT matrix
SELECT ok(
  NOT has_table_privilege('anon', 'public.newsletter_subscribers', 'INSERT'),
  'anon: INSERT denied on newsletter_subscribers (catalog)'
);

SELECT ok(
  NOT has_table_privilege('authenticated', 'public.newsletter_subscribers', 'INSERT'),
  'authenticated: INSERT denied on newsletter_subscribers (catalog)'
);

SELECT ok(
  has_table_privilege('service_role', 'public.newsletter_subscribers', 'INSERT'),
  'service_role: INSERT permitted on newsletter_subscribers (catalog)'
);

SELECT ok(
  has_table_privilege('service_role', 'public.newsletter_subscribers', 'UPDATE'),
  'service_role: UPDATE permitted (newsletter-manage / welcome / unsubscribe)'
);

SELECT ok(
  has_table_privilege('service_role', 'public.newsletter_subscribers', 'SELECT'),
  'service_role: SELECT permitted (dispatch + Edge reads)'
);

-- No column-level INSERT grants for visitors (inherits table matrix).
SELECT is(
  (
    SELECT count(*)::integer
    FROM information_schema.column_privileges cp
    WHERE cp.table_schema = 'public'
      AND cp.table_name = 'newsletter_subscribers'
      AND cp.privilege_type = 'INSERT'
      AND cp.grantee IN ('anon', 'authenticated', 'PUBLIC')
  ),
  0,
  'no column-level INSERT grants for anon/authenticated/PUBLIC on newsletter_subscribers'
);

-- Subscriber privacy: public SELECT still denied (admin policy only).
SELECT ok(
  NOT has_table_privilege('anon', 'public.newsletter_subscribers', 'SELECT'),
  'anon SELECT denied on newsletter_subscribers'
);

SELECT ok(
  NOT has_table_privilege('authenticated', 'public.newsletter_subscribers', 'SELECT'),
  'authenticated SELECT denied without admin policy path (catalog)'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND p.tablename = 'newsletter_subscribers'
      AND p.policyname = 'Admins can read newsletter subscribers'
      AND p.cmd = 'SELECT'
  ),
  'admin SELECT policy retained on newsletter_subscribers'
);

-- TRUNCATE remediation from 20261128180000 unchanged.
SELECT ok(
  NOT has_table_privilege('anon', 'public.newsletter_subscribers', 'TRUNCATE'),
  'anon TRUNCATE denied on newsletter_subscribers'
);

SELECT ok(
  NOT has_table_privilege('authenticated', 'public.newsletter_subscribers', 'TRUNCATE'),
  'authenticated TRUNCATE denied on newsletter_subscribers'
);

-- Other intake INSERT policies preserved (deferred hardening stays separate).
SELECT is(
  (
    SELECT count(*)::integer
    FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND p.cmd = 'INSERT'
      AND p.tablename IN ('affiliate_applications', 'contact_submissions')
  ),
  2,
  'affiliate and contact anonymous INSERT policies still present'
);

-- Dispatch RPCs remain service_role-only (no visitor consent bypass via RPC).
SELECT ok(
  has_function_privilege(
    'service_role',
    'public.newsletter_list_dispatch_candidates_v1(text, integer)',
    'EXECUTE'
  ),
  'service_role may execute newsletter_list_dispatch_candidates_v1'
);

SELECT ok(
  NOT has_function_privilege(
    'anon',
    'public.newsletter_list_dispatch_candidates_v1(text, integer)',
    'EXECUTE'
  ),
  'anon may not execute newsletter_list_dispatch_candidates_v1'
);

SELECT ok(
  NOT has_function_privilege(
    'authenticated',
    'public.newsletter_list_dispatch_candidates_v1(text, integer)',
    'EXECUTE'
  ),
  'authenticated may not execute newsletter_list_dispatch_candidates_v1'
);

-- Service-role controlled signup path remains writable (isolated row, rolled back).
CREATE TEMP TABLE batch32c_signup_probe (outcome text NOT NULL);

DO $$
BEGIN
  SET LOCAL role service_role;
  INSERT INTO public.newsletter_subscribers (email, source, consent_at, consent_version)
  VALUES (
    'batch32c-probe-' || gen_random_uuid()::text || '@example.test',
    'pgtap_probe',
    now(),
    'market-bullets-v1'
  );
  INSERT INTO batch32c_signup_probe (outcome) VALUES ('insert_ok');
EXCEPTION
  WHEN OTHERS THEN
    INSERT INTO batch32c_signup_probe (outcome) VALUES ('insert_failed:' || SQLERRM);
END;
$$;

SELECT is(
  (SELECT outcome FROM batch32c_signup_probe LIMIT 1),
  'insert_ok',
  'service_role INSERT into newsletter_subscribers succeeds (controlled path)'
);

-- Visitor forged consent metadata blocked at privilege layer.
SELECT throws_ok(
  $anon_forge$
    SET LOCAL role anon;
    INSERT INTO public.newsletter_subscribers (
      email, source, consent_at, consent_version
    ) VALUES (
      'forged@example.test',
      'direct_table',
      now(),
      'forged-consent'
    );
  $anon_forge$,
  '42501',
  NULL,
  'anon direct INSERT with forged consent metadata denied'
);

SELECT throws_ok(
  $auth_forge$
    SET LOCAL role authenticated;
    INSERT INTO public.newsletter_subscribers (
      email, source, consent_at, consent_version
    ) VALUES (
      'forged-auth@example.test',
      'direct_table',
      now(),
      'forged-consent'
    );
  $auth_forge$,
  '42501',
  NULL,
  'authenticated direct INSERT with forged consent metadata denied'
);

SELECT * FROM finish();
ROLLBACK;