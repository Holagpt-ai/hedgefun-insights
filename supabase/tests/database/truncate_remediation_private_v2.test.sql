BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT no_plan();

CREATE TEMP TABLE truncate_v2_scope (tab text primary key);
INSERT INTO truncate_v2_scope (tab) VALUES
  ('ai_conversation_sessions'),
  ('ai_conversations'),
  ('ai_messages'),
  ('ai_user_memory'),
  ('catalyst_user_state'),
  ('chatbot_sessions'),
  ('daily_brief_generation_state'),
  ('daily_briefs'),
  ('game_portfolios'),
  ('game_positions'),
  ('game_season_invite_codes'),
  ('game_season_results'),
  ('game_trades'),
  ('journal_accounts'),
  ('journal_executions'),
  ('journal_goals'),
  ('journal_import_jobs'),
  ('journal_imports'),
  ('journal_notes'),
  ('journal_notebooks'),
  ('journal_sessions'),
  ('journal_tag_assignments'),
  ('journal_tags'),
  ('journal_trader_profiles'),
  ('journal_trades'),
  ('late_session_continuation_handoffs'),
  ('profiles'),
  ('scanner_intelligence_alert_user_state'),
  ('subscribers'),
  ('subscriptions'),
  ('trade_tag_assignments'),
  ('trade_tags'),
  ('trades'),
  ('user_price_alert_triggers'),
  ('user_price_alerts'),
  ('user_roles'),
  ('watchlist_alerts_v2'),
  ('watchlist_analysis_history'),
  ('watchlist_analysis_requests'),
  ('watchlist_analysis_runs'),
  ('watchlist_analysis_v2'),
  ('watchlist_rvol_baseline'),
  ('watchlists');

SELECT is(
  (SELECT count(*)::integer FROM truncate_v2_scope),
  43,
  'v2 remediation scope lists exactly 43 manifest tables'
);

DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT s.tab
    FROM truncate_v2_scope s
    WHERE to_regclass(format('public.%I', s.tab)) IS NULL
  LOOP
    PERFORM diag(format('v2 manifest table absent from catalog: %s', r.tab));
  END LOOP;
END $$;

SELECT ok(
  COALESCE(current_setting('stocksist.truncate_v2_lean_ok', true), '') = 'on'
    OR (
      SELECT count(*)::integer
      FROM truncate_v2_scope s
      WHERE to_regclass(format('public.%I', s.tab)) IS NULL
    ) = 0,
  'production acceptance: all 43 v2 manifest tables present (or stocksist.truncate_v2_lean_ok=on)'
);

SELECT ok(
  COALESCE(
    (
      SELECT NOT bool_or(has_table_privilege('anon', format('public.%I', s.tab), 'TRUNCATE'))
      FROM truncate_v2_scope s
      WHERE to_regclass(format('public.%I', s.tab)) IS NOT NULL
    ),
    true
  ),
  'fail-closed: anon effective TRUNCATE denied on every present v2 manifest table'
);

SELECT ok(
  COALESCE(
    (
      SELECT NOT bool_or(has_table_privilege('authenticated', format('public.%I', s.tab), 'TRUNCATE'))
      FROM truncate_v2_scope s
      WHERE to_regclass(format('public.%I', s.tab)) IS NOT NULL
    ),
    true
  ),
  'fail-closed: authenticated effective TRUNCATE denied on every present v2 manifest table'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM truncate_v2_scope s
    WHERE to_regclass(format('public.%I', s.tab)) IS NOT NULL
      AND has_table_privilege('anon', format('public.%I', s.tab), 'TRUNCATE')
  ),
  0,
  'anon: zero catalog TRUNCATE grants on present v2 tables (includes PUBLIC inheritance)'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM truncate_v2_scope s
    WHERE to_regclass(format('public.%I', s.tab)) IS NOT NULL
      AND has_table_privilege('authenticated', format('public.%I', s.tab), 'TRUNCATE')
  ),
  0,
  'authenticated: zero catalog TRUNCATE grants on present v2 tables (includes PUBLIC inheritance)'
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
