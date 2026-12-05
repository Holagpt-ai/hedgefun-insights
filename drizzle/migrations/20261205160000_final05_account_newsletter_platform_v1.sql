-- FINAL-05: account deletion audit, newsletter welcome idempotency, edition delivery ledger.
-- PRODUCTION ACTIVATION PENDING — apply via Lovable Cloud only when owner authorizes.

CREATE TABLE IF NOT EXISTS public.account_deletion_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE REFERENCES auth.users (id) ON DELETE SET NULL,
  subject_fingerprint text NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  processing_started_at timestamptz,
  completed_at timestamptz,
  last_error text,
  attempt_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS account_deletion_requests_fingerprint_uidx
  ON public.account_deletion_requests (subject_fingerprint);

ALTER TABLE public.account_deletion_requests ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.account_deletion_requests FROM anon, authenticated;
GRANT ALL ON public.account_deletion_requests TO service_role;

ALTER TABLE public.newsletter_subscribers
  ADD COLUMN IF NOT EXISTS welcome_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS welcome_delivery_status text,
  ADD COLUMN IF NOT EXISTS consent_version text,
  ADD COLUMN IF NOT EXISTS consent_at timestamptz;

ALTER TABLE public.newsletter_subscribers
  DROP CONSTRAINT IF EXISTS newsletter_subscribers_welcome_delivery_status_check;

ALTER TABLE public.newsletter_subscribers
  ADD CONSTRAINT newsletter_subscribers_welcome_delivery_status_check
  CHECK (
    welcome_delivery_status IS NULL
    OR welcome_delivery_status IN ('pending', 'sent', 'failed')
  );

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
    CHECK (status IN (
      'pending',
      'claimed',
      'provider_accepted',
      'sent',
      'failed',
      'skipped_unsubscribed',
      'skipped_ineligible'
    )),
  claim_token uuid,
  claimed_at timestamptz,
  provider_idempotency_key text UNIQUE,
  provider_message_id text,
  delivery_error text,
  attempt_count integer NOT NULL DEFAULT 0,
  last_attempt_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS newsletter_delivery_recipients_edition_idx
  ON public.newsletter_delivery_recipients (edition_id);

CREATE INDEX IF NOT EXISTS newsletter_delivery_recipients_edition_status_idx
  ON public.newsletter_delivery_recipients (edition_id, status);

ALTER TABLE public.newsletter_editions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_delivery_recipients ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.newsletter_editions FROM anon, authenticated;
REVOKE ALL ON public.newsletter_delivery_recipients FROM anon, authenticated;
GRANT ALL ON public.newsletter_editions TO service_role;
GRANT ALL ON public.newsletter_delivery_recipients TO service_role;

CREATE OR REPLACE FUNCTION public.newsletter_try_claim_delivery_v1(
  p_edition_id uuid,
  p_email text,
  p_delivery_key text,
  p_claim_token uuid
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now timestamptz := now();
  v_row public.newsletter_delivery_recipients%ROWTYPE;
BEGIN
  SELECT * INTO v_row
  FROM public.newsletter_delivery_recipients
  WHERE delivery_key = p_delivery_key
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.newsletter_delivery_recipients (
      edition_id,
      email,
      delivery_key,
      status,
      claim_token,
      claimed_at,
      attempt_count,
      last_attempt_at,
      provider_idempotency_key
    ) VALUES (
      p_edition_id,
      lower(trim(p_email)),
      p_delivery_key,
      'claimed',
      p_claim_token,
      v_now,
      1,
      v_now,
      p_delivery_key
    );
    RETURN true;
  END IF;

  IF v_row.status IN ('sent', 'provider_accepted') THEN
    RETURN false;
  END IF;

  IF v_row.attempt_count >= 3 THEN
    RETURN false;
  END IF;

  IF v_row.status = 'claimed'
    AND v_row.claimed_at IS NOT NULL
    AND v_row.claimed_at > v_now - interval '15 minutes' THEN
    RETURN false;
  END IF;

  UPDATE public.newsletter_delivery_recipients
  SET
    edition_id = p_edition_id,
    email = lower(trim(p_email)),
    status = 'claimed',
    claim_token = p_claim_token,
    claimed_at = v_now,
    attempt_count = v_row.attempt_count + 1,
    last_attempt_at = v_now,
    provider_idempotency_key = COALESCE(provider_idempotency_key, p_delivery_key)
  WHERE delivery_key = p_delivery_key;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.newsletter_try_claim_delivery_v1(uuid, text, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.newsletter_try_claim_delivery_v1(uuid, text, text, uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.newsletter_list_dispatch_candidates_v1(
  p_edition_key text,
  p_limit integer
) RETURNS TABLE (
  email text,
  unsubscribed_at timestamptz,
  consent_at timestamptz,
  consent_version text,
  ledger_status text,
  attempt_count integer,
  claim_token uuid,
  claimed_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT
    lower(trim(ns.email)) AS email,
    ns.unsubscribed_at,
    ns.consent_at,
    ns.consent_version,
    dr.status AS ledger_status,
    COALESCE(dr.attempt_count, 0) AS attempt_count,
    dr.claim_token,
    dr.claimed_at
  FROM public.newsletter_subscribers ns
  LEFT JOIN public.newsletter_delivery_recipients dr
    ON dr.delivery_key = p_edition_key || ':' || lower(trim(ns.email))
  WHERE lower(trim(ns.email)) NOT LIKE 'deleted+%@deleted.stocksist.invalid'
    AND (
      dr.id IS NULL
      OR dr.status NOT IN ('sent', 'provider_accepted', 'skipped_unsubscribed', 'skipped_ineligible')
    )
    AND (
      dr.status IS DISTINCT FROM 'claimed'
      OR dr.claimed_at IS NULL
      OR dr.claimed_at <= now() - interval '15 minutes'
    )
    AND COALESCE(dr.attempt_count, 0) < 3
  ORDER BY ns.subscribed_at ASC
  LIMIT GREATEST(1, LEAST(p_limit, 100));
$$;

REVOKE ALL ON FUNCTION public.newsletter_list_dispatch_candidates_v1(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.newsletter_list_dispatch_candidates_v1(text, integer) TO service_role;

COMMENT ON TABLE public.account_deletion_requests IS
  'Owner-initiated account deletion processing state; survives auth user deletion via SET NULL.';
COMMENT ON TABLE public.newsletter_editions IS
  'Assembled newsletter content separate from recipient dispatch.';
COMMENT ON TABLE public.newsletter_delivery_recipients IS
  'Per-recipient dispatch ledger with claim tokens and idempotency keys.';