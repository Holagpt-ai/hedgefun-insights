-- Read-only stale/missing behavior-profile inventory for bridge pagination.

CREATE OR REPLACE FUNCTION public.behavior_profile_list_stale_v1(
  p_after_security_id uuid DEFAULT NULL,
  p_limit integer DEFAULT 200,
  p_cutoff timestamptz DEFAULT NULL,
  p_include_missing boolean DEFAULT false
)
RETURNS TABLE (
  security_id uuid,
  computed_at timestamptz,
  profile_version text,
  max_episode_date date,
  max_history_date date,
  freshness_class text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH bounded AS (
    SELECT
      p.security_id,
      p.computed_at,
      p.profile_version,
      ep.max_episode_date,
      daily.max_history_date,
      CASE
        WHEN p_cutoff IS NOT NULL AND p.computed_at < p_cutoff THEN 'stale'
        ELSE 'current'
      END AS freshness_class
    FROM public.security_behavior_profiles p
    LEFT JOIN LATERAL (
      SELECT max(e.episode_start::date) AS max_episode_date
      FROM public.market_behavior_episodes e
      WHERE e.security_id = p.security_id
    ) ep ON true
    LEFT JOIN LATERAL (
      SELECT max(d.session_date) AS max_history_date
      FROM public.security_daily_history d
      WHERE d.security_id = p.security_id
    ) daily ON true
    WHERE p_cutoff IS NOT NULL
      AND p.computed_at < p_cutoff
      AND (p_after_security_id IS NULL OR p.security_id > p_after_security_id)

    UNION ALL

    SELECT
      ep_only.security_id,
      NULL::timestamptz AS computed_at,
      NULL::text AS profile_version,
      ep_only.max_episode_date,
      daily_only.max_history_date,
      'missing'::text AS freshness_class
    FROM (
      SELECT e.security_id, max(e.episode_start::date) AS max_episode_date
      FROM public.market_behavior_episodes e
      GROUP BY e.security_id
    ) ep_only
    LEFT JOIN public.security_behavior_profiles p2 ON p2.security_id = ep_only.security_id
    LEFT JOIN LATERAL (
      SELECT max(d.session_date) AS max_history_date
      FROM public.security_daily_history d
      WHERE d.security_id = ep_only.security_id
    ) daily_only ON true
    WHERE p_include_missing
      AND p2.security_id IS NULL
      AND (p_after_security_id IS NULL OR ep_only.security_id > p_after_security_id)
  )
  SELECT *
  FROM bounded
  ORDER BY security_id
  LIMIT greatest(1, least(coalesce(p_limit, 200), 500));
$$;

REVOKE ALL ON FUNCTION public.behavior_profile_list_stale_v1(uuid, integer, timestamptz, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.behavior_profile_list_stale_v1(uuid, integer, timestamptz, boolean) TO service_role;