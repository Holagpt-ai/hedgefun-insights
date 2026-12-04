-- H.3 — partition outcome metadata (completed / failed / no_index per date).

ALTER TABLE public.sec_edgar_gap_recovery_state
  ADD COLUMN IF NOT EXISTS partition_outcomes jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.sec_edgar_gap_recovery_state.partition_outcomes IS
  'Per-partition-date outcomes: completed, no_index, failed, rows_inserted, anchors_seen.';