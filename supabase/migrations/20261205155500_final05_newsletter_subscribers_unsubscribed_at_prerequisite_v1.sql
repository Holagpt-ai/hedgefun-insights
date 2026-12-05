-- FINAL-05 prerequisite: newsletter dispatch RPCs read newsletter_subscribers.unsubscribed_at.
-- Omitted from 20261205160000_final05_account_newsletter_platform_v1.sql (function body only).
-- Clean databases must have this column before newsletter_list_dispatch_candidates_v1 is created.

ALTER TABLE public.newsletter_subscribers
  ADD COLUMN IF NOT EXISTS unsubscribed_at timestamptz;

COMMENT ON COLUMN public.newsletter_subscribers.unsubscribed_at IS
  'Set when the subscriber opts out; NULL means active for dispatch eligibility.';