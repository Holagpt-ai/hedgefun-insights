-- Read-only pre-apply check (run in production BEFORE migration 20261212153000).
-- Does not require any R10 objects. duplicate_groups must be 0 before creating
-- user_price_alert_triggers_crossing_uidx.

SELECT count(*)::bigint AS duplicate_groups
FROM (
  SELECT 1
  FROM public.user_price_alert_triggers
  WHERE delivery_status IN ('pending', 'delivered')
  GROUP BY alert_id, quote_observed_at, condition_type, threshold, observed_price
  HAVING count(*) > 1
) historical_duplicates;