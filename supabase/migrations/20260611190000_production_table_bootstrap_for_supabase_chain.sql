-- Tables that exist in production from Lovable/Drizzle history but were absent from the
-- committed supabase/migrations chain. Fresh local `supabase db start` and Journal CI
-- need them before RLS hardening migrations (20260611205626, 20260622211448).
-- IF NOT EXISTS: no-op on production.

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