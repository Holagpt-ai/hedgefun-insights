-- Batch 3.2C (ISS-066): newsletter consent integrity — remove direct visitor INSERT on newsletter_subscribers.
-- Signup remains via Edge (newsletter-welcome / newsletter-manage) using service_role; consent gate enforced in function code.
-- Reference: docs/release/lovable-rls-broad-access-finding-2026-11-26.md

DROP POLICY IF EXISTS "Allow anonymous insert"
  ON public.newsletter_subscribers;

REVOKE INSERT ON TABLE public.newsletter_subscribers
  FROM PUBLIC, anon, authenticated;

GRANT INSERT, UPDATE, SELECT, DELETE ON TABLE public.newsletter_subscribers TO service_role;