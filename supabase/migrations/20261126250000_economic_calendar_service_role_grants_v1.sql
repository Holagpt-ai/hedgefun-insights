-- Catalyst Calendar V4 — idempotent privilege reassertion (Lovable apply only).
-- Creation migrations 20261126180000 / 20261126230000 already establish the contract.
-- This file remains for environments that applied pre-recovery DDL without service_role grants.

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.economic_events FROM anon, authenticated;
GRANT SELECT ON public.economic_events TO anon, authenticated;
REVOKE DELETE, TRUNCATE ON public.economic_events FROM service_role;
GRANT SELECT, INSERT, UPDATE ON public.economic_events TO service_role;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.economic_sync_status FROM anon, authenticated;
GRANT SELECT ON public.economic_sync_status TO anon, authenticated;
REVOKE DELETE, TRUNCATE ON public.economic_sync_status FROM service_role;
GRANT SELECT, INSERT, UPDATE ON public.economic_sync_status TO service_role;

COMMENT ON TABLE public.economic_events IS
  'US and global macro releases for Catalyst Calendar V4 (provider-synced; no fabricated values). '
  'service_role: SELECT/INSERT/UPDATE for Edge sync; anon/authenticated: SELECT only via RLS.';

COMMENT ON TABLE public.economic_sync_status IS
  'Singleton row describing last authorized economic calendar sync (coverage — not a substitute for release data). '
  'service_role: SELECT/INSERT/UPDATE for Edge sync; anon/authenticated: SELECT only via RLS.';