BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT no_plan();

CREATE TEMP TABLE truncate_v2_scope (tab text primary key);
INSERT INTO truncate_v2_scope (tab) VALUES
  ('profiles'),
  ('user_roles'),
  ('subscriptions'),
  ('trades'),
  ('watchlists'),
  ('journal_trades'),
  ('journal_accounts'),
  ('catalyst_user_state');

SELECT is(
  (SELECT count(*)::integer FROM truncate_v2_scope),
  8,
  'spot-check scope sample size'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM truncate_v2_scope s
    WHERE has_table_privilege('anon', format('public.%I', s.tab), 'TRUNCATE')
  ),
  0,
  'anon: TRUNCATE denied on v2 spot-check tables'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM truncate_v2_scope s
    WHERE has_table_privilege('authenticated', format('public.%I', s.tab), 'TRUNCATE')
  ),
  0,
  'authenticated: TRUNCATE denied on v2 spot-check tables'
);

SELECT ok(
  has_table_privilege('authenticated', 'public.profiles', 'SELECT'),
  'authenticated SELECT on profiles preserved'
);

SELECT ok(
  has_table_privilege('service_role', 'public.profiles', 'SELECT'),
  'service_role SELECT on profiles preserved'
);

SELECT finish();
ROLLBACK;