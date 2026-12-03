-- Batch G.1: revoke excessive TRUNCATE on private/account tables (Lovable 2026-12-03 interim acceptance).
-- Does NOT repeat 20261128180000 (28 shared/market tables). Forward-only.
-- Pre-apply (expected): anon/authenticated effective TRUNCATE on listed tables per Lovable inventory.
-- Post-apply (expected): 0 effective TRUNCATE for anon/authenticated on all 43 tables (PUBLIC revoke closes inherited grants).
-- service_role TRUNCATE unchanged where already granted for operational jobs.
-- Rollback (owner-only, not automated): re-GRANT TRUNCATE only on tables where a documented operational job requires it;
--   default is leave revocations in place.

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['ai_conversation_sessions', 'ai_conversations', 'ai_messages', 'ai_user_memory', 'catalyst_user_state', 'chatbot_sessions', 'daily_brief_generation_state', 'daily_briefs', 'game_portfolios', 'game_positions', 'game_season_invite_codes', 'game_season_results', 'game_trades', 'journal_accounts', 'journal_executions', 'journal_goals', 'journal_import_jobs', 'journal_imports', 'journal_notes', 'journal_notebooks', 'journal_sessions', 'journal_tag_assignments', 'journal_tags', 'journal_trader_profiles', 'journal_trades', 'late_session_continuation_handoffs', 'profiles', 'scanner_intelligence_alert_user_state', 'subscribers', 'subscriptions', 'trade_tag_assignments', 'trade_tags', 'trades', 'user_price_alert_triggers', 'user_price_alerts', 'user_roles', 'watchlist_alerts_v2', 'watchlist_analysis_history', 'watchlist_analysis_requests', 'watchlist_analysis_runs', 'watchlist_analysis_v2', 'watchlist_rvol_baseline', 'watchlists']
  LOOP
    IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
      EXECUTE format(
        'REVOKE TRUNCATE ON TABLE public.%I FROM PUBLIC, anon, authenticated',
        t
      );
    END IF;
  END LOOP;
END;
$$;
