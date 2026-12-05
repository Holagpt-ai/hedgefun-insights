-- FINAL-05: account deletion audit, newsletter welcome idempotency, edition delivery ledger.
-- PRODUCTION ACTIVATION PENDING — apply via Lovable Cloud only when owner authorizes.

CREATE TABLE IF NOT EXISTS public.account_deletion_requests (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  last_error text,
  attempt_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.account_deletion_requests ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.account_deletion_requests FROM anon, authenticated;
GRANT ALL ON public.account_deletion_requests TO service_role;

ALTER TABLE public.newsletter_subscribers
  ADD COLUMN IF NOT EXISTS welcome_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS consent_version text;

CREATE TABLE IF NOT EXISTS public.newsletter_editions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edition_key text NOT NULL UNIQUE,
  trading_session date NOT NULL,
  subject text NOT NULL,
  html_body text NOT NULL,
  text_body text NOT NULL,
  content_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  assembled_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.newsletter_delivery_recipients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edition_id uuid NOT NULL REFERENCES public.newsletter_editions (id) ON DELETE CASCADE,
  email text NOT NULL,
  delivery_key text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'sent', 'failed', 'skipped_unsubscribed', 'skipped_ineligible')),
  provider_message_id text,
  delivery_error text,
  attempt_count integer NOT NULL DEFAULT 0,
  last_attempt_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS newsletter_delivery_recipients_edition_idx
  ON public.newsletter_delivery_recipients (edition_id);

ALTER TABLE public.newsletter_editions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_delivery_recipients ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.newsletter_editions FROM anon, authenticated;
REVOKE ALL ON public.newsletter_delivery_recipients FROM anon, authenticated;
GRANT ALL ON public.newsletter_editions TO service_role;
GRANT ALL ON public.newsletter_delivery_recipients TO service_role;

COMMENT ON TABLE public.account_deletion_requests IS
  'Owner-initiated account deletion processing state; service-role only.';
COMMENT ON TABLE public.newsletter_editions IS
  'Assembled newsletter content separate from recipient dispatch.';
COMMENT ON TABLE public.newsletter_delivery_recipients IS
  'Per-recipient dispatch ledger with idempotent delivery_key.';