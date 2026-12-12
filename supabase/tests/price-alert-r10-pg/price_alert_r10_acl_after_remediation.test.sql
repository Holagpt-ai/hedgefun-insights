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
    RAISE EXCEPTION 'remediation failed to remove direct anon/authenticated EXECUTE on apply RPC';
  END IF;

  IF NOT has_function_privilege(
    'service_role',
    'public.apply_user_price_alert_evaluation_v1(uuid, uuid, timestamptz, boolean, jsonb, jsonb)',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'service_role EXECUTE must remain on apply RPC after remediation';
  END IF;
END;
$assert$;