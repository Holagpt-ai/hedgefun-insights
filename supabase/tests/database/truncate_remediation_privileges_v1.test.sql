BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT no_plan();

-- 28 tables from Lovable 2026-11-26 report (TRUNCATE remediation scope).
CREATE TEMP TABLE truncate_remediation_scope (tab text primary key);
INSERT INTO truncate_remediation_scope (tab) VALUES
  ('affiliate_applications'),
  ('after_hours_feed_state'),
  ('after_hours_mover_results'),
  ('catalyst_events'),
  ('contact_submissions'),
  ('day_trade_qualification_events'),
  ('day_trade_qualification_state'),
  ('earnings_calendar'),
  ('etfs'),
  ('game_config'),
  ('game_leaderboard'),
  ('game_seasons'),
  ('ipo_list'),
  ('market_indexes'),
  ('market_movers'),
  ('market_news'),
  ('newsletter_subscribers'),
  ('radar_v22_board'),
  ('radar_v22_candidates'),
  ('radar_v22_carryover_snapshot'),
  ('radar_v22_closed_snapshot'),
  ('radar_v22_events'),
  ('radar_v22_feed_state'),
  ('scanner_intelligence_alerts'),
  ('screener_feed_state'),
  ('screener_results'),
  ('stocks'),
  ('ticker_search');

SELECT is(
  (SELECT count(*)::integer FROM truncate_remediation_scope),
  28,
  'remediation scope lists exactly 28 tables'
);

-- 28 × anon = 28 TRUNCATE denials
SELECT is(
  (
    SELECT count(*)::integer
    FROM truncate_remediation_scope s
    WHERE has_table_privilege(
      'anon',
      format('public.%I', s.tab),
      'TRUNCATE'
    )
  ),
  0,
  'anon: effective TRUNCATE denied on all 28 tables (catalog)'
);

-- 28 × authenticated = 28 TRUNCATE denials (56 combinations total)
SELECT is(
  (
    SELECT count(*)::integer
    FROM truncate_remediation_scope s
    WHERE has_table_privilege(
      'authenticated',
      format('public.%I', s.tab),
      'TRUNCATE'
    )
  ),
  0,
  'authenticated: effective TRUNCATE denied on all 28 tables (catalog)'
);

-- Intentional shared reads preserved (TRUNCATE-only migration must not touch SELECT)
SELECT ok(
  has_table_privilege('anon', 'public.stocks', 'SELECT'),
  'anon SELECT on stocks preserved'
);

SELECT ok(
  has_table_privilege('authenticated', 'public.market_movers', 'SELECT'),
  'authenticated SELECT on market_movers preserved'
);

-- Authenticated Catalyst direct read preserved; guest table SELECT denied (calendar boundary)
SELECT ok(
  has_table_privilege('authenticated', 'public.catalyst_events', 'SELECT'),
  'authenticated direct SELECT on catalyst_events preserved'
);

SELECT ok(
  NOT has_table_privilege('anon', 'public.catalyst_events', 'SELECT'),
  'anon direct SELECT on catalyst_events denied'
);

-- Three INSERT RLS policies (intake) must remain defined (not deduplicated by TRUNCATE fix)
SELECT is(
  (
    SELECT count(*)::integer
    FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND p.cmd = 'INSERT'
      AND p.tablename IN (
        'affiliate_applications',
        'newsletter_subscribers',
        'contact_submissions'
      )
  ),
  3,
  'three anonymous intake INSERT policies still present'
);

SELECT * FROM finish();
ROLLBACK;