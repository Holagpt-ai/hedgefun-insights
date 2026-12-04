-- H.3 — bounded SEC checkpoint-gap recovery progress (canonical checkpoint preserved until reconcile).

CREATE TABLE IF NOT EXISTS public.sec_edgar_gap_recovery_state (
  recovery_id text PRIMARY KEY DEFAULT 'issuer_direct_oct26_dec03_v1',
  stream_key text NOT NULL DEFAULT 'issuer_direct_latest_filings'
    CHECK (stream_key = 'issuer_direct_latest_filings'),
  coverage_start date NOT NULL,
  coverage_end date NOT NULL,
  next_partition_date date NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'running', 'paused', 'completed', 'failed')),
  canonical_checkpoint_revision bigint NULL,
  required_anchor_accessions jsonb NOT NULL DEFAULT '[]'::jsonb,
  anchors_recovered jsonb NOT NULL DEFAULT '[]'::jsonb,
  anchors_missing jsonb NOT NULL DEFAULT '[]'::jsonb,
  partitions_completed jsonb NOT NULL DEFAULT '[]'::jsonb,
  rows_inserted integer NOT NULL DEFAULT 0 CHECK (rows_inserted >= 0),
  last_error text NULL,
  lease_holder text NULL,
  lease_expires_at timestamptz NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.sec_edgar_gap_recovery_state IS
  'Resumable SEC gap recovery; does not advance canonical checkpoint until owner reconciliation.';

ALTER TABLE public.sec_edgar_gap_recovery_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.sec_edgar_gap_recovery_state FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.sec_edgar_gap_recovery_state TO service_role;