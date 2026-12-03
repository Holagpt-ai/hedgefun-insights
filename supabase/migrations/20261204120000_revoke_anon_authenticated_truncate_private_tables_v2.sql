-- Batch G.1: revoke excessive TRUNCATE on private/account tables (Lovable 2026-12-03 interim acceptance).
-- Does NOT repeat 20261128180000 (28 shared/market tables). Forward-only.
-- Pre-apply (expected): anon/authenticated effective TRUNCATE on listed tables per Lovable inventory.
-- Post-apply (expected): 0 effective TRUNCATE for anon/authenticated on all 43 tables.
-- service_role TRUNCATE unchanged where already granted for operational jobs.
-- Rollback (owner-only, not automated): re-GRANT TRUNCATE only on tables where a documented operational job requires it;
--   default is leave revocations in place.

REVOKE TRUNCATE ON TABLE public.ai_conversation_sessions FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.ai_conversations FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.ai_messages FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.ai_user_memory FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.catalyst_user_state FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.chatbot_sessions FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.daily_brief_generation_state FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.daily_briefs FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.game_portfolios FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.game_positions FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.game_season_invite_codes FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.game_season_results FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.game_trades FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.journal_accounts FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.journal_executions FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.journal_goals FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.journal_import_jobs FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.journal_imports FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.journal_notes FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.journal_notebooks FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.journal_sessions FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.journal_tag_assignments FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.journal_tags FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.journal_trader_profiles FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.journal_trades FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.late_session_continuation_handoffs FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.profiles FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.scanner_intelligence_alert_user_state FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.subscribers FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.subscriptions FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.trade_tag_assignments FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.trade_tags FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.trades FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.user_price_alert_triggers FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.user_price_alerts FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.user_roles FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.watchlist_alerts_v2 FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.watchlist_analysis_history FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.watchlist_analysis_requests FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.watchlist_analysis_runs FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.watchlist_analysis_v2 FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.watchlist_rvol_baseline FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.watchlists FROM anon, authenticated;
