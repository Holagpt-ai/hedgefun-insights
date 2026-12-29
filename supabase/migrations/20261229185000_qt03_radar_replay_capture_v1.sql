-- QT-03: retain the original candidate geometry with a newly persisted
-- qualifying Radar event. This does not activate AI Trader or execute trades.
-- The event retention job also removes its associated capture via the FK.
CREATE TABLE public.radar_v22_replay_capture_v1 (
  trading_date date NOT NULL,
  session_kind text NOT NULL CHECK (session_kind = 'market'),
  symbol text NOT NULL,
  event_type text NOT NULL CHECK (event_type IN ('HOD_BREAK', 'VWAP_RECLAIM')),
  event_at timestamptz NOT NULL,
  generation_id uuid NOT NULL,
  candidate jsonb NOT NULL CHECK (jsonb_typeof(candidate) = 'object'),
  market_data_provider text,
  market_data_feed_mode text,
  feed_telemetry_stale boolean,
  captured_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (trading_date, session_kind, symbol, event_type, event_at),
  FOREIGN KEY (trading_date, session_kind, symbol, event_type, event_at)
    REFERENCES public.radar_v22_events
      (trading_date, session_kind, symbol, event_type, event_at) ON DELETE CASCADE
);

CREATE INDEX radar_v22_replay_capture_generation_idx
  ON public.radar_v22_replay_capture_v1 (generation_id);

ALTER TABLE public.radar_v22_replay_capture_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.radar_v22_replay_capture_v1 FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.radar_v22_replay_capture_v1 TO service_role;

-- The existing generation RPC inserts candidates before events in the same
-- transaction. Join the inserted events to that exact generation only.
-- A statement trigger avoids per-event calls and captures only complete
-- candidate geometry that can qualify for the offline native replay.
CREATE FUNCTION public.capture_radar_v22_replay_v1()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  INSERT INTO public.radar_v22_replay_capture_v1
    (trading_date, session_kind, symbol, event_type, event_at, generation_id, candidate)
  SELECT e.trading_date, e.session_kind, e.symbol, e.event_type, e.event_at, e.generation_id,
    jsonb_build_object(
      'symbol', c.symbol, 'generation_id', c.generation_id,
      'trading_date', c.trading_date, 'session_kind', c.session_kind,
      'last_price', c.last_price, 'last_price_at', c.last_price_at,
      'session_vwap', c.session_vwap, 'session_high', c.session_high,
      'session_low', c.session_low, 'geometry_partial', c.geometry_partial,
      'vwap_partial', c.vwap_partial, 'provider_as_of', c.provider_as_of,
      'updated_at', c.updated_at
    )
  FROM inserted_radar_events e
  JOIN public.radar_v22_candidates c
    ON c.symbol = e.symbol
    AND c.generation_id = e.generation_id
    AND c.trading_date = e.trading_date
    AND c.session_kind = e.session_kind
  WHERE e.session_kind = 'market'
    AND e.event_type IN ('HOD_BREAK', 'VWAP_RECLAIM')
    AND c.geometry_partial IS FALSE AND c.vwap_partial IS FALSE
    AND c.last_price >= 1 AND c.session_vwap > 0
    AND c.last_price >= c.session_vwap
    AND c.last_price = c.session_high
    AND c.session_low > 0 AND c.session_low <= c.last_price
    AND e.event_at <= c.updated_at
    AND c.last_price_at <= c.provider_as_of AND c.provider_as_of <= c.updated_at
    AND (e.event_at AT TIME ZONE 'America/New_York')::date = e.trading_date
    AND (e.event_at AT TIME ZONE 'America/New_York')::time >= time '09:30'
    AND (c.updated_at AT TIME ZONE 'America/New_York')::date = e.trading_date
    AND (c.updated_at AT TIME ZONE 'America/New_York')::time < time '16:00'
  ON CONFLICT DO NOTHING;
  RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION public.capture_radar_v22_replay_v1() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER capture_radar_v22_replay_v1
AFTER INSERT ON public.radar_v22_events
REFERENCING NEW TABLE AS inserted_radar_events
FOR EACH STATEMENT EXECUTE FUNCTION public.capture_radar_v22_replay_v1();

-- Feed state is written after events in the generation RPC. Attach the
-- reported mode only on the matching generation; never infer a delayed label.
CREATE FUNCTION public.capture_radar_v22_replay_feed_v1()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  UPDATE public.radar_v22_replay_capture_v1
  SET market_data_provider = NEW.market_data_provider,
      market_data_feed_mode = NEW.market_data_feed_mode,
      feed_telemetry_stale = NEW.feed_telemetry_stale
  WHERE generation_id = NEW.v2_generation_id
    AND trading_date = NEW.session_date
    AND NEW.v2_synced_at = (candidate ->> 'updated_at')::timestamptz
    AND market_data_feed_mode IS NULL;
  RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION public.capture_radar_v22_replay_feed_v1() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER capture_radar_v22_replay_feed_v1
AFTER INSERT OR UPDATE ON public.radar_v22_feed_state
FOR EACH ROW WHEN (NEW.state_key = 'current' AND NEW.v2_generation_id IS NOT NULL)
EXECUTE FUNCTION public.capture_radar_v22_replay_feed_v1();

COMMENT ON TABLE public.radar_v22_replay_capture_v1 IS
  'Private bounded QT-03 candidate evidence. Canonical delayed bars and feed entitlement must be independently established before replay; no execution authority.';
