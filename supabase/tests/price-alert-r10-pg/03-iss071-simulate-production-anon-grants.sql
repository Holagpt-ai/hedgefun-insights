-- Simulate Lovable default table grants retained by anon after R10 apply (preflight evidence).
GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.user_price_alerts TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.user_price_alert_triggers TO anon;