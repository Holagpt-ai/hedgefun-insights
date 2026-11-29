-- Lovable security report (2026-11-26): revoke excessive TRUNCATE on shared/read tables for anon + authenticated.
-- Narrow scope only — does not alter RLS policies or unrelated CRUD grants. Independently authorizable from Calendar V4.

REVOKE TRUNCATE ON TABLE public.affiliate_applications FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.after_hours_feed_state FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.after_hours_mover_results FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.catalyst_events FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.contact_submissions FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.day_trade_qualification_events FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.day_trade_qualification_state FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.earnings_calendar FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.etfs FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.game_config FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.game_leaderboard FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.game_seasons FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.ipo_list FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.market_indexes FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.market_movers FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.market_news FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.newsletter_subscribers FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.radar_v22_board FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.radar_v22_candidates FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.radar_v22_carryover_snapshot FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.radar_v22_closed_snapshot FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.radar_v22_events FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.radar_v22_feed_state FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.scanner_intelligence_alerts FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.screener_feed_state FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.screener_results FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.stocks FROM anon, authenticated;
REVOKE TRUNCATE ON TABLE public.ticker_search FROM anon, authenticated;
