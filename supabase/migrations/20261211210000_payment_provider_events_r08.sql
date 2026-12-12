-- R08: payment webhook dedup + atomic entitlement application (mandatory before webhook activation).
-- NOT applied from Cursor — owner/Lovable only. Production ledger remains 92 until applied.

CREATE TABLE IF NOT EXISTS public.payment_provider_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  event_id text NOT NULL,
  observed_at timestamptz NOT NULL,
  event_type text,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  processing_state text NOT NULL DEFAULT 'received'
    CHECK (processing_state IN (
      'received',
      'applied',
      'ignored',
      'failed',
      'pending_reconciliation'
    )),
  outcome_code text,
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payment_provider_events_provider_event_id_key UNIQUE (provider, event_id)
);

CREATE INDEX IF NOT EXISTS payment_provider_events_user_id_idx
  ON public.payment_provider_events (user_id);

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS payment_last_provider_event_at timestamptz,
  ADD COLUMN IF NOT EXISTS payment_last_provider_event_id text;

ALTER TABLE public.payment_provider_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "payment_provider_events_deny_authenticated"
  ON public.payment_provider_events
  FOR ALL
  TO authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY "payment_provider_events_deny_anon"
  ON public.payment_provider_events
  FOR ALL
  TO anon
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON TABLE public.payment_provider_events FROM PUBLIC;
REVOKE ALL ON TABLE public.payment_provider_events FROM anon;
REVOKE ALL ON TABLE public.payment_provider_events FROM authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.payment_provider_events TO service_role;

COMMENT ON TABLE public.payment_provider_events IS
  'Durable payment webhook store; entitlement changes must run through apply_payment_provider_event_v1.';

CREATE OR REPLACE FUNCTION public.apply_payment_provider_event_v1(payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_provider text := NULLIF(trim(payload->>'provider'), '');
  v_event_id text := NULLIF(trim(payload->>'event_id'), '');
  v_observed_at timestamptz := (payload->>'observed_at')::timestamptz;
  v_user_id uuid := NULLIF(payload->>'user_id', '')::uuid;
  v_customer_id text := NULLIF(trim(payload->>'provider_customer_id'), '');
  v_subscription_id text := NULLIF(trim(payload->>'provider_subscription_id'), '');
  v_billable_plan text := NULLIF(trim(payload->>'billable_plan'), '');
  v_sub_status text := NULLIF(trim(payload->>'subscription_status'), '');
  v_profile_plan text;
  v_grant boolean := COALESCE((payload->>'grant_entitlement')::boolean, false);
  v_period_end timestamptz := NULLIF(payload->>'period_end', '')::timestamptz;
  v_period_start timestamptz := NULLIF(payload->>'period_start', '')::timestamptz;
  v_cancel_at_period_end boolean := COALESCE((payload->>'cancel_at_period_end')::boolean, false);
  v_existing_state text;
  v_profile public.profiles%ROWTYPE;
  v_last_at timestamptz;
  v_last_id text;
BEGIN
  IF v_provider IS NULL OR v_event_id IS NULL OR v_observed_at IS NULL THEN
    RETURN jsonb_build_object('outcome', 'error', 'code', 'invalid_payload');
  END IF;

  IF v_billable_plan IS NOT NULL
     AND v_billable_plan NOT IN ('pro_monthly', 'pro_annual') THEN
    RETURN jsonb_build_object('outcome', 'error', 'code', 'invalid_billable_plan');
  END IF;

  IF v_sub_status IS NOT NULL
     AND v_sub_status NOT IN ('active', 'inactive', 'canceled', 'past_due', 'trialing') THEN
    RETURN jsonb_build_object('outcome', 'error', 'code', 'invalid_subscription_status');
  END IF;

  INSERT INTO public.payment_provider_events (
    provider,
    event_id,
    observed_at,
    event_type,
    user_id,
    processing_state
  )
  VALUES (
    v_provider,
    v_event_id,
    v_observed_at,
    payload->>'event_type',
    v_user_id,
    'received'
  )
  ON CONFLICT (provider, event_id) DO NOTHING;

  SELECT processing_state INTO v_existing_state
  FROM public.payment_provider_events
  WHERE provider = v_provider AND event_id = v_event_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('outcome', 'error', 'code', 'event_row_missing');
  END IF;

  IF v_existing_state = 'applied' THEN
    RETURN jsonb_build_object('outcome', 'duplicate');
  END IF;
  IF v_existing_state = 'ignored' THEN
    RETURN jsonb_build_object('outcome', 'ignored', 'reason', 'prior_ignored');
  END IF;
  IF v_existing_state = 'pending_reconciliation' THEN
    RETURN jsonb_build_object('outcome', 'error', 'code', 'unresolved_user');
  END IF;

  IF v_user_id IS NULL THEN
    UPDATE public.payment_provider_events
    SET processing_state = 'pending_reconciliation',
        outcome_code = 'unresolved_user'
    WHERE provider = v_provider AND event_id = v_event_id;

    RETURN jsonb_build_object('outcome', 'error', 'code', 'unresolved_user');
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    UPDATE public.payment_provider_events
    SET processing_state = 'failed', outcome_code = 'profile_missing'
    WHERE provider = v_provider AND event_id = v_event_id;
    RAISE EXCEPTION 'payment_apply_profile_missing';
  END IF;

  v_last_at := v_profile.payment_last_provider_event_at;
  v_last_id := v_profile.payment_last_provider_event_id;

  IF v_last_at IS NOT NULL AND v_observed_at < v_last_at THEN
    UPDATE public.payment_provider_events
    SET processing_state = 'ignored', outcome_code = 'stale_event', processed_at = now()
    WHERE provider = v_provider AND event_id = v_event_id;
    RETURN jsonb_build_object('outcome', 'ignored', 'reason', 'stale_event');
  ELSIF v_last_at IS NOT NULL AND v_observed_at = v_last_at
        AND v_last_id IS NOT NULL AND v_event_id < v_last_id THEN
    UPDATE public.payment_provider_events
    SET processing_state = 'ignored', outcome_code = 'stale_event', processed_at = now()
    WHERE provider = v_provider AND event_id = v_event_id;
    RETURN jsonb_build_object('outcome', 'ignored', 'reason', 'stale_event');
  END IF;

  IF v_subscription_id IS NOT NULL
     AND v_profile.stripe_subscription_id IS NOT NULL
     AND v_profile.stripe_subscription_id <> v_subscription_id
     AND v_sub_status IN ('canceled', 'inactive') THEN
    UPDATE public.payment_provider_events
    SET processing_state = 'ignored', outcome_code = 'stale_subscription', processed_at = now()
    WHERE provider = v_provider AND event_id = v_event_id;
    RETURN jsonb_build_object('outcome', 'ignored', 'reason', 'stale_subscription');
  END IF;

  IF lower(v_profile.plan) IN ('admin', 'unlimited') THEN
    v_profile_plan := v_profile.plan;
  ELSIF v_grant AND v_sub_status = 'active' THEN
    v_profile_plan := 'pro';
  ELSIF NOT v_grant OR v_sub_status IN ('canceled', 'inactive') THEN
    v_profile_plan := 'free';
  ELSE
    v_profile_plan := v_profile.plan;
  END IF;

  UPDATE public.profiles
  SET
    plan = v_profile_plan,
    subscription_status = COALESCE(v_sub_status, subscription_status),
    current_period_end = COALESCE(v_period_end, current_period_end),
    stripe_customer_id = COALESCE(v_customer_id, stripe_customer_id),
    stripe_subscription_id = COALESCE(v_subscription_id, stripe_subscription_id),
    payment_last_provider_event_at = v_observed_at,
    payment_last_provider_event_id = v_event_id,
    updated_at = now()
  WHERE id = v_user_id;

  INSERT INTO public.subscriptions (
    user_id,
    stripe_customer_id,
    stripe_subscription_id,
    plan,
    status,
    current_period_start,
    current_period_end,
    cancel_at_period_end,
    updated_at
  )
  VALUES (
    v_user_id,
    COALESCE(v_customer_id, v_profile.stripe_customer_id),
    COALESCE(v_subscription_id, v_profile.stripe_subscription_id),
    COALESCE(v_billable_plan, 'pro_monthly'),
    COALESCE(v_sub_status, 'inactive'),
    v_period_start,
    v_period_end,
    v_cancel_at_period_end,
    now()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    stripe_customer_id = COALESCE(EXCLUDED.stripe_customer_id, subscriptions.stripe_customer_id),
    stripe_subscription_id = COALESCE(EXCLUDED.stripe_subscription_id, subscriptions.stripe_subscription_id),
    plan = COALESCE(EXCLUDED.plan, subscriptions.plan),
    status = COALESCE(EXCLUDED.status, subscriptions.status),
    current_period_start = COALESCE(EXCLUDED.current_period_start, subscriptions.current_period_start),
    current_period_end = COALESCE(EXCLUDED.current_period_end, subscriptions.current_period_end),
    cancel_at_period_end = EXCLUDED.cancel_at_period_end,
    updated_at = now();

  UPDATE public.payment_provider_events
  SET processing_state = 'applied',
      outcome_code = 'applied',
      processed_at = now(),
      user_id = v_user_id
  WHERE provider = v_provider AND event_id = v_event_id;

  RETURN jsonb_build_object('outcome', 'applied');
EXCEPTION
  WHEN OTHERS THEN
    UPDATE public.payment_provider_events
    SET processing_state = 'failed',
        outcome_code = 'apply_failed',
        processed_at = now()
    WHERE provider = v_provider AND event_id = v_event_id;
    RAISE;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_payment_provider_event_v1(jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.apply_payment_provider_event_v1(jsonb) FROM anon;
REVOKE ALL ON FUNCTION public.apply_payment_provider_event_v1(jsonb) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.apply_payment_provider_event_v1(jsonb) TO service_role;

COMMENT ON FUNCTION public.apply_payment_provider_event_v1(jsonb) IS
  'Atomic payment webhook application — service_role only.';