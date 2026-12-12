-- Test-only hook: force subscription writes to fail for rollback coverage.

CREATE OR REPLACE FUNCTION public.test_payment_r08_subscriptions_fail()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.stripe_subscription_id = 'sub_force_fail' THEN
    RAISE EXCEPTION 'test_forced_subscription_write_failure';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS test_payment_r08_subscriptions_fail_trg ON public.subscriptions;
CREATE TRIGGER test_payment_r08_subscriptions_fail_trg
  BEFORE INSERT OR UPDATE ON public.subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION public.test_payment_r08_subscriptions_fail();