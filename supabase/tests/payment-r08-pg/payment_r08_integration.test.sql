-- R08 payment RPC integration assertions (no pgTAP — runs on embedded Postgres).

DO $assert$
DECLARE
  v jsonb;
BEGIN
  v := public.apply_payment_provider_event_v1(jsonb_build_object(
    'provider', 'stripe',
    'event_id', 'evt_grant_1',
    'observed_at', '2026-12-12T10:00:00+00',
    'event_type', 'checkout.completed',
    'user_id', 'a0000000-0000-4000-8000-000000000004',
    'provider_customer_id', 'cus_free',
    'provider_subscription_id', 'sub_new_1',
    'billable_plan', 'pro_annual',
    'subscription_status', 'active',
    'grant_entitlement', true,
    'mutate_entitlement', true
  ));
  IF v->>'outcome' <> 'applied' THEN
    RAISE EXCEPTION 'grant apply failed: %', v;
  END IF;
  IF (SELECT plan FROM public.profiles WHERE id = 'a0000000-0000-4000-8000-000000000004') <> 'pro' THEN
    RAISE EXCEPTION 'profile not pro after grant';
  END IF;

  v := public.apply_payment_provider_event_v1(jsonb_build_object(
    'provider', 'stripe',
    'event_id', 'evt_grant_1',
    'observed_at', '2026-12-12T10:00:00+00',
    'event_type', 'checkout.completed',
    'user_id', 'a0000000-0000-4000-8000-000000000004',
    'billable_plan', 'pro_annual',
    'subscription_status', 'active',
    'grant_entitlement', true,
    'mutate_entitlement', true
  ));
  IF v->>'outcome' <> 'duplicate' THEN
    RAISE EXCEPTION 'expected duplicate, got %', v;
  END IF;

  v := public.apply_payment_provider_event_v1(jsonb_build_object(
    'provider', 'stripe',
    'event_id', 'evt_failed_checkout',
    'observed_at', '2026-12-12T09:00:00+00',
    'event_type', 'payment.failed',
    'user_id', 'a0000000-0000-4000-8000-000000000001',
    'provider_customer_id', 'cus_paid',
    'subscription_status', 'inactive',
    'grant_entitlement', false,
    'mutate_entitlement', false
  ));
  IF (SELECT plan FROM public.profiles WHERE id = 'a0000000-0000-4000-8000-000000000001') <> 'pro' THEN
    RAISE EXCEPTION 'failed checkout downgraded paid user';
  END IF;

  v := public.apply_payment_provider_event_v1(jsonb_build_object(
    'provider', 'stripe',
    'event_id', 'evt_manual_ok',
    'observed_at', '2026-12-12T08:00:00+00',
    'event_type', 'payment.failed',
    'user_id', 'a0000000-0000-4000-8000-000000000002',
    'grant_entitlement', false,
    'mutate_entitlement', false
  ));
  IF (SELECT plan FROM public.profiles WHERE id = 'a0000000-0000-4000-8000-000000000002') <> 'pro' THEN
    RAISE EXCEPTION 'manual pro not preserved';
  END IF;

  v := public.apply_payment_provider_event_v1(jsonb_build_object(
    'provider', 'stripe',
    'event_id', 'evt_unresolved',
    'observed_at', '2026-12-12T06:00:00+00',
    'event_type', 'checkout.completed',
    'subscription_status', 'active',
    'grant_entitlement', true,
    'mutate_entitlement', true,
    'provider_subscription_id', 'sub_orphan',
    'billable_plan', 'pro_monthly'
  ));
  IF v->>'outcome' <> 'error' THEN
    RAISE EXCEPTION 'unresolved should error, got %', v;
  END IF;

  v := public.apply_payment_provider_event_v1(jsonb_build_object(
    'provider', 'stripe',
    'event_id', 'evt_unresolved',
    'observed_at', '2026-12-12T06:30:00+00',
    'event_type', 'checkout.completed',
    'user_id', 'a0000000-0000-4000-8000-000000000005',
    'provider_customer_id', 'cus_reconcile',
    'provider_subscription_id', 'sub_reconcile_1',
    'billable_plan', 'pro_monthly',
    'subscription_status', 'active',
    'grant_entitlement', true,
    'mutate_entitlement', true
  ));
  IF v->>'outcome' <> 'applied' THEN
    RAISE EXCEPTION 'reconciliation reapply failed: %', v;
  END IF;

  v := public.apply_payment_provider_event_v1(jsonb_build_object(
    'provider', 'stripe',
    'event_id', 'evt_no_plan',
    'observed_at', '2026-12-12T11:00:00+00',
    'event_type', 'checkout.completed',
    'user_id', 'a0000000-0000-4000-8000-000000000001',
    'provider_customer_id', 'cus_paid',
    'provider_subscription_id', 'sub_paid',
    'subscription_status', 'active',
    'grant_entitlement', true,
    'mutate_entitlement', true
  ));
  IF v->>'code' <> 'insufficient_identity_for_grant' THEN
    RAISE EXCEPTION 'expected insufficient_identity_for_grant, got %', v;
  END IF;

  v := public.apply_payment_provider_event_v1(jsonb_build_object(
    'provider', 'stripe',
    'event_id', 'evt_stale_sub',
    'observed_at', '2026-12-12T12:00:00+00',
    'event_type', 'subscription.canceled',
    'user_id', 'a0000000-0000-4000-8000-000000000001',
    'provider_customer_id', 'cus_paid',
    'provider_subscription_id', 'sub_old_cancel',
    'subscription_status', 'canceled',
    'grant_entitlement', false,
    'mutate_entitlement', true
  ));
  IF v->>'outcome' <> 'ignored' THEN
    RAISE EXCEPTION 'expected stale_subscription ignored, got %', v;
  END IF;

  v := public.apply_payment_provider_event_v1(jsonb_build_object(
    'provider', 'stripe',
    'event_id', 'evt_ambig_a',
    'observed_at', '2026-12-12T13:00:00+00',
    'event_type', 'subscription.updated',
    'user_id', 'a0000000-0000-4000-8000-000000000001',
    'provider_customer_id', 'cus_paid',
    'provider_subscription_id', 'sub_paid',
    'billable_plan', 'pro_monthly',
    'subscription_status', 'past_due',
    'grant_entitlement', false,
    'mutate_entitlement', true
  ));
  IF v->>'outcome' <> 'applied' THEN RAISE EXCEPTION 'evt_ambig_a: %', v; END IF;

  v := public.apply_payment_provider_event_v1(jsonb_build_object(
    'provider', 'stripe',
    'event_id', 'evt_ambig_b',
    'observed_at', '2026-12-12T13:00:00+00',
    'event_type', 'subscription.updated',
    'user_id', 'a0000000-0000-4000-8000-000000000001',
    'provider_customer_id', 'cus_paid',
    'provider_subscription_id', 'sub_paid',
    'billable_plan', 'pro_monthly',
    'subscription_status', 'active',
    'grant_entitlement', true,
    'mutate_entitlement', true
  ));
  IF v->>'reason' <> 'ambiguous_order' THEN
    RAISE EXCEPTION 'expected ambiguous_order, got %', v;
  END IF;

  v := public.apply_payment_provider_event_v1(jsonb_build_object(
    'provider', 'stripe',
    'event_id', 'evt_owner_bad',
    'observed_at', '2026-12-12T14:00:00+00',
    'event_type', 'checkout.completed',
    'user_id', 'a0000000-0000-4000-8000-000000000001',
    'provider_customer_id', 'cus_other',
    'provider_subscription_id', 'sub_paid',
    'billable_plan', 'pro_monthly',
    'subscription_status', 'active',
    'grant_entitlement', true,
    'mutate_entitlement', true
  ));
  IF v->>'code' <> 'ownership_mismatch' THEN
    RAISE EXCEPTION 'expected ownership_mismatch, got %', v;
  END IF;

  BEGIN
    PERFORM public.apply_payment_provider_event_v1(jsonb_build_object(
      'provider', 'stripe',
      'event_id', 'evt_rollback',
      'observed_at', '2026-12-12T15:00:00+00',
      'event_type', 'checkout.completed',
      'user_id', 'a0000000-0000-4000-8000-000000000006',
      'provider_customer_id', 'cus_rollback',
      'provider_subscription_id', 'sub_force_fail',
      'billable_plan', 'pro_monthly',
      'subscription_status', 'active',
      'grant_entitlement', true,
      'mutate_entitlement', true
    ));
    RAISE EXCEPTION 'rollback test should have raised';
  EXCEPTION
    WHEN OTHERS THEN
      IF SQLERRM NOT LIKE '%test_forced_subscription_write_failure%' THEN
        RAISE;
      END IF;
  END;

  IF (SELECT plan FROM public.profiles WHERE id = 'a0000000-0000-4000-8000-000000000006') <> 'free' THEN
    RAISE EXCEPTION 'profile corrupted after rollback failure';
  END IF;

  IF has_table_privilege('anon', 'public.payment_provider_events', 'TRUNCATE') THEN
    RAISE EXCEPTION 'anon should not TRUNCATE payment_provider_events';
  END IF;

  IF has_function_privilege('authenticated', 'public.apply_payment_provider_event_v1(jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated should not execute apply_payment_provider_event_v1';
  END IF;

  IF (SELECT payment_last_provider_event_id FROM public.profiles WHERE id = 'a0000000-0000-4000-8000-000000000001') IS NULL THEN
    RAISE EXCEPTION 'payment ordering fields not set';
  END IF;
END;
$assert$;