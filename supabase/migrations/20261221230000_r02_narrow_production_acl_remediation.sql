-- R02 catalog-confirmed grants only. RLS and ordinary table access remain intact.
REVOKE TRUNCATE ON TABLE
  public.agentic_seo_log,
  public.ai_daily_briefings,
  public.ai_daily_logs,
  public.corporate_events,
  public.episode_intraday_reconstruction,
  public.event_reaction_links,
  public.forward_outcomes,
  public.market_behavior_episodes,
  public.radar_v22_archive,
  public.radar_v22_lease,
  public.screener_sync_generation_jobs,
  public.securities,
  public.security_backfill_jobs,
  public.security_behavior_profiles,
  public.security_daily_history,
  public.security_episode_events,
  public.security_reference_identifiers,
  public.security_symbol_history,
  public.watchlist_ai_alerts,
  public.watchlist_ai_analysis
FROM PUBLIC, anon, authenticated;

-- These routines are invoked by existing triggers. App roles do not need direct EXECUTE.
REVOKE EXECUTE ON FUNCTION
  public.archive_radar_carryover_snapshot(),
  public.trigger_watchlist_analysis()
FROM PUBLIC, anon, authenticated;
