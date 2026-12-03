/**
 * Lovable interim acceptance (2026-12-03): 43 tables outside the Nov 28
 * `20261128180000` hardening inventory still exposing TRUNCATE to anon/authenticated.
 * Source manifest for migration `20261204120000_revoke_anon_authenticated_truncate_private_tables_v2.sql`.
 */
export const TRUNCATE_REMEDIATION_V1_TABLE_COUNT = 28;

export const TRUNCATE_REMEDIATION_V2_TABLES = [
  "ai_conversation_sessions",
  "ai_conversations",
  "ai_messages",
  "ai_user_memory",
  "catalyst_user_state",
  "chatbot_sessions",
  "daily_brief_generation_state",
  "daily_briefs",
  "game_portfolios",
  "game_positions",
  "game_season_invite_codes",
  "game_season_results",
  "game_trades",
  "journal_accounts",
  "journal_executions",
  "journal_goals",
  "journal_import_jobs",
  "journal_imports",
  "journal_notes",
  "journal_notebooks",
  "journal_sessions",
  "journal_tag_assignments",
  "journal_tags",
  "journal_trader_profiles",
  "journal_trades",
  "late_session_continuation_handoffs",
  "profiles",
  "scanner_intelligence_alert_user_state",
  "subscribers",
  "subscriptions",
  "trade_tag_assignments",
  "trade_tags",
  "trades",
  "user_price_alert_triggers",
  "user_price_alerts",
  "user_roles",
  "watchlist_alerts_v2",
  "watchlist_analysis_history",
  "watchlist_analysis_requests",
  "watchlist_analysis_runs",
  "watchlist_analysis_v2",
  "watchlist_rvol_baseline",
  "watchlists",
] as const;

export const TRUNCATE_REMEDIATION_V2_TABLE_COUNT = TRUNCATE_REMEDIATION_V2_TABLES.length;