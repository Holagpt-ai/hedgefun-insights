-- Catalyst Calendar V4 — forward-only effective privilege correction (Lovable apply only).
-- Required when steps 20261126180000 / 20261126230000 were applied under a pre-recovery checksum
-- (RLS-before-GRANT, incomplete revokes). Re-running edited creation files will NOT occur automatically.
-- Idempotent: safe on greenfield that already received in-file grants from current creation SQL.

DO $economic_calendar_privileges$
DECLARE
  v_pg17 boolean := current_setting('server_version_num')::integer >= 170000;
BEGIN
  -- economic_events
  REVOKE ALL ON TABLE public.economic_events FROM PUBLIC;
  REVOKE ALL ON TABLE public.economic_events FROM anon, authenticated;
  GRANT SELECT ON TABLE public.economic_events TO anon, authenticated;
  REVOKE ALL ON TABLE public.economic_events FROM service_role;
  GRANT SELECT, INSERT, UPDATE ON TABLE public.economic_events TO service_role;
  REVOKE REFERENCES, TRIGGER ON TABLE public.economic_events FROM anon, authenticated, service_role;
  IF v_pg17 THEN
    REVOKE MAINTAIN ON TABLE public.economic_events FROM anon, authenticated, service_role;
  END IF;

  -- economic_sync_status
  REVOKE ALL ON TABLE public.economic_sync_status FROM PUBLIC;
  REVOKE ALL ON TABLE public.economic_sync_status FROM anon, authenticated;
  GRANT SELECT ON TABLE public.economic_sync_status TO anon, authenticated;
  REVOKE ALL ON TABLE public.economic_sync_status FROM service_role;
  GRANT SELECT, INSERT, UPDATE ON TABLE public.economic_sync_status TO service_role;
  REVOKE REFERENCES, TRIGGER ON TABLE public.economic_sync_status FROM anon, authenticated, service_role;
  IF v_pg17 THEN
    REVOKE MAINTAIN ON TABLE public.economic_sync_status FROM anon, authenticated, service_role;
  END IF;
END;
$economic_calendar_privileges$;

COMMENT ON TABLE public.economic_events IS
  'US and global macro releases for Catalyst Calendar V4 (provider-synced; no fabricated values). '
  'service_role: SELECT/INSERT/UPDATE for Edge sync; anon/authenticated: SELECT only via RLS.';

COMMENT ON TABLE public.economic_sync_status IS
  'Singleton row describing last authorized economic calendar sync (coverage — not a substitute for release data). '
  'service_role: SELECT/INSERT/UPDATE for Edge sync; anon/authenticated: SELECT only via RLS.';
