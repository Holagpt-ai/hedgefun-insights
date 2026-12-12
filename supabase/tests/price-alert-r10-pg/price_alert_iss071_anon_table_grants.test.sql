DO $assert$
BEGIN
  IF has_table_privilege('anon', 'public.user_price_alerts', 'SELECT')
     OR has_table_privilege('anon', 'public.user_price_alerts', 'INSERT')
     OR has_table_privilege('anon', 'public.user_price_alerts', 'UPDATE')
     OR has_table_privilege('anon', 'public.user_price_alerts', 'DELETE')
     OR has_table_privilege('anon', 'public.user_price_alerts', 'TRUNCATE')
  THEN
    RAISE EXCEPTION 'anon must have no table privileges on user_price_alerts after ISS-071';
  END IF;

  IF has_table_privilege('anon', 'public.user_price_alert_triggers', 'SELECT')
     OR has_table_privilege('anon', 'public.user_price_alert_triggers', 'INSERT')
     OR has_table_privilege('anon', 'public.user_price_alert_triggers', 'UPDATE')
     OR has_table_privilege('anon', 'public.user_price_alert_triggers', 'DELETE')
     OR has_table_privilege('anon', 'public.user_price_alert_triggers', 'TRUNCATE')
  THEN
    RAISE EXCEPTION 'anon must have no table privileges on user_price_alert_triggers after ISS-071';
  END IF;

  IF NOT has_table_privilege('authenticated', 'public.user_price_alerts', 'SELECT') THEN
    RAISE EXCEPTION 'authenticated SELECT on user_price_alerts required';
  END IF;
  IF NOT has_table_privilege('authenticated', 'public.user_price_alerts', 'INSERT') THEN
    RAISE EXCEPTION 'authenticated INSERT on user_price_alerts required';
  END IF;
  IF NOT has_table_privilege('authenticated', 'public.user_price_alerts', 'DELETE') THEN
    RAISE EXCEPTION 'authenticated DELETE on user_price_alerts required';
  END IF;
  IF NOT has_column_privilege('authenticated', 'public.user_price_alerts', 'symbol', 'UPDATE') THEN
    RAISE EXCEPTION 'authenticated column UPDATE on user_price_alerts required';
  END IF;
  IF has_table_privilege('authenticated', 'public.user_price_alert_triggers', 'INSERT') THEN
    RAISE EXCEPTION 'authenticated must not INSERT user_price_alert_triggers';
  END IF;
  IF NOT has_table_privilege('authenticated', 'public.user_price_alert_triggers', 'SELECT') THEN
    RAISE EXCEPTION 'authenticated SELECT on user_price_alert_triggers required';
  END IF;
  IF NOT has_column_privilege('authenticated', 'public.user_price_alert_triggers', 'seen_at', 'UPDATE') THEN
    RAISE EXCEPTION 'authenticated UPDATE(seen_at) on user_price_alert_triggers required';
  END IF;
  IF NOT has_table_privilege('service_role', 'public.user_price_alerts', 'SELECT') THEN
    RAISE EXCEPTION 'service_role access on user_price_alerts required';
  END IF;
END;
$assert$;