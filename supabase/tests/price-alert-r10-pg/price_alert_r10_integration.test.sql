-- R10 price-alert RPC integration assertions (embedded PostgreSQL).

DO $assert$
DECLARE
  v jsonb;
  v_alert_id uuid;
  v_updated_at timestamptz;
  v_obs numeric;
  v_ref numeric;
  v_quote numeric;
BEGIN
  INSERT INTO public.user_price_alerts (
    id, user_id, symbol, condition_type, threshold, reference_price,
    last_observed_price, last_quote_price, last_quote_at, status, armed
  ) VALUES (
    'b0000000-0000-4000-8000-000000000001',
    'a0000000-0000-4000-8000-000000000001',
    'AAPL', 'price_above', 100, 90, 95, 94,
    '2026-12-12T14:00:00+00', 'active', true
  ) RETURNING updated_at INTO v_updated_at;

  v := public.apply_user_price_alert_evaluation_v1(
    'b0000000-0000-4000-8000-000000000001',
    'a0000000-0000-4000-8000-000000000001',
    v_updated_at,
  true,
    jsonb_build_object(
      'symbol', 'AAPL',
      'condition_type', 'price_above',
      'threshold', 100,
      'observed_price', 101,
      'quote_observed_at', '2026-12-12T15:00:00+00',
      'data_latency', 'live_delayed'
    ),
    jsonb_build_object(
      'last_evaluated_at', '2026-12-12T15:00:01+00',
      'last_observed_price', 101,
      'reference_price', 90,
      'last_quote_price', 101,
      'last_quote_at', '2026-12-12T15:00:00+00',
      'armed', false,
      'status', 'paused'
    )
  );
  IF (v->>'ok')::boolean IS NOT TRUE OR v->>'trigger_outcome' <> 'inserted' OR (v->>'newly_triggered')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'atomic eval insert failed: %', v;
  END IF;
  IF (SELECT status FROM public.user_price_alerts WHERE id = 'b0000000-0000-4000-8000-000000000001') <> 'paused' THEN
    RAISE EXCEPTION 'observation patch status not applied';
  END IF;

  SELECT updated_at INTO v_updated_at FROM public.user_price_alerts WHERE id = 'b0000000-0000-4000-8000-000000000001';

  v := public.apply_user_price_alert_evaluation_v1(
    'b0000000-0000-4000-8000-000000000001',
    'a0000000-0000-4000-8000-000000000001',
    v_updated_at,
    true,
    jsonb_build_object(
      'symbol', 'AAPL',
      'condition_type', 'price_above',
      'threshold', 100,
      'observed_price', 101,
      'quote_observed_at', '2026-12-12T15:00:00+00',
      'data_latency', 'live_delayed'
    ),
    jsonb_build_object('last_evaluated_at', '2026-12-12T15:00:02+00')
  );
  IF v->>'trigger_outcome' <> 'duplicate' OR (v->>'newly_triggered')::boolean IS TRUE THEN
    RAISE EXCEPTION 'duplicate trigger misclassified: %', v;
  END IF;
  IF (SELECT last_observed_price FROM public.user_price_alerts WHERE id = 'b0000000-0000-4000-8000-000000000001') <> 101 THEN
    RAISE EXCEPTION 'duplicate replay overwrote trusted observation';
  END IF;

  INSERT INTO public.user_price_alerts (
    id, user_id, symbol, condition_type, threshold,
    last_observed_price, reference_price, last_quote_price, last_quote_at
  ) VALUES (
    'b0000000-0000-4000-8000-000000000002',
    'a0000000-0000-4000-8000-000000000001',
    'MSFT', 'price_above', 50, 49, 48, 47, '2026-12-12T12:00:00+00'
  );
  SELECT updated_at INTO v_updated_at FROM public.user_price_alerts WHERE id = 'b0000000-0000-4000-8000-000000000002';

  v := public.apply_user_price_alert_evaluation_v1(
    'b0000000-0000-4000-8000-000000000002',
    'a0000000-0000-4000-8000-000000000001',
    v_updated_at,
    false,
    NULL,
    jsonb_build_object('last_evaluated_at', '2026-12-12T15:01:00+00')
  );
  SELECT last_observed_price, reference_price, last_quote_price
    INTO v_obs, v_ref, v_quote
  FROM public.user_price_alerts WHERE id = 'b0000000-0000-4000-8000-000000000002';
  IF v_obs IS DISTINCT FROM 49::numeric THEN
    RAISE EXCEPTION 'missing patch keys erased last_observed_price';
  END IF;
  IF v_ref IS DISTINCT FROM 48::numeric THEN
    RAISE EXCEPTION 'missing patch keys erased reference_price';
  END IF;
  IF (SELECT last_quote_price FROM public.user_price_alerts WHERE id = 'b0000000-0000-4000-8000-000000000002') IS DISTINCT FROM 47::numeric THEN
    RAISE EXCEPTION 'missing patch keys erased last_quote_price';
  END IF;

  v := public.apply_user_price_alert_evaluation_v1(
    'b0000000-0000-4000-8000-000000000002',
    'a0000000-0000-4000-8000-000000000001',
    '2026-01-01T00:00:00+00'::timestamptz,
    false,
    NULL,
    jsonb_build_object('last_evaluated_at', '2026-12-12T15:02:00+00')
  );
  IF v->>'code' <> 'stale_alert_revision' THEN
    RAISE EXCEPTION 'expected stale revision, got %', v;
  END IF;

  SELECT updated_at INTO v_updated_at FROM public.user_price_alerts WHERE id = 'b0000000-0000-4000-8000-000000000002';
  v := public.apply_user_price_alert_evaluation_v1(
    'b0000000-0000-4000-8000-000000000002',
    'a0000000-0000-4000-8000-000000000001',
    NULL,
    false,
    NULL,
    jsonb_build_object('last_evaluated_at', '2026-12-12T15:02:30+00')
  );
  IF v->>'code' <> 'invalid_revision' THEN
    RAISE EXCEPTION 'expected invalid_revision, got %', v;
  END IF;

  UPDATE public.user_price_alerts SET status = 'paused' WHERE id = 'b0000000-0000-4000-8000-000000000002';
  SELECT updated_at INTO v_updated_at FROM public.user_price_alerts WHERE id = 'b0000000-0000-4000-8000-000000000002';
  v := public.apply_user_price_alert_evaluation_v1(
    'b0000000-0000-4000-8000-000000000002',
    'a0000000-0000-4000-8000-000000000001',
    v_updated_at,
    false,
    NULL,
    jsonb_build_object('last_evaluated_at', '2026-12-12T15:03:00+00')
  );
  IF v->>'code' <> 'alert_not_active' THEN
    RAISE EXCEPTION 'paused alert should reject, got %', v;
  END IF;

  v := public.apply_user_price_alert_evaluation_v1(
    'b0000000-0000-4000-8000-000000000002',
    'a0000000-0000-4000-8000-000000000002',
    v_updated_at,
    false,
    NULL,
    jsonb_build_object('last_evaluated_at', '2026-12-12T15:04:00+00')
  );
  IF v->>'code' <> 'alert_not_found' THEN
    RAISE EXCEPTION 'cross-user access should fail, got %', v;
  END IF;

  IF has_function_privilege('authenticated', 'public.apply_user_price_alert_evaluation_v1(uuid, uuid, timestamptz, boolean, jsonb, jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated may not EXECUTE evaluation RPC';
  END IF;
  IF has_table_privilege('authenticated', 'public.user_price_alert_triggers', 'INSERT') THEN
    RAISE EXCEPTION 'authenticated may not INSERT triggers';
  END IF;
  IF has_table_privilege('authenticated', 'public.user_price_alerts', 'TRUNCATE') THEN
    RAISE EXCEPTION 'authenticated may not TRUNCATE alerts';
  END IF;

  PERFORM public.price_alert_r10_ci_auth('a0000000-0000-4000-8000-000000000001');
  SET LOCAL ROLE authenticated;
  BEGIN
    UPDATE public.user_price_alerts
    SET last_observed_price = 1
    WHERE id = 'b0000000-0000-4000-8000-000000000001';
    RAISE EXCEPTION 'forged last_observed_price should be denied';
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
    WHEN OTHERS THEN
      IF SQLERRM NOT LIKE '%forbidden_alert_field_update%' THEN
        RAISE;
      END IF;
  END;
  BEGIN
    INSERT INTO public.user_price_alert_triggers (
      alert_id, user_id, symbol, condition_type, threshold, observed_price, data_latency
    ) VALUES (
      'b0000000-0000-4000-8000-000000000001',
      'a0000000-0000-4000-8000-000000000001',
      'AAPL', 'price_above', 100, 200, 'live_delayed'
    );
    RAISE EXCEPTION 'forged trigger insert should be denied';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  RESET ROLE;

  v := public.community_waitlist_enroll_v1(
    'trader@example.com',
    NULL,
    'community-waitlist-v1',
    'community_waitlist'
  );
  IF v->>'code' <> 'auth_required' THEN
    RAISE EXCEPTION 'anonymous community enroll must require auth';
  END IF;

  v := public.community_waitlist_enroll_v1(
    'trader@example.com',
    'a0000000-0000-4000-8000-000000000001',
    'community-waitlist-v1',
    'community_waitlist'
  );
  IF v->>'status' <> 'enrolled' THEN
    RAISE EXCEPTION 'enroll failed %', v;
  END IF;

  v := public.community_waitlist_enroll_v1(
    'trader@example.com',
    'a0000000-0000-4000-8000-000000000001',
    'community-waitlist-v1',
    'community_waitlist'
  );
  IF v->>'status' <> 'duplicate' THEN
    RAISE EXCEPTION 'duplicate enroll expected %', v;
  END IF;

  v := public.community_waitlist_withdraw_v1(
    'a0000000-0000-4000-8000-000000000001',
    'trader@example.com'
  );
  IF v->>'status' <> 'withdrawn' THEN
    RAISE EXCEPTION 'withdraw failed %', v;
  END IF;

  IF has_function_privilege('authenticated', 'public.community_waitlist_enroll_v1(text, uuid, text, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated may not execute community enroll';
  END IF;
  IF has_table_privilege('authenticated', 'public.community_waitlist_enrollments', 'TRUNCATE') THEN
    RAISE EXCEPTION 'authenticated may not TRUNCATE community enrollments';
  END IF;
  IF has_table_privilege('authenticated', 'public.community_waitlist_enrollments', 'SELECT')
     OR has_table_privilege('authenticated', 'public.community_waitlist_enrollments', 'INSERT')
     OR has_table_privilege('authenticated', 'public.community_waitlist_enrollments', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.community_waitlist_enrollments', 'DELETE') THEN
    RAISE EXCEPTION 'authenticated may not access community_waitlist_enrollments';
  END IF;
  IF has_table_privilege('anon', 'public.community_waitlist_enrollments', 'SELECT')
     OR has_table_privilege('anon', 'public.community_waitlist_enrollments', 'INSERT')
     OR has_function_privilege('anon', 'public.community_waitlist_enroll_v1(text, uuid, text, text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.community_waitlist_withdraw_all_for_user_v1(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon/authenticated community ACL leak';
  END IF;

  v := public.check_user_price_alert_triggers_unique_index_v1();
  IF (v->>'ok')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'unique index preflight failed in clean test db: %', v;
  END IF;

  INSERT INTO public.user_price_alerts (
    id, user_id, symbol, condition_type, threshold, recurrence,
    last_observed_price, last_quote_at
  ) VALUES (
    'b0000000-0000-4000-8000-000000000003',
    'a0000000-0000-4000-8000-000000000001',
    'TSLA', 'price_above', 20, 'one_time', 19, '2026-12-12T10:00:00+00'
  );
  SELECT updated_at INTO v_updated_at FROM public.user_price_alerts WHERE id = 'b0000000-0000-4000-8000-000000000003';

  v := public.apply_user_price_alert_evaluation_v1(
    'b0000000-0000-4000-8000-000000000003',
    'a0000000-0000-4000-8000-000000000001',
    v_updated_at,
    true,
    jsonb_build_object(
      'symbol', 'TSLA',
      'condition_type', 'price_above',
      'threshold', 20,
      'observed_price', -1,
      'quote_observed_at', '2026-12-12T16:00:00+00',
      'data_latency', 'live_delayed'
    ),
    jsonb_build_object('last_evaluated_at', '2026-12-12T16:00:01+00', 'status', 'paused')
  );
  IF v->>'code' <> 'evaluation_failed' THEN
    RAISE EXCEPTION 'forced trigger failure expected evaluation_failed, got %', v;
  END IF;
  IF (SELECT status FROM public.user_price_alerts WHERE id = 'b0000000-0000-4000-8000-000000000003') <> 'active' THEN
    RAISE EXCEPTION 'one-time alert status must roll back when trigger insert fails';
  END IF;
  IF (SELECT count(*) FROM public.user_price_alert_triggers WHERE alert_id = 'b0000000-0000-4000-8000-000000000003') > 0 THEN
    RAISE EXCEPTION 'failed trigger insert must not persist trigger row';
  END IF;

  INSERT INTO public.user_price_alerts (
    id, user_id, symbol, condition_type, threshold, reference_price
  ) VALUES (
    'b0000000-0000-4000-8000-000000000004',
    'a0000000-0000-4000-8000-000000000001',
    'AAPL', 'percent_move_up', 5, 180
  );
  PERFORM public.price_alert_r10_ci_auth('a0000000-0000-4000-8000-000000000001');
  SET LOCAL ROLE authenticated;
  UPDATE public.user_price_alerts
  SET symbol = 'MSFT'
  WHERE id = 'b0000000-0000-4000-8000-000000000004';
  IF (SELECT reference_price FROM public.user_price_alerts WHERE id = 'b0000000-0000-4000-8000-000000000004') IS NOT NULL THEN
    RAISE EXCEPTION 'percent_move symbol change must clear stale reference_price';
  END IF;
  UPDATE public.user_price_alerts
  SET symbol = 'GOOG', reference_price = 42
  WHERE id = 'b0000000-0000-4000-8000-000000000004';
  IF (SELECT reference_price FROM public.user_price_alerts WHERE id = 'b0000000-0000-4000-8000-000000000004') <> 42::numeric THEN
    RAISE EXCEPTION 'explicit reference_price should persist for new percent_move config';
  END IF;
  UPDATE public.user_price_alerts
  SET symbol = 'F', condition_type = 'price_below'
  WHERE id = 'b0000000-0000-4000-8000-000000000003';
  IF (SELECT last_observed_price FROM public.user_price_alerts WHERE id = 'b0000000-0000-4000-8000-000000000003') IS NOT NULL THEN
    RAISE EXCEPTION 'symbol/condition change must reset observation baseline';
  END IF;
  RESET ROLE;

  SELECT updated_at INTO v_updated_at FROM public.user_price_alerts WHERE id = 'b0000000-0000-4000-8000-000000000001';
  SELECT count(*) INTO v_obs FROM public.user_price_alert_triggers WHERE alert_id = 'b0000000-0000-4000-8000-000000000001';
  IF v_obs::int < 1 THEN
    RAISE EXCEPTION 'expected trigger row for seen_at test';
  END IF;
  PERFORM public.price_alert_r10_ci_auth('a0000000-0000-4000-8000-000000000001');
  SET LOCAL ROLE authenticated;
  UPDATE public.user_price_alert_triggers
  SET seen_at = now()
  WHERE alert_id = 'b0000000-0000-4000-8000-000000000001';
  RESET ROLE;
END;
$assert$;