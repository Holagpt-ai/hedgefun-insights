-- Test-only: force trigger insert failure when observed_price = -1.

CREATE OR REPLACE FUNCTION public.test_r10_force_trigger_insert_fail()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.observed_price = -1 THEN
    RAISE EXCEPTION 'test_forced_trigger_insert_failure';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS test_r10_force_trigger_insert_fail_trg ON public.user_price_alert_triggers;
CREATE TRIGGER test_r10_force_trigger_insert_fail_trg
  BEFORE INSERT ON public.user_price_alert_triggers
  FOR EACH ROW
  EXECUTE FUNCTION public.test_r10_force_trigger_insert_fail();