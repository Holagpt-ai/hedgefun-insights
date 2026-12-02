-- LOCAL / CI ONLY: Repairs the committed supabase/migrations chain on disposable Postgres.
-- Production already has these tables (Lovable/Drizzle); IF NOT EXISTS is a safe no-op if ever
-- applied, but this file is NOT part of required production rollout and must not alter live RLS.
-- Enables `supabase db start` without the ephemeral Journal disposable stub (20260611180000_*).

CREATE TABLE IF NOT EXISTS public.daily_briefs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brief_type text,
  brief_date date,
  content text,
  generated_at timestamptz,
  market_snapshot jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.daily_briefs ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.screener_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tab_id text,
  symbol text,
  volume numeric,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.screener_results ENABLE ROW LEVEL SECURITY;