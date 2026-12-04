-- H.3 — durable verified free-float observations (not shares outstanding).
-- Populated outside the scanner critical path; read at publish/handoff overlay.

CREATE TABLE IF NOT EXISTS public.symbol_free_float_observations (
  symbol text PRIMARY KEY,
  security_id uuid NULL,
  float_shares numeric NOT NULL CHECK (float_shares > 0),
  measurement_date date NULL,
  source text NOT NULL DEFAULT 'massive_float',
  observed_at timestamptz NOT NULL DEFAULT now(),
  provider_status text NOT NULL DEFAULT 'ok'
    CHECK (provider_status IN ('ok', 'unavailable', 'stale', 'split_adjusted')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS symbol_free_float_observations_updated_at_idx
  ON public.symbol_free_float_observations (updated_at DESC);

COMMENT ON TABLE public.symbol_free_float_observations IS
  'Latest verified issuer free float per symbol; service-role maintain, overlay at publish.';

ALTER TABLE public.symbol_free_float_observations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.symbol_free_float_observations FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.symbol_free_float_observations TO service_role;