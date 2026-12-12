-- ACL regression: Lovable-style direct anon/authenticated EXECUTE must not survive remediation.

DO $assert$
BEGIN
  IF has_function_privilege(
    'anon',
    'public.apply_user_price_alert_evaluation_v1(uuid, uuid, timestamptz, boolean, jsonb, jsonb)',
    'EXECUTE'
  ) OR has_function_privilege(
    'authenticated',
    'public.apply_user_price_alert_evaluation_v1(uuid, uuid, timestamptz, boolean, jsonb, jsonb)',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'privileged apply RPC must not be executable by anon/authenticated';
  END IF;

  IF NOT has_function_privilege(
    'service_role',
    'public.apply_user_price_alert_evaluation_v1(uuid, uuid, timestamptz, boolean, jsonb, jsonb)',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'service_role must EXECUTE apply_user_price_alert_evaluation_v1';
  END IF;

  IF has_function_privilege('anon', 'public.check_user_price_alert_triggers_unique_index_v1()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.check_user_price_alert_triggers_unique_index_v1()', 'EXECUTE') THEN
    RAISE EXCEPTION 'preflight RPC must not be executable by anon/authenticated';
  END IF;

  IF NOT has_function_privilege('service_role', 'public.check_user_price_alert_triggers_unique_index_v1()', 'EXECUTE') THEN
    RAISE EXCEPTION 'service_role must EXECUTE check_user_price_alert_triggers_unique_index_v1';
  END IF;

  IF has_function_privilege('anon', 'public.community_waitlist_enroll_v1(text, uuid, text, text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.community_waitlist_enroll_v1(text, uuid, text, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'community enroll RPC must not be executable by anon/authenticated';
  END IF;

  IF NOT has_function_privilege('service_role', 'public.community_waitlist_withdraw_all_for_user_v1(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'service_role must EXECUTE community_waitlist_withdraw_all_for_user_v1';
  END IF;

  -- Simulate historical gap: REVOKE PUBLIC only, direct role grants remain.
  GRANT EXECUTE ON FUNCTION public.apply_user_price_alert_evaluation_v1(
    uuid, uuid, timestamptz, boolean, jsonb, jsonb
  ) TO anon, authenticated;

  IF NOT has_function_privilege('anon', 'public.apply_user_price_alert_evaluation_v1(uuid, uuid, timestamptz, boolean, jsonb, jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'leak simulation failed for anon';
  END IF;
END;
$assert$;