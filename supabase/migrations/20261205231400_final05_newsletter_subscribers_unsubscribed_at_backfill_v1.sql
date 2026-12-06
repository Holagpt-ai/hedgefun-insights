-- FINAL-07.1 backfill: production ledger 87 applied 20261205160000 before this prerequisite
-- existed in git. Idempotent column ensure; does not recreate RPCs or alter ledger 89 semantics.

ALTER TABLE public.newsletter_subscribers
  ADD COLUMN IF NOT EXISTS unsubscribed_at timestamptz;