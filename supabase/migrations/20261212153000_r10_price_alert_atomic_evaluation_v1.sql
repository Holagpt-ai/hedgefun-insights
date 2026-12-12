-- R10: atomic price-alert trigger persistence, trigger INSERT containment, community waitlist enrollment.

-- ── Price alert trigger integrity ─────────────────────────────────────────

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

CREATE OR REPLACE FUNCTION public.user_price_alert_triggers_client_update_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() = OLD.user_id THEN
    IF NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.alert_id IS DISTINCT FROM OLD.alert_id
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

DROP TRIGGER IF EXISTS user_price_alert_triggers_client_update_guard ON public.user_price_alert_triggers;
CREATE TRIGGER user_price_alert_triggers_client_update_guard
  BEFORE UPDATE ON public.user_price_alert_triggers
  FOR EACH ROW
  EXECUTE FUNCTION public.user_price_alert_triggers_client_update_guard();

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
  v_duplicate boolean := false;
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

  IF p_expected_updated_at IS NOT NULL
     AND v_alert.updated_at IS DISTINCT FROM p_expected_updated_at THEN
    RETURN jsonb_build_object('ok', false, 'code', 'stale_alert_revision');
  END IF;

  IF v_alert.status IS DISTINCT FROM 'active' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'alert_not_active');
  END IF;

  IF p_should_trigger THEN
    IF p_trigger IS NULL OR jsonb_typeof(p_trigger) <> 'object' THEN
      RETURN jsonb_build_object('ok', false, 'code', 'invalid_trigger_payload');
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

    IF v_trigger_id IS NULL THEN
      SELECT id INTO v_trigger_id
      FROM public.user_price_alert_triggers
      WHERE alert_id = p_alert_id
        AND quote_observed_at = NULLIF(p_trigger->>'quote_observed_at', '')::timestamptz
        AND condition_type = p_trigger->>'condition_type'
        AND threshold = (p_trigger->>'threshold')::numeric
        AND observed_price = (p_trigger->>'observed_price')::numeric
      LIMIT 1;
      v_duplicate := v_trigger_id IS NOT NULL;
      IF NOT v_duplicate THEN
        RETURN jsonb_build_object('ok', false, 'code', 'trigger_insert_failed');
      END IF;
    END IF;
  END IF;

  UPDATE public.user_price_alerts
  SET
    last_evaluated_at = coalesce(
      NULLIF(p_observation_patch->>'last_evaluated_at', '')::timestamptz,
      now()
    ),
    last_observed_price = NULLIF(p_observation_patch->>'last_observed_price', '')::numeric,
    reference_price = NULLIF(p_observation_patch->>'reference_price', '')::numeric,
    armed = coalesce((p_observation_patch->>'armed')::boolean, armed),
    status = coalesce(p_observation_patch->>'status', status),
    last_triggered_at = CASE
      WHEN p_should_trigger THEN coalesce(
        NULLIF(p_observation_patch->>'last_triggered_at', '')::timestamptz,
        now()
      )
      ELSE last_triggered_at
    END,
    last_quote_price = NULLIF(p_observation_patch->>'last_quote_price', '')::numeric,
    last_quote_at = NULLIF(p_observation_patch->>'last_quote_at', '')::timestamptz,
    data_latency = coalesce(p_observation_patch->>'data_latency', data_latency),
    market_context = coalesce(p_observation_patch->'market_context', market_context)
  WHERE id = p_alert_id
    AND user_id = p_user_id;

  RETURN jsonb_build_object(
    'ok', true,
    'trigger_id', v_trigger_id,
    'duplicate', v_duplicate,
    'triggered', p_should_trigger AND v_trigger_id IS NOT NULL
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'code', 'evaluation_failed');
END;
$$;

REVOKE ALL ON FUNCTION public.apply_user_price_alert_evaluation_v1(
  uuid, uuid, timestamptz, boolean, jsonb, jsonb
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.apply_user_price_alert_evaluation_v1(
  uuid, uuid, timestamptz, boolean, jsonb, jsonb
) TO service_role;

-- ── Community waitlist (independent of newsletter marketing) ───────────────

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
BEGIN
  IF v_email IS NULL OR v_email = '' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid_email');
  END IF;
  IF p_consent_version IS NULL OR trim(p_consent_version) = '' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'consent_required');
  END IF;

  SELECT * INTO v_existing
  FROM public.community_waitlist_enrollments
  WHERE lower(trim(email)) = v_email
    AND withdrawn_at IS NULL
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object('ok', true, 'status', 'duplicate', 'enrollment_id', v_existing.id);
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
    coalesce(nullif(trim(p_source), ''), 'community_waitlist')
  )
  RETURNING id INTO v_new_id;

  RETURN jsonb_build_object('ok', true, 'status', 'enrolled', 'enrollment_id', v_new_id);
END;
$$;

REVOKE ALL ON FUNCTION public.community_waitlist_enroll_v1(text, uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.community_waitlist_enroll_v1(text, uuid, text, text) TO service_role;