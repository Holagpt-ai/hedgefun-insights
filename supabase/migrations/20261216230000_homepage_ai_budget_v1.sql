-- Prepared for a separately authorized deployment. No data ingestion or activation.
-- Service-role-only atomic reservation for the homepage AI surface.
CREATE TABLE IF NOT EXISTS public.homepage_ai_budget_v1 (
  budget_date date NOT NULL,
  scope text NOT NULL,
  request_count integer NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  deep_count integer NOT NULL DEFAULT 0 CHECK (deep_count >= 0),
  minute_bucket bigint NOT NULL DEFAULT 0,
  minute_count integer NOT NULL DEFAULT 0 CHECK (minute_count >= 0),
  PRIMARY KEY (budget_date, scope)
);
ALTER TABLE public.homepage_ai_budget_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.homepage_ai_budget_v1 FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.reserve_homepage_ai_budget_v1(
  p_user_id uuid, p_user_limit integer, p_request_deep boolean, p_deep_limit integer
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
DECLARE
  d date := (now() AT TIME ZONE 'UTC')::date;
  m bigint := floor(extract(epoch FROM clock_timestamp()) / 60)::bigint;
  g public.homepage_ai_budget_v1%ROWTYPE;
  u public.homepage_ai_budget_v1%ROWTYPE;
  user_scope text := 'user:' || p_user_id::text;
  use_deep boolean := false;
BEGIN
  IF p_user_id IS NULL OR p_user_limit IS NULL OR p_deep_limit IS NULL OR
     p_request_deep IS NULL OR p_user_limit < 1 OR p_deep_limit < 0 THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'invalid');
  END IF;
  -- Always acquire the global row first. This serializes reservations across instances.
  INSERT INTO public.homepage_ai_budget_v1 (budget_date, scope)
    VALUES (d, 'global') ON CONFLICT DO NOTHING;
  SELECT * INTO g FROM public.homepage_ai_budget_v1
    WHERE budget_date = d AND scope = 'global' FOR UPDATE;
  IF g.request_count >= 100 THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'global');
  END IF;
  INSERT INTO public.homepage_ai_budget_v1 (budget_date, scope)
    VALUES (d, user_scope) ON CONFLICT DO NOTHING;
  SELECT * INTO u FROM public.homepage_ai_budget_v1
    WHERE budget_date = d AND scope = user_scope FOR UPDATE;
  IF u.request_count >= least(p_user_limit, 30) THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'daily');
  END IF;
  IF u.minute_bucket = m AND u.minute_count >= 3 THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'minute');
  END IF;
  use_deep := p_request_deep AND u.deep_count < least(p_deep_limit, 5) AND g.deep_count < 10;
  UPDATE public.homepage_ai_budget_v1 SET request_count = request_count + 1,
    deep_count = deep_count + CASE WHEN use_deep THEN 1 ELSE 0 END
    WHERE budget_date = d AND scope = 'global';
  UPDATE public.homepage_ai_budget_v1 SET request_count = request_count + 1,
    deep_count = deep_count + CASE WHEN use_deep THEN 1 ELSE 0 END,
    minute_count = CASE WHEN minute_bucket = m THEN minute_count + 1 ELSE 1 END,
    minute_bucket = m
    WHERE budget_date = d AND scope = user_scope;
  RETURN jsonb_build_object('allowed', true, 'deep_allowed', use_deep);
END;
$$;
REVOKE ALL ON FUNCTION public.reserve_homepage_ai_budget_v1(uuid, integer, boolean, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_homepage_ai_budget_v1(uuid, integer, boolean, integer)
  TO service_role;
