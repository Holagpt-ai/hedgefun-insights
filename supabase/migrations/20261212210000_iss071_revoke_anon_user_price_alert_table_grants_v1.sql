-- ISS-071: Remove unnecessary anon (and PUBLIC-inherited) table privileges on price-alert tables.
-- RLS and authenticated ownership policies remain authoritative; service_role evaluation unchanged.
-- Applied migration 20261212153000 is not modified. Ledger 93 -> 94 when owner applies.

REVOKE ALL ON TABLE public.user_price_alerts FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.user_price_alert_triggers FROM PUBLIC, anon;