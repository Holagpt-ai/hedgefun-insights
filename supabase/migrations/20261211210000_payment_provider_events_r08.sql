-- R08: durable payment-provider webhook idempotency (NOT applied from Cursor — owner/Lovable only).
-- Preserves service-role-only writes; authenticated users have no access.

CREATE TABLE IF NOT EXISTS public.payment_provider_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  event_id text NOT NULL,
  observed_at timestamptz NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now(),
  event_type text,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payment_provider_events_provider_event_id_key UNIQUE (provider, event_id)
);

CREATE INDEX IF NOT EXISTS payment_provider_events_user_id_idx
  ON public.payment_provider_events (user_id);

ALTER TABLE public.payment_provider_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "payment_provider_events_select_deny_authenticated"
  ON public.payment_provider_events
  FOR SELECT
  TO authenticated
  USING (false);

CREATE POLICY "payment_provider_events_insert_deny_authenticated"
  ON public.payment_provider_events
  FOR INSERT
  TO authenticated
  WITH CHECK (false);

CREATE POLICY "payment_provider_events_update_deny_authenticated"
  ON public.payment_provider_events
  FOR UPDATE
  TO authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY "payment_provider_events_delete_deny_authenticated"
  ON public.payment_provider_events
  FOR DELETE
  TO authenticated
  USING (false);

COMMENT ON TABLE public.payment_provider_events IS
  'Append-only payment webhook deduplication store (service role writes only).';