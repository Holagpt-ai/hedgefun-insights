-- Owner/Lovable authorized initialization ONLY — not part of the default migration replay queue.
-- Idempotent singleton seed for public.economic_sync_status (id = 1, provider null).
-- Apply after migration 20261126230000 succeeds and before or after migration 20261126250000.
-- Lovable's migrator rejected embedded INSERT in the DDL migration file; run this statement
-- in a separate owner-approved SQL session when pre-seeding is required before Edge deploy.

INSERT INTO public.economic_sync_status (id, provider)
VALUES (1, NULL)
ON CONFLICT (id) DO NOTHING;