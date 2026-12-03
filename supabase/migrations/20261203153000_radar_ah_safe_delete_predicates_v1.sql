-- Batch G launch corrections: production safe-delete predicate guard (Lovable).
-- replace_radar_v22_candidates_v1: same-session closed_snapshot wipe requires explicit predicate.
-- replace_after_hours_generation_v1: full generation replace uses WHERE true (intentional replace).

-- Batch 219.1 (ISS-044): cross-date candidate replacement under global symbol PK.
-- Prior trading_date rows must be removed before INSERT; otherwise symbol-uniqueness
-- (PRIMARY KEY (symbol)) conflicts with retained prior-day candidates (HTTP 502 / 23505).
--
-- Batch 219.2 (ISS-044): closed-session snapshot copy uses named columns.
-- radar_v22_closed_snapshot was created LIKE candidates, then received
-- snapshot_kind/captured_at, after which participation columns were appended to
-- both tables. Physical order therefore diverges: candidate attnum 48 is
-- promotion_reason (jsonb); snapshot attnum 48 is snapshot_kind (text).
-- INSERT ... SELECT c.*, 'closed_session', p_synced_at maps those positions
-- incorrectly and aborts the RPC (production closed/carryover snapshots empty).
--
-- Preserves generation fencing, events, closed/carryover snapshots, and feed_state upsert.

CREATE OR REPLACE FUNCTION public.replace_radar_v22_candidates_v1(
  p_generation_id uuid,
  p_trading_date date,
  p_session_kind text,
  p_synced_at timestamptz,
  p_candidates jsonb,
  p_events jsonb,
  p_sentinel_enabled boolean,
  p_last_provider_event_at timestamptz,
  p_last_receive_at timestamptz,
  p_market_data_provider text DEFAULT NULL,
  p_market_data_feed_mode text DEFAULT NULL,
  p_feed_latency_ms integer DEFAULT NULL,
  p_feed_connection_state text DEFAULT NULL,
  p_feed_last_message_at timestamptz DEFAULT NULL,
  p_feed_telemetry_stale boolean DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_len integer;
  v_elem jsonb;
  v_symbol text;
  v_seen text[] := ARRAY[]::text[];
  v_inserted integer := 0;
  v_now timestamptz := clock_timestamp();
  v_ev jsonb;
  v_type text;
  v_at timestamptz;
  v_existing_gen uuid;
  v_existing_synced timestamptz;
  v_existing_count integer;
BEGIN
  IF p_generation_id IS NULL THEN RAISE EXCEPTION 'generation_id required'; END IF;
  IF p_trading_date IS NULL THEN RAISE EXCEPTION 'trading_date required'; END IF;
  IF p_session_kind IS NULL OR p_session_kind NOT IN
       ('pre-market', 'market', 'after-hours', 'closed') THEN
    RAISE EXCEPTION 'invalid session_kind';
  END IF;
  IF p_synced_at IS NULL THEN RAISE EXCEPTION 'synced_at required'; END IF;
  IF p_synced_at < timestamptz '2000-01-01 00:00:00+00'
     OR p_synced_at > timestamptz '2100-01-01 00:00:00+00' THEN
    RAISE EXCEPTION 'synced_at implausible';
  END IF;
  IF p_synced_at > v_now + interval '5 minutes' THEN
    RAISE EXCEPTION 'synced_at too far in the future';
  END IF;
  IF p_candidates IS NULL OR jsonb_typeof(p_candidates) <> 'array' THEN
    RAISE EXCEPTION 'candidates must be a JSON array';
  END IF;
  IF p_events IS NULL OR jsonb_typeof(p_events) <> 'array' THEN
    RAISE EXCEPTION 'events must be a JSON array';
  END IF;

  v_len := jsonb_array_length(p_candidates);
  IF v_len > 200 THEN RAISE EXCEPTION 'candidates exceed cap of 200'; END IF;

  FOR v_elem IN SELECT value FROM jsonb_array_elements(p_candidates)
  LOOP
    IF jsonb_typeof(v_elem) <> 'object' THEN RAISE EXCEPTION 'candidate must be an object'; END IF;
    IF (v_elem ->> 'generation_id') IS DISTINCT FROM p_generation_id::text THEN
      RAISE EXCEPTION 'generation_id mismatch';
    END IF;
    IF (v_elem ->> 'trading_date') IS DISTINCT FROM p_trading_date::text THEN
      RAISE EXCEPTION 'trading_date mismatch';
    END IF;
    IF (v_elem ->> 'session_kind') IS DISTINCT FROM p_session_kind THEN
      RAISE EXCEPTION 'session_kind mismatch';
    END IF;
    v_symbol := upper(trim(COALESCE(v_elem ->> 'symbol', '')));
    IF v_symbol = '' OR char_length(v_symbol) > 12 OR v_symbol !~ '^[A-Z][A-Z0-9.\-]*$' THEN
      RAISE EXCEPTION 'invalid symbol';
    END IF;
    IF v_symbol = ANY (v_seen) THEN RAISE EXCEPTION 'duplicate symbol'; END IF;
    v_seen := array_append(v_seen, v_symbol);
    IF COALESCE(v_elem ->> 'vwap_side', '') NOT IN ('above', 'below', 'unknown') THEN
      RAISE EXCEPTION 'invalid vwap_side';
    END IF;
    IF COALESCE(v_elem ->> 'freshness_class', '') NOT IN
         ('fresh', 'active', 'cooling', 'stale', 'unknown') THEN
      RAISE EXCEPTION 'invalid freshness_class';
    END IF;
    IF COALESCE(v_elem ->> 'lifecycle', '') = '' THEN
      RAISE EXCEPTION 'invalid lifecycle';
    END IF;
  END LOOP;

  INSERT INTO public.radar_v22_feed_state (
    state_key, generation_id, status, session_date, synced_at,
    symbol_count, feed_stale, updated_at
  ) VALUES (
    'current', NULL, 'empty', p_trading_date, p_synced_at,
    0, false, p_synced_at
  )
  ON CONFLICT (state_key) DO NOTHING;

  SELECT v2_generation_id, v2_synced_at, candidate_count
    INTO v_existing_gen, v_existing_synced, v_existing_count
  FROM public.radar_v22_feed_state
  WHERE state_key = 'current'
  FOR UPDATE;

  IF v_existing_synced IS NOT NULL THEN
    IF p_synced_at < v_existing_synced
       AND p_generation_id IS DISTINCT FROM v_existing_gen THEN
      RETURN jsonb_build_object(
        'applied', false,
        'reason', 'stale_generation',
        'inserted', COALESCE(v_existing_count, 0)
      );
    END IF;
    IF p_synced_at = v_existing_synced
       AND p_generation_id IS DISTINCT FROM v_existing_gen THEN
      RETURN jsonb_build_object(
        'applied', false,
        'reason', 'stale_generation',
        'inserted', COALESCE(v_existing_count, 0)
      );
    END IF;
    IF p_synced_at <= v_existing_synced
       AND p_generation_id = v_existing_gen THEN
      RETURN jsonb_build_object(
        'applied', true,
        'reason', 'already_current',
        'inserted', COALESCE(v_existing_count, 0)
      );
    END IF;
  END IF;

  DELETE FROM public.radar_v22_closed_snapshot
  WHERE trading_date IS DISTINCT FROM p_trading_date;

  IF p_session_kind = 'closed' AND v_len = 0
     AND EXISTS (
       SELECT 1 FROM public.radar_v22_candidates
       WHERE trading_date = p_trading_date
     ) THEN
    DELETE FROM public.radar_v22_closed_snapshot WHERE trading_date = p_trading_date;
    INSERT INTO public.radar_v22_closed_snapshot (
      symbol, generation_id, trading_date, session_kind, lifecycle, signal_status,
      last_price, last_price_at, move_15s_pct, move_60s_pct,
      volume_5s, volume_15s, volume_60s, session_volume, dollar_volume_60s,
      acceleration_5m, rvol_5m, volume_velocity, volume_acceleration_pct,
      session_high, session_low, distance_from_hod_pct,
      session_vwap, vwap_side, geometry_partial, vwap_partial,
      last_new_hod_at, last_hod_attempt_at, last_hod_break_at, last_hod_reject_at,
      last_vwap_cross_at, last_vwap_reclaim_at, last_vwap_loss_at,
      freshness_class, freshness_age_ms, last_volume_burst_at, last_price_move_at,
      last_acceleration_at, promoted_at, lifecycle_entered_at, provider_as_of,
      primary_scanner_event, primary_scanner_event_at, scanner_events,
      promotion_reason, radar_event_lifecycle, radar_engine_events,
      time_adjusted_rvol, volume_5m, volume_15m, volume_60m,
      volume_velocity_5m, volume_velocity_15m, volume_velocity_60m,
      dollar_volume_velocity_5m, participation_state,
      participation_baseline_session_count, participation_calculated_at,
      participation_source_as_of,
      previous_close, prior_session_volume,
      updated_at,
      snapshot_kind,
      captured_at
    )
    SELECT
      c.symbol, c.generation_id, c.trading_date, c.session_kind, c.lifecycle, c.signal_status,
      c.last_price, c.last_price_at, c.move_15s_pct, c.move_60s_pct,
      c.volume_5s, c.volume_15s, c.volume_60s, c.session_volume, c.dollar_volume_60s,
      c.acceleration_5m, c.rvol_5m, c.volume_velocity, c.volume_acceleration_pct,
      c.session_high, c.session_low, c.distance_from_hod_pct,
      c.session_vwap, c.vwap_side, c.geometry_partial, c.vwap_partial,
      c.last_new_hod_at, c.last_hod_attempt_at, c.last_hod_break_at, c.last_hod_reject_at,
      c.last_vwap_cross_at, c.last_vwap_reclaim_at, c.last_vwap_loss_at,
      c.freshness_class, c.freshness_age_ms, c.last_volume_burst_at, c.last_price_move_at,
      c.last_acceleration_at, c.promoted_at, c.lifecycle_entered_at, c.provider_as_of,
      c.primary_scanner_event, c.primary_scanner_event_at, c.scanner_events,
      c.promotion_reason, c.radar_event_lifecycle, c.radar_engine_events,
      c.time_adjusted_rvol, c.volume_5m, c.volume_15m, c.volume_60m,
      c.volume_velocity_5m, c.volume_velocity_15m, c.volume_velocity_60m,
      c.dollar_volume_velocity_5m, c.participation_state,
      c.participation_baseline_session_count, c.participation_calculated_at,
      c.participation_source_as_of,
      c.previous_close, c.prior_session_volume,
      c.updated_at,
      'closed_session',
      p_synced_at
    FROM public.radar_v22_candidates AS c
    WHERE c.trading_date = p_trading_date;
  END IF;

  -- Free global symbol PK slots before inserting the new surveillance date.
  DELETE FROM public.radar_v22_candidates
  WHERE trading_date < p_trading_date;

  DELETE FROM public.radar_v22_candidates
  WHERE trading_date = p_trading_date;

  IF v_len > 0 THEN
    INSERT INTO public.radar_v22_candidates (
      symbol, generation_id, trading_date, session_kind, lifecycle, signal_status,
      last_price, last_price_at, move_15s_pct, move_60s_pct,
      volume_5s, volume_15s, volume_60s, session_volume, dollar_volume_60s,
      acceleration_5m, rvol_5m, volume_velocity, volume_acceleration_pct,
      session_high, session_low, distance_from_hod_pct,
      session_vwap, vwap_side, geometry_partial, vwap_partial,
      last_new_hod_at, last_hod_attempt_at, last_hod_break_at, last_hod_reject_at,
      last_vwap_cross_at, last_vwap_reclaim_at, last_vwap_loss_at,
      freshness_class, freshness_age_ms, last_volume_burst_at, last_price_move_at,
      last_acceleration_at, promoted_at, lifecycle_entered_at, provider_as_of,
      primary_scanner_event, primary_scanner_event_at, scanner_events,
      promotion_reason, radar_event_lifecycle, radar_engine_events,
      time_adjusted_rvol, volume_5m, volume_15m, volume_60m,
      volume_velocity_5m, volume_velocity_15m, volume_velocity_60m,
      dollar_volume_velocity_5m, participation_state,
      participation_baseline_session_count, participation_calculated_at,
      participation_source_as_of,
      previous_close, prior_session_volume,
      updated_at
    )
    SELECT
      upper(trim(e ->> 'symbol')),
      p_generation_id,
      p_trading_date,
      p_session_kind,
      e ->> 'lifecycle',
      e ->> 'signal_status',
      NULLIF(e ->> 'last_price', '')::numeric,
      NULLIF(e ->> 'last_price_at', '')::timestamptz,
      NULLIF(e ->> 'move_15s_pct', '')::numeric,
      NULLIF(e ->> 'move_60s_pct', '')::numeric,
      COALESCE((e ->> 'volume_5s')::numeric, 0),
      COALESCE((e ->> 'volume_15s')::numeric, 0),
      COALESCE((e ->> 'volume_60s')::numeric, 0),
      COALESCE((e ->> 'session_volume')::numeric, 0),
      COALESCE((e ->> 'dollar_volume_60s')::numeric, 0),
      NULLIF(e ->> 'acceleration_5m', '')::numeric,
      NULLIF(e ->> 'rvol_5m', '')::numeric,
      NULLIF(e ->> 'volume_velocity', '')::numeric,
      NULLIF(e ->> 'volume_acceleration_pct', '')::numeric,
      NULLIF(e ->> 'session_high', '')::numeric,
      NULLIF(e ->> 'session_low', '')::numeric,
      NULLIF(e ->> 'distance_from_hod_pct', '')::numeric,
      NULLIF(e ->> 'session_vwap', '')::numeric,
      e ->> 'vwap_side',
      COALESCE((e ->> 'geometry_partial')::boolean, false),
      COALESCE((e ->> 'vwap_partial')::boolean, false),
      NULLIF(e ->> 'last_new_hod_at', '')::timestamptz,
      NULLIF(e ->> 'last_hod_attempt_at', '')::timestamptz,
      NULLIF(e ->> 'last_hod_break_at', '')::timestamptz,
      NULLIF(e ->> 'last_hod_reject_at', '')::timestamptz,
      NULLIF(e ->> 'last_vwap_cross_at', '')::timestamptz,
      NULLIF(e ->> 'last_vwap_reclaim_at', '')::timestamptz,
      NULLIF(e ->> 'last_vwap_loss_at', '')::timestamptz,
      e ->> 'freshness_class',
      NULLIF(e ->> 'freshness_age_ms', '')::integer,
      NULLIF(e ->> 'last_volume_burst_at', '')::timestamptz,
      NULLIF(e ->> 'last_price_move_at', '')::timestamptz,
      NULLIF(e ->> 'last_acceleration_at', '')::timestamptz,
      NULLIF(e ->> 'promoted_at', '')::timestamptz,
      NULLIF(e ->> 'lifecycle_entered_at', '')::timestamptz,
      NULLIF(e ->> 'provider_as_of', '')::timestamptz,
      NULLIF(e ->> 'primary_scanner_event', ''),
      NULLIF(e ->> 'primary_scanner_event_at', '')::timestamptz,
      CASE WHEN e ? 'scanner_events' THEN e -> 'scanner_events' ELSE NULL END,
      CASE WHEN e ? 'promotion_reason' THEN e -> 'promotion_reason' ELSE NULL END,
      NULLIF(e ->> 'radar_event_lifecycle', ''),
      CASE WHEN e ? 'radar_engine_events' THEN e -> 'radar_engine_events' ELSE NULL END,
      NULLIF(e ->> 'time_adjusted_rvol', '')::numeric,
      NULLIF(e ->> 'volume_5m', '')::numeric,
      NULLIF(e ->> 'volume_15m', '')::numeric,
      NULLIF(e ->> 'volume_60m', '')::numeric,
      NULLIF(e ->> 'volume_velocity_5m', '')::numeric,
      NULLIF(e ->> 'volume_velocity_15m', '')::numeric,
      NULLIF(e ->> 'volume_velocity_60m', '')::numeric,
      NULLIF(e ->> 'dollar_volume_velocity_5m', '')::numeric,
      NULLIF(e ->> 'participation_state', ''),
      NULLIF(e ->> 'participation_baseline_session_count', '')::integer,
      NULLIF(e ->> 'participation_calculated_at', '')::timestamptz,
      NULLIF(e ->> 'participation_source_as_of', '')::timestamptz,
      CASE
        WHEN NULLIF(e ->> 'previous_close', '') IS NULL THEN NULL
        WHEN (e ->> 'previous_close')::numeric > 0 THEN (e ->> 'previous_close')::numeric
        ELSE NULL
      END,
      CASE
        WHEN NULLIF(e ->> 'prior_session_volume', '') IS NULL THEN NULL
        WHEN (e ->> 'prior_session_volume')::numeric > 0 THEN (e ->> 'prior_session_volume')::numeric
        ELSE NULL
      END,
      p_synced_at
    FROM jsonb_array_elements(p_candidates) AS e;

    GET DIAGNOSTICS v_inserted = ROW_COUNT;
    IF v_inserted <> v_len THEN RAISE EXCEPTION 'insert count mismatch'; END IF;
  END IF;

  FOR v_ev IN SELECT value FROM jsonb_array_elements(p_events)
  LOOP
    IF jsonb_typeof(v_ev) <> 'object' THEN RAISE EXCEPTION 'event must be an object'; END IF;
    v_symbol := upper(trim(COALESCE(v_ev ->> 'symbol', '')));
    IF v_symbol = '' OR char_length(v_symbol) > 12 OR v_symbol !~ '^[A-Z][A-Z0-9.\-]*$' THEN
      RAISE EXCEPTION 'invalid event symbol';
    END IF;
    v_type := v_ev ->> 'event_type';
    IF v_type IS NULL OR v_type NOT IN (
      'PROMOTED', 'DETECTED', 'CONFIRMED', 'ACTIVE', 'COOLING', 'REACTIVATED',
      'ARCHIVED', 'NEW_HOD', 'HOD_BREAK', 'HOD_REJECTION',
      'VWAP_RECLAIM', 'VWAP_LOSS',
      'VOLUME_100K', 'VOLUME_500K', 'VOLUME_1M',
      'MOMENTUM_TRIGGER', 'RE_ACCELERATION', 'PULLBACK', 'SECOND_LEG',
      'HALT', 'RESUME',
      'SESSION_PM_RTH', 'SESSION_RTH_AH'
    ) THEN
      RAISE EXCEPTION 'invalid event_type';
    END IF;
    BEGIN
      v_at := (v_ev ->> 'event_at')::timestamptz;
    EXCEPTION WHEN others THEN
      RAISE EXCEPTION 'invalid event_at';
    END;
    IF v_at IS NULL THEN RAISE EXCEPTION 'missing event_at'; END IF;
  END LOOP;

  INSERT INTO public.radar_v22_events (
    trading_date, session_kind, symbol, event_type, event_at, generation_id, recorded_at
  )
  SELECT
    COALESCE(NULLIF(ev.value ->> 'trading_date', '')::date, p_trading_date),
    COALESCE(NULLIF(ev.value ->> 'session_kind', ''), p_session_kind),
    upper(trim(ev.value ->> 'symbol')),
    ev.value ->> 'event_type',
    (ev.value ->> 'event_at')::timestamptz,
    p_generation_id,
    p_synced_at
  FROM jsonb_array_elements(p_events) AS ev(value)
  ON CONFLICT (trading_date, session_kind, symbol, event_type, event_at) DO NOTHING;

  INSERT INTO public.radar_v22_feed_state (
    state_key, generation_id, status, session_date, synced_at,
    provider_as_of_min, provider_as_of_max, last_provider_event_at,
    symbol_count, feed_stale, updated_at,
    session_kind, sentinel_enabled, candidate_count, v2_generation_id,
    last_receive_at, v2_synced_at,
    market_data_provider, market_data_feed_mode, feed_latency_ms,
    feed_connection_state, feed_last_message_at, feed_telemetry_stale
  ) VALUES (
    'current',
    NULL,
    'empty',
    p_trading_date,
    p_synced_at,
    NULL,
    NULL,
    p_last_provider_event_at,
    0,
    false,
    p_synced_at,
    p_session_kind,
    COALESCE(p_sentinel_enabled, false),
    v_inserted,
    p_generation_id,
    p_last_receive_at,
    p_synced_at,
    p_market_data_provider,
    p_market_data_feed_mode,
    p_feed_latency_ms,
    p_feed_connection_state,
    p_feed_last_message_at,
    COALESCE(p_feed_telemetry_stale, false)
  )
  ON CONFLICT (state_key) DO UPDATE SET
    session_date = EXCLUDED.session_date,
    session_kind = EXCLUDED.session_kind,
    sentinel_enabled = EXCLUDED.sentinel_enabled,
    candidate_count = EXCLUDED.candidate_count,
    v2_generation_id = EXCLUDED.v2_generation_id,
    last_receive_at = EXCLUDED.last_receive_at,
    v2_synced_at = EXCLUDED.v2_synced_at,
    market_data_provider = COALESCE(EXCLUDED.market_data_provider, public.radar_v22_feed_state.market_data_provider),
    market_data_feed_mode = COALESCE(EXCLUDED.market_data_feed_mode, public.radar_v22_feed_state.market_data_feed_mode),
    feed_latency_ms = COALESCE(EXCLUDED.feed_latency_ms, public.radar_v22_feed_state.feed_latency_ms),
    feed_connection_state = COALESCE(EXCLUDED.feed_connection_state, public.radar_v22_feed_state.feed_connection_state),
    feed_last_message_at = COALESCE(EXCLUDED.feed_last_message_at, public.radar_v22_feed_state.feed_last_message_at),
    feed_telemetry_stale = COALESCE(EXCLUDED.feed_telemetry_stale, public.radar_v22_feed_state.feed_telemetry_stale),
    last_provider_event_at = CASE
      WHEN EXCLUDED.last_provider_event_at IS NULL THEN
        public.radar_v22_feed_state.last_provider_event_at
      WHEN public.radar_v22_feed_state.last_provider_event_at IS NULL THEN
        EXCLUDED.last_provider_event_at
      WHEN EXCLUDED.last_provider_event_at >
           public.radar_v22_feed_state.last_provider_event_at THEN
        EXCLUDED.last_provider_event_at
      ELSE
        public.radar_v22_feed_state.last_provider_event_at
    END,
    updated_at = EXCLUDED.updated_at;

  RETURN jsonb_build_object(
    'applied', true,
    'reason', 'replaced',
    'inserted', v_inserted
  );
END;
$fn$;

REVOKE ALL ON FUNCTION public.replace_radar_v22_candidates_v1(
  uuid, date, text, timestamptz, jsonb, jsonb, boolean, timestamptz, timestamptz,
  text, text, integer, text, timestamptz, boolean
) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.replace_radar_v22_candidates_v1(
  uuid, date, text, timestamptz, jsonb, jsonb, boolean, timestamptz, timestamptz,
  text, text, integer, text, timestamptz, boolean
) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.replace_radar_v22_candidates_v1(
  uuid, date, text, timestamptz, jsonb, jsonb, boolean, timestamptz, timestamptz,
  text, text, integer, text, timestamptz, boolean
) TO service_role;

ALTER FUNCTION public.replace_radar_v22_candidates_v1(
  uuid, date, text, timestamptz, jsonb, jsonb, boolean, timestamptz, timestamptz,
  text, text, integer, text, timestamptz, boolean
) SET statement_timeout = '120s';

CREATE OR REPLACE FUNCTION public.replace_after_hours_generation_v1(
  p_generation_id uuid,
  p_rows jsonb,
  p_session_date date,
  p_synced_at timestamptz,
  p_status text
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_len integer;
  v_elem jsonb;
  v_side text;
  v_rank integer;
  v_symbol text;
  v_pct numeric;
  v_last numeric;
  v_close numeric;
  v_seen text[] := ARRAY[]::text[];
  v_gainer_ranks integer[] := ARRAY[]::integer[];
  v_loser_ranks integer[] := ARRAY[]::integer[];
  v_gainer_count integer := 0;
  v_loser_count integer := 0;
  v_provider_min timestamptz := NULL;
  v_provider_max timestamptz := NULL;
  v_provider_as_of timestamptz;
  v_inserted integer := 0;
  v_now timestamptz := clock_timestamp();
BEGIN
  IF p_generation_id IS NULL THEN RAISE EXCEPTION 'generation_id required'; END IF;
  IF p_session_date IS NULL THEN RAISE EXCEPTION 'session_date required'; END IF;
  IF p_synced_at IS NULL THEN RAISE EXCEPTION 'synced_at required'; END IF;
  IF p_status IS NULL OR p_status NOT IN ('available', 'empty') THEN
    RAISE EXCEPTION 'invalid status';
  END IF;
  IF p_synced_at > v_now + interval '5 minutes' THEN
    RAISE EXCEPTION 'synced_at too far in the future';
  END IF;
  IF p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array' THEN
    RAISE EXCEPTION 'rows must be a JSON array';
  END IF;

  v_len := jsonb_array_length(p_rows);
  IF v_len > 40 THEN RAISE EXCEPTION 'rows exceed after-hours limit'; END IF;
  IF p_status = 'empty' AND v_len <> 0 THEN RAISE EXCEPTION 'empty status requires zero rows'; END IF;
  IF p_status = 'available' AND v_len = 0 THEN RAISE EXCEPTION 'available status requires rows'; END IF;

  FOR v_elem IN SELECT value FROM jsonb_array_elements(p_rows)
  LOOP
    IF jsonb_typeof(v_elem) <> 'object' THEN RAISE EXCEPTION 'row must be an object'; END IF;
    v_side := v_elem ->> 'side';
    IF v_side IS NULL OR v_side NOT IN ('gainer', 'loser') THEN RAISE EXCEPTION 'invalid side'; END IF;
    BEGIN
      v_rank := (v_elem ->> 'rank')::integer;
    EXCEPTION WHEN others THEN
      RAISE EXCEPTION 'invalid rank';
    END;
    IF v_rank IS NULL OR v_rank < 1 OR v_rank > 20 THEN RAISE EXCEPTION 'invalid rank'; END IF;

    v_symbol := upper(trim(COALESCE(v_elem ->> 'symbol', '')));
    IF v_symbol = '' OR char_length(v_symbol) > 12 OR v_symbol !~ '^[A-Z][A-Z0-9.\-]*$' THEN
      RAISE EXCEPTION 'invalid symbol';
    END IF;
    IF (v_side || chr(1) || v_symbol) = ANY (v_seen) THEN RAISE EXCEPTION 'duplicate side,symbol'; END IF;
    v_seen := array_append(v_seen, v_side || chr(1) || v_symbol);

    BEGIN
      v_last := (v_elem ->> 'extended_last')::numeric;
      v_close := (v_elem ->> 'regular_close')::numeric;
      v_pct := (v_elem ->> 'change_percent')::numeric;
    EXCEPTION WHEN others THEN
      RAISE EXCEPTION 'invalid prices';
    END;
    IF v_last IS NULL OR v_close IS NULL OR v_last <= 0 OR v_close <= 0 THEN
      RAISE EXCEPTION 'invalid prices';
    END IF;
    IF v_pct IS NULL OR v_pct = 0 THEN RAISE EXCEPTION 'zero change excluded'; END IF;
    IF v_side = 'gainer' AND v_pct <= 0 THEN RAISE EXCEPTION 'gainer must be positive'; END IF;
    IF v_side = 'loser' AND v_pct >= 0 THEN RAISE EXCEPTION 'loser must be negative'; END IF;
    IF (v_elem ->> 'observation_source') NOT IN ('lastTrade', 'min') THEN
      RAISE EXCEPTION 'invalid observation_source';
    END IF;
    IF (v_elem ->> 'todaysChangePerc') IS NOT NULL THEN
      RAISE EXCEPTION 'todaysChangePerc forbidden';
    END IF;

    BEGIN
      v_provider_as_of := (v_elem ->> 'provider_as_of')::timestamptz;
    EXCEPTION WHEN others THEN
      RAISE EXCEPTION 'invalid provider_as_of';
    END;
    IF v_provider_as_of IS NULL THEN RAISE EXCEPTION 'missing provider_as_of'; END IF;
    IF v_provider_min IS NULL OR v_provider_as_of < v_provider_min THEN
      v_provider_min := v_provider_as_of;
    END IF;
    IF v_provider_max IS NULL OR v_provider_as_of > v_provider_max THEN
      v_provider_max := v_provider_as_of;
    END IF;

    IF v_side = 'gainer' THEN
      IF v_rank = ANY (v_gainer_ranks) THEN RAISE EXCEPTION 'duplicate gainer rank'; END IF;
      v_gainer_ranks := array_append(v_gainer_ranks, v_rank);
      v_gainer_count := v_gainer_count + 1;
    ELSE
      IF v_rank = ANY (v_loser_ranks) THEN RAISE EXCEPTION 'duplicate loser rank'; END IF;
      v_loser_ranks := array_append(v_loser_ranks, v_rank);
      v_loser_count := v_loser_count + 1;
    END IF;
  END LOOP;

  IF v_gainer_count > 0 THEN
    FOR i IN 1..v_gainer_count LOOP
      IF NOT (i = ANY (v_gainer_ranks)) THEN RAISE EXCEPTION 'gainer ranks not contiguous'; END IF;
    END LOOP;
  END IF;
  IF v_loser_count > 0 THEN
    FOR i IN 1..v_loser_count LOOP
      IF NOT (i = ANY (v_loser_ranks)) THEN RAISE EXCEPTION 'loser ranks not contiguous'; END IF;
    END LOOP;
  END IF;

  DELETE FROM public.after_hours_mover_results WHERE true;
  DELETE FROM public.after_hours_feed_state WHERE state_key = 'current';

  IF v_len > 0 THEN
    INSERT INTO public.after_hours_mover_results (
      generation_id, side, rank, symbol, company_name, extended_last, regular_close,
      change_percent, change_amount, volume, observation_source, provider_as_of, updated_at
    )
    SELECT
      p_generation_id,
      e ->> 'side',
      (e ->> 'rank')::integer,
      upper(trim(e ->> 'symbol')),
      NULLIF(e ->> 'company_name', ''),
      (e ->> 'extended_last')::numeric,
      (e ->> 'regular_close')::numeric,
      (e ->> 'change_percent')::numeric,
      (e ->> 'change_amount')::numeric,
      NULLIF(e ->> 'volume', '')::numeric,
      e ->> 'observation_source',
      (e ->> 'provider_as_of')::timestamptz,
      p_synced_at
    FROM jsonb_array_elements(p_rows) AS e;
    GET DIAGNOSTICS v_inserted = ROW_COUNT;
    IF v_inserted <> v_len THEN RAISE EXCEPTION 'insert count mismatch'; END IF;
  ELSE
    v_inserted := 0;
    v_provider_min := NULL;
    v_provider_max := NULL;
  END IF;

  INSERT INTO public.after_hours_feed_state (
    state_key, generation_id, status, session_date, synced_at,
    provider_as_of_min, provider_as_of_max, gainer_count, loser_count, updated_at
  ) VALUES (
    'current', p_generation_id, p_status, p_session_date, p_synced_at,
    v_provider_min, v_provider_max, v_gainer_count, v_loser_count, p_synced_at
  );

  RETURN v_inserted;
END;
$fn$;

REVOKE ALL ON FUNCTION public.replace_after_hours_generation_v1(uuid, jsonb, date, timestamptz, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.replace_after_hours_generation_v1(uuid, jsonb, date, timestamptz, text) FROM anon;
REVOKE ALL ON FUNCTION public.replace_after_hours_generation_v1(uuid, jsonb, date, timestamptz, text) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.replace_after_hours_generation_v1(uuid, jsonb, date, timestamptz, text) TO service_role;




