-- R10: atomic price-alert trigger persistence, trigger INSERT containment, community waitlist enrollment.

-- -- Partial JSON observation patches (absent key preserves column) --

CREATE OR REPLACE FUNCTION public.jsonb_patch_timestamptz(
  patch jsonb,
  key text,
  current_val timestamptz
)
RETURNS timestamptz
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN patch IS NULL OR NOT (patch ? key) THEN current_val
    WHEN patch->>key IS NULL OR patch->>key = '' THEN NULL
    ELSE (patch->>key)::timestamptz
  END;
$$;

CREATE OR REPLACE FUNCTION public.jsonb_patch_numeric(
  patch jsonb,
  key text,
  current_val numeric
)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN patch IS NULL OR NOT (patch ? key) THEN current_val
    WHEN patch->>key IS NULL OR patch->>key = '' THEN NULL
    ELSE (patch->>key)::numeric
  END;
$$;

CREATE OR REPLACE FUNCTION public.jsonb_patch_boolean(
  patch jsonb,
  key text,
  current_val boolean
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN patch IS NULL OR NOT (patch ? key) THEN current_val
  ELSE coalesce((patch->>key)::boolean, current_val)
  END;
$$;

CREATE OR REPLACE FUNCTION public.jsonb_patch_text(
  patch jsonb,
  key text,
  current_val text
)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN patch IS NULL OR NOT (patch ? key) THEN current_val
    WHEN patch->>key IS NULL THEN NULL
    ELSE patch->>key
  END;
$$;

CREATE OR REPLACE FUNCTION public.jsonb_patch_jsonb(
  patch jsonb,
  key text,
  current_val jsonb
)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN patch IS NULL OR NOT (patch ? key) THEN current_val
    WHEN patch->key = 'null'::jsonb THEN '{}'::jsonb
    ELSE coalesce(patch->key, current_val)
  END;
$$;

REVOKE ALL ON FUNCTION public.jsonb_patch_timestamptz(jsonb, text, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.jsonb_patch_timestamptz(jsonb, text, timestamptz) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.jsonb_patch_timestamptz(jsonb, text, timestamptz) TO service_role;

REVOKE ALL ON FUNCTION public.jsonb_patch_numeric(jsonb, text, numeric) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.jsonb_patch_numeric(jsonb, text, numeric) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.jsonb_patch_numeric(jsonb, text, numeric) TO service_role;

REVOKE ALL ON FUNCTION public.jsonb_patch_boolean(jsonb, text, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.jsonb_patch_boolean(jsonb, text, boolean) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.jsonb_patch_boolean(jsonb, text, boolean) TO service_role;

REVOKE ALL ON FUNCTION public.jsonb_patch_text(jsonb, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.jsonb_patch_text(jsonb, text, text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.jsonb_patch_text(jsonb, text, text) TO service_role;

REVOKE ALL ON FUNCTION public.jsonb_patch_jsonb(jsonb, text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.jsonb_patch_jsonb(jsonb, text, jsonb) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.jsonb_patch_jsonb(jsonb, text, jsonb) TO service_role;

-- Read-only pre-apply: historical duplicate crossing rows block unique index creation.
CREATE OR REPLACE FUNCTION public.check_user_price_alert_triggers_unique_index_v1()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  v_groups bigint;
BEGIN
  SELECT count(*)::bigint INTO v_groups
  FROM (
    SELECT 1
    FROM public.user_price_alert_triggers
    WHERE delivery_status IN ('pending', 'delivered')
    GROUP BY alert_id, quote_observed_at, condition_type, threshold, observed_price
    HAVING count(*) > 1
  ) d;

  RETURN jsonb_build_object(
    'ok', v_groups = 0,
    'duplicate_groups', v_groups
  );
END;
$$;

REVOKE ALL ON FUNCTION public.check_user_price_alert_triggers_unique_index_v1() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.check_user_price_alert_triggers_unique_index_v1() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_user_price_alert_triggers_unique_index_v1() TO service_role;

CREATE UNIQUE INDEX IF NOT EXISTS user_price_alert_triggers_crossing_uidx
  ON public.user_price_alert_triggers (
    alert_id,
    quote_observed_at,
    condition_type,
    threshold,
    observed_price
  )
  WHERE delivery_status IN ('pending', 'delivered');

REVOKE INSERT ON TABLE public.user_price_alert_triggers FROM authenticated;
REVOKE DELETE ON TABLE public.user_price_alert_triggers FROM authenticated;
REVOKE UPDATE ON TABLE public.user_price_alert_triggers FROM authenticated;
REVOKE TRUNCATE ON TABLE public.user_price_alert_triggers FROM authenticated;

GRANT SELECT ON TABLE public.user_price_alert_triggers TO authenticated;
GRANT UPDATE (seen_at) ON TABLE public.user_price_alert_triggers TO authenticated;

CREATE OR REPLACE FUNCTION public.user_price_alert_triggers_client_update_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() = OLD.user_id THEN
    IF NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.alert_id IS DISTINCT FROM OLD.alert_id
       OR NEW.id IS DISTINCT FROM OLD.id
       OR NEW.symbol IS DISTINCT FROM OLD.symbol
       OR NEW.condition_type IS DISTINCT FROM OLD.condition_type
       OR NEW.threshold IS DISTINCT FROM OLD.threshold
       OR NEW.observed_price IS DISTINCT FROM OLD.observed_price
       OR NEW.observed_move_pct IS DISTINCT FROM OLD.observed_move_pct
       OR NEW.quote_observed_at IS DISTINCT FROM OLD.quote_observed_at
       OR NEW.data_latency IS DISTINCT FROM OLD.data_latency
       OR NEW.market_context IS DISTINCT FROM OLD.market_context
       OR NEW.delivery_channel IS DISTINCT FROM OLD.delivery_channel
       OR NEW.delivery_status IS DISTINCT FROM OLD.delivery_status
       OR NEW.delivery_error IS DISTINCT FROM OLD.delivery_error
       OR NEW.triggered_at IS DISTINCT FROM OLD.triggered_at
    THEN
      RAISE EXCEPTION 'forbidden_trigger_field_update' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.user_price_alert_triggers_client_update_guard() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.user_price_alert_triggers_client_update_guard() FROM anon, authenticated;

DROP TRIGGER IF EXISTS user_price_alert_triggers_client_update_guard ON public.user_price_alert_triggers;
CREATE TRIGGER user_price_alert_triggers_client_update_guard
  BEFORE UPDATE ON public.user_price_alert_triggers
  FOR EACH ROW
  EXECUTE FUNCTION public.user_price_alert_triggers_client_update_guard();

-- -- User alert configuration guards --

CREATE OR REPLACE FUNCTION public.user_price_alerts_client_insert_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() = NEW.user_id THEN
    NEW.last_evaluated_at := NULL;
    NEW.last_observed_price := NULL;
    NEW.last_triggered_at := NULL;
    NEW.last_quote_price := NULL;
    NEW.last_quote_at := NULL;
    NEW.data_latency := 'unknown';
    NEW.market_context := '{}'::jsonb;
    NEW.armed := coalesce(NEW.armed, true);
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.user_price_alerts_client_insert_guard() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.user_price_alerts_client_insert_guard() FROM anon, authenticated;

DROP TRIGGER IF EXISTS user_price_alerts_client_insert_guard ON public.user_price_alerts;
CREATE TRIGGER user_price_alerts_client_insert_guard
  BEFORE INSERT ON public.user_price_alerts
  FOR EACH ROW
  EXECUTE FUNCTION public.user_price_alerts_client_insert_guard();

CREATE OR REPLACE FUNCTION public.user_price_alerts_client_update_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() = OLD.user_id THEN
    IF NEW.last_evaluated_at IS DISTINCT FROM OLD.last_evaluated_at
       OR NEW.last_observed_price IS DISTINCT FROM OLD.last_observed_price
       OR NEW.last_triggered_at IS DISTINCT FROM OLD.last_triggered_at
       OR NEW.last_quote_price IS DISTINCT FROM OLD.last_quote_price
       OR NEW.last_quote_at IS DISTINCT FROM OLD.last_quote_at
       OR NEW.data_latency IS DISTINCT FROM OLD.data_latency
       OR NEW.market_context IS DISTINCT FROM OLD.market_context
       OR NEW.armed IS DISTINCT FROM OLD.armed
    THEN
      RAISE EXCEPTION 'forbidden_alert_field_update' USING ERRCODE = '42501';
    END IF;

    IF NEW.symbol IS DISTINCT FROM OLD.symbol
       OR NEW.condition_type IS DISTINCT FROM OLD.condition_type
       OR NEW.threshold IS DISTINCT FROM OLD.threshold
    THEN
      NEW.last_observed_price := NULL;
      NEW.last_quote_price := NULL;
      NEW.last_quote_at := NULL;
      NEW.last_evaluated_at := NULL;
      NEW.last_triggered_at := NULL;
      NEW.armed := true;

      IF NEW.condition_type NOT LIKE 'percent_move%' THEN
        NEW.reference_price := NULL;
      ELSIF NEW.symbol IS DISTINCT FROM OLD.symbol
         OR NEW.condition_type IS DISTINCT FROM OLD.condition_type
         OR (NEW.threshold IS DISTINCT FROM OLD.threshold
             AND NEW.reference_price IS NOT DISTINCT FROM OLD.reference_price)
      THEN
        NEW.reference_price := NULL;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.user_price_alerts_client_update_guard() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.user_price_alerts_client_update_guard() FROM anon, authenticated;

DROP TRIGGER IF EXISTS user_price_alerts_client_update_guard ON public.user_price_alerts;
CREATE TRIGGER user_price_alerts_client_update_guard
  BEFORE UPDATE ON public.user_price_alerts
  FOR EACH ROW
  EXECUTE FUNCTION public.user_price_alerts_client_update_guard();

REVOKE UPDATE ON TABLE public.user_price_alerts FROM authenticated;
GRANT UPDATE (
  symbol,
  condition_type,
  threshold,
  reference_price,
  note,
  status,
  recurrence,
  cooldown_minutes
) ON TABLE public.user_price_alerts TO authenticated;

REVOKE TRUNCATE ON TABLE public.user_price_alerts FROM authenticated;

CREATE OR REPLACE FUNCTION public.apply_user_price_alert_evaluation_v1(
  p_alert_id uuid,
  p_user_id uuid,
  p_expected_updated_at timestamptz,
  p_should_trigger boolean,
  p_trigger jsonb,
  p_observation_patch jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_alert public.user_price_alerts%ROWTYPE;
  v_trigger_id uuid;
  v_trigger_inserted boolean := false;
  v_trigger_duplicate boolean := false;
  v_patch jsonb := coalesce(p_observation_patch, '{}'::jsonb);
BEGIN
  IF p_user_id IS NULL OR p_alert_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid_request');
  END IF;

  SELECT * INTO v_alert
  FROM public.user_price_alerts
  WHERE id = p_alert_id
    AND user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'alert_not_found');
  END IF;

  IF p_expected_updated_at IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid_revision');
  END IF;

  IF v_alert.updated_at IS DISTINCT FROM p_expected_updated_at THEN
    RETURN jsonb_build_object('ok', false, 'code', 'stale_alert_revision');
  END IF;

  IF v_alert.status IS DISTINCT FROM 'active' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'alert_not_active');
  END IF;

  IF p_should_trigger THEN
    IF p_trigger IS NULL OR jsonb_typeof(p_trigger) <> 'object' THEN
      RETURN jsonb_build_object('ok', false, 'code', 'invalid_trigger_payload');
    END IF;

    IF NULLIF(p_trigger->>'quote_observed_at', '') IS NULL THEN
      RETURN jsonb_build_object('ok', false, 'code', 'invalid_trigger_observation');
    END IF;

    INSERT INTO public.user_price_alert_triggers (
      alert_id,
      user_id,
      symbol,
      condition_type,
      threshold,
      observed_price,
      observed_move_pct,
      quote_observed_at,
      data_latency,
      market_context,
      delivery_channel,
      delivery_status,
      delivery_error,
      triggered_at
    )
    VALUES (
      p_alert_id,
      p_user_id,
      p_trigger->>'symbol',
      p_trigger->>'condition_type',
      (p_trigger->>'threshold')::numeric,
      (p_trigger->>'observed_price')::numeric,
      NULLIF(p_trigger->>'observed_move_pct', '')::numeric,
      NULLIF(p_trigger->>'quote_observed_at', '')::timestamptz,
      coalesce(p_trigger->>'data_latency', 'unknown'),
      coalesce(p_trigger->'market_context', '{}'::jsonb),
      coalesce(p_trigger->>'delivery_channel', 'in_app'),
      'delivered',
      NULL,
      coalesce(
        NULLIF(p_trigger->>'triggered_at', '')::timestamptz,
        now()
      )
    )
    ON CONFLICT (
      alert_id,
      quote_observed_at,
      condition_type,
      threshold,
      observed_price
    ) WHERE delivery_status IN ('pending', 'delivered')
    DO NOTHING
    RETURNING id INTO v_trigger_id;

    IF v_trigger_id IS NOT NULL THEN
      v_trigger_inserted := true;
    ELSE
      SELECT id INTO v_trigger_id
      FROM public.user_price_alert_triggers
      WHERE alert_id = p_alert_id
        AND quote_observed_at = NULLIF(p_trigger->>'quote_observed_at', '')::timestamptz
        AND condition_type = p_trigger->>'condition_type'
        AND threshold = (p_trigger->>'threshold')::numeric
        AND observed_price = (p_trigger->>'observed_price')::numeric
        AND delivery_status IN ('pending', 'delivered')
      LIMIT 1;
      v_trigger_duplicate := v_trigger_id IS NOT NULL;
      IF NOT v_trigger_duplicate THEN
        RETURN jsonb_build_object('ok', false, 'code', 'trigger_insert_failed');
      END IF;
      v_patch := v_patch
        - 'last_triggered_at'
        - 'status'
        - 'last_observed_price'
        - 'reference_price'
        - 'last_quote_price'
        - 'last_quote_at'
        - 'armed'
        - 'data_latency'
        - 'market_context';
    END IF;
  END IF;

  IF v_patch ? 'reset_observation_baseline' AND (v_patch->>'reset_observation_baseline')::boolean IS TRUE THEN
    v_patch := v_patch
      || jsonb_build_object(
        'last_observed_price', null,
        'reference_price', null,
        'last_quote_price', null,
        'last_quote_at', null,
        'armed', true
      );
  END IF;

  UPDATE public.user_price_alerts
  SET
    last_evaluated_at = coalesce(
      public.jsonb_patch_timestamptz(v_patch, 'last_evaluated_at', last_evaluated_at),
      now()
    ),
    last_observed_price = public.jsonb_patch_numeric(v_patch, 'last_observed_price', last_observed_price),
    reference_price = public.jsonb_patch_numeric(v_patch, 'reference_price', reference_price),
    armed = public.jsonb_patch_boolean(v_patch, 'armed', armed),
    status = coalesce(public.jsonb_patch_text(v_patch, 'status', status), status),
    last_triggered_at = CASE
      WHEN v_trigger_inserted THEN coalesce(
        public.jsonb_patch_timestamptz(v_patch, 'last_triggered_at', last_triggered_at),
        now()
      )
      ELSE last_triggered_at
    END,
    last_quote_price = public.jsonb_patch_numeric(v_patch, 'last_quote_price', last_quote_price),
    last_quote_at = public.jsonb_patch_timestamptz(v_patch, 'last_quote_at', last_quote_at),
    data_latency = coalesce(public.jsonb_patch_text(v_patch, 'data_latency', data_latency), data_latency),
    market_context = public.jsonb_patch_jsonb(v_patch, 'market_context', market_context)
  WHERE id = p_alert_id
    AND user_id = p_user_id;

  RETURN jsonb_build_object(
    'ok', true,
    'trigger_id', v_trigger_id,
    'trigger_outcome', CASE
      WHEN NOT p_should_trigger THEN 'none'
      WHEN v_trigger_inserted THEN 'inserted'
      WHEN v_trigger_duplicate THEN 'duplicate'
      ELSE 'failed'
    END,
    'duplicate', v_trigger_duplicate,
    'newly_triggered', v_trigger_inserted,
    'triggered', v_trigger_inserted
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'code', 'evaluation_failed');
END;
$$;

REVOKE ALL ON FUNCTION public.apply_user_price_alert_evaluation_v1(
  uuid, uuid, timestamptz, boolean, jsonb, jsonb
) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.apply_user_price_alert_evaluation_v1(
  uuid, uuid, timestamptz, boolean, jsonb, jsonb
) FROM anon, authenticated;

GRANT EXECUTE ON FUNCTION public.apply_user_price_alert_evaluation_v1(
  uuid, uuid, timestamptz, boolean, jsonb, jsonb
) TO service_role;

-- -- Community waitlist (independent of newsletter marketing) --

CREATE TABLE IF NOT EXISTS public.community_waitlist_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  consent_version text NOT NULL,
  consented_at timestamptz NOT NULL DEFAULT now(),
  withdrawn_at timestamptz,
  source text NOT NULL DEFAULT 'community_waitlist',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT community_waitlist_email_format CHECK (
    email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$'
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS community_waitlist_enrollments_email_active_uidx
  ON public.community_waitlist_enrollments (lower(trim(email)))
  WHERE withdrawn_at IS NULL;

ALTER TABLE public.community_waitlist_enrollments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.community_waitlist_enrollments FROM PUBLIC;
REVOKE ALL ON TABLE public.community_waitlist_enrollments FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.community_waitlist_enrollments TO service_role;

CREATE OR REPLACE FUNCTION public.touch_community_waitlist_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.touch_community_waitlist_updated_at() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.touch_community_waitlist_updated_at() FROM anon, authenticated;

DROP TRIGGER IF EXISTS community_waitlist_enrollments_updated_at ON public.community_waitlist_enrollments;
CREATE TRIGGER community_waitlist_enrollments_updated_at
  BEFORE UPDATE ON public.community_waitlist_enrollments
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_community_waitlist_updated_at();

CREATE OR REPLACE FUNCTION public.community_waitlist_enroll_v1(
  p_email text,
  p_user_id uuid,
  p_consent_version text,
  p_source text DEFAULT 'community_waitlist'
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_email text := lower(trim(p_email));
  v_existing public.community_waitlist_enrollments%ROWTYPE;
  v_new_id uuid;
  v_source text := coalesce(nullif(trim(p_source), ''), 'community_waitlist');
BEGIN
  IF p_user_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'auth_required');
  END IF;
  IF v_email IS NULL OR v_email = '' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid_email');
  END IF;
  IF p_consent_version IS NULL OR trim(p_consent_version) = '' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'consent_required');
  END IF;
  IF v_source <> 'community_waitlist' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid_source');
  END IF;

  INSERT INTO public.community_waitlist_enrollments (
    email,
    user_id,
    consent_version,
    source
  )
  VALUES (
    v_email,
    p_user_id,
    p_consent_version,
    v_source
  )
  ON CONFLICT ((lower(trim(email)))) WHERE (withdrawn_at IS NULL)
  DO NOTHING
  RETURNING id INTO v_new_id;

  IF v_new_id IS NOT NULL THEN
    RETURN jsonb_build_object('ok', true, 'status', 'enrolled', 'enrollment_id', v_new_id);
  END IF;

  SELECT * INTO v_existing
  FROM public.community_waitlist_enrollments
  WHERE lower(trim(email)) = v_email
    AND withdrawn_at IS NULL
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object('ok', true, 'status', 'duplicate', 'enrollment_id', v_existing.id);
  END IF;

  RETURN jsonb_build_object('ok', false, 'code', 'enrollment_failed');
END;
$$;

CREATE OR REPLACE FUNCTION public.community_waitlist_withdraw_v1(
  p_user_id uuid,
  p_email text
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_email text := lower(trim(p_email));
  v_id uuid;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'auth_required');
  END IF;
  IF v_email IS NULL OR v_email = '' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid_email');
  END IF;

  UPDATE public.community_waitlist_enrollments
  SET withdrawn_at = now()
  WHERE user_id = p_user_id
    AND lower(trim(email)) = v_email
    AND withdrawn_at IS NULL
  RETURNING id INTO v_id;

  IF v_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'not_enrolled');
  END IF;

  RETURN jsonb_build_object('ok', true, 'status', 'withdrawn', 'enrollment_id', v_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.community_waitlist_withdraw_all_for_user_v1(
  p_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_count int;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'auth_required');
  END IF;

  UPDATE public.community_waitlist_enrollments
  SET withdrawn_at = now()
  WHERE user_id = p_user_id
    AND withdrawn_at IS NULL;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN jsonb_build_object('ok', true, 'status', 'withdrawn', 'withdrawn_count', v_count);
END;
$$;

REVOKE ALL ON FUNCTION public.community_waitlist_enroll_v1(text, uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.community_waitlist_enroll_v1(text, uuid, text, text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.community_waitlist_enroll_v1(text, uuid, text, text) TO service_role;

REVOKE ALL ON FUNCTION public.community_waitlist_withdraw_v1(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.community_waitlist_withdraw_v1(uuid, text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.community_waitlist_withdraw_v1(uuid, text) TO service_role;

REVOKE ALL ON FUNCTION public.community_waitlist_withdraw_all_for_user_v1(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.community_waitlist_withdraw_all_for_user_v1(uuid) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.community_waitlist_withdraw_all_for_user_v1(uuid) TO service_role;