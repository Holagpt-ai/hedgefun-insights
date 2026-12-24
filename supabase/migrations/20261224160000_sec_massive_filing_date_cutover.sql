-- Provider-specific bridge and first write commit together. The direct-feed anchors
-- remain historical; the new independent evidence is for the filing-date cursor.
create function public.cutover_sec_edgar_massive_v1(
  p_boundary date,
  p_issuer_universe jsonb,
  p_official_pairs jsonb,
  p_days jsonb,
  p_activate boolean
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_control public.sec_edgar_sync_state%rowtype;
  v_recovery public.sec_edgar_gap_recovery_state%rowtype;
  v_now timestamptz := clock_timestamp();
  v_fresh date := p_boundary + 1;
  v_public jsonb;
  v_private jsonb;
  v_public_ledger jsonb;
  v_private_ledger jsonb;
  v_bridge jsonb;
  v_validation jsonb;
  v_first_sync jsonb;
begin
  select * into v_control from public.sec_edgar_sync_state
    where stream_key = 'issuer_direct_latest_filings' for update;
  if not found or v_control.revision is distinct from 15
     or v_control.ingestion_paused is distinct from true
     or v_control.ingestion_paused_at is null
     or exists (select 1 from public.sec_edgar_sync_lease
       where stream_key = v_control.stream_key and expires_at > v_now) then
    raise exception 'SEC cutover requires paused revision 15 and no active sync lease';
  end if;

  select * into v_recovery from public.sec_edgar_gap_recovery_state
    where recovery_id = 'issuer_direct_oct26_dec03_v1' for update;
  if not found or v_recovery.canonical_checkpoint_revision is distinct from 15
     or v_recovery.status is distinct from 'completed'
     or v_recovery.reconciliation_status is distinct from 'unreconciled'
     or v_recovery.coverage_end is distinct from p_boundary
     or v_recovery.lease_holder is not null
     or v_recovery.anchors_missing is distinct from '[]'::jsonb
     or exists (select 1 from generate_series(v_recovery.coverage_start, p_boundary, interval '1 day') d(day)
       where not (v_recovery.partitions_completed @> to_jsonb(d.day::date::text)))
     or exists (select 1 from jsonb_array_elements_text(v_recovery.historical_anchor_accessions) a(accession)
       where not (v_recovery.anchors_recovered @> to_jsonb(a.accession))
         and not exists (select 1 from public.catalyst_events
           where provider = 'sec_edgar' and provider_article_id = a.accession))
     or exists (select 1 from public.sec_edgar_massive_checkpoint) then
    raise exception 'SEC recovery checkpoint is incomplete, changed, or in use';
  end if;

  if v_fresh > (v_now at time zone 'America/New_York')::date - 1
     or jsonb_typeof(p_issuer_universe) is distinct from 'object'
     or jsonb_typeof(p_days) is distinct from 'array'
     or jsonb_array_length(p_days) is distinct from 2
     or (p_days->0->>'date')::date is distinct from p_boundary
     or (p_days->1->>'date')::date is distinct from v_fresh
     or jsonb_typeof(p_official_pairs) is distinct from 'array'
     or jsonb_array_length(p_official_pairs) = 0
     or not coalesce((p_days->1->'eligible_pairs') @> p_official_pairs
       and p_official_pairs @> (p_days->1->'eligible_pairs'), false) then
    raise exception 'Official index coverage validation failed';
  end if;

  select coalesce(jsonb_agg(dedupe_key order by dedupe_key), '[]') into v_public_ledger
    from public.sec_edgar_gap_recovery_insertions
    where recovery_id = v_recovery.recovery_id and partition_date = p_boundary;
  select coalesce(jsonb_agg(issuer_identity order by issuer_identity), '[]') into v_private_ledger
    from public.sec_edgar_issuer_filing_evidence
    where recovery_id = v_recovery.recovery_id and partition_date = p_boundary;
  select jsonb_agg(row->>'dedupe_key' order by row->>'dedupe_key') into v_public
    from jsonb_array_elements(p_days->0->'public_rows') x(row);
  select jsonb_agg(row->>'issuer_identity' order by row->>'issuer_identity') into v_private
    from jsonb_array_elements(p_days->0->'issuer_rows') x(row);

  if v_public_ledger = '[]'::jsonb or v_private_ledger = '[]'::jsonb
     or v_public is distinct from v_public_ledger or v_private is distinct from v_private_ledger
     or exists (
       select 1 from public.sec_edgar_gap_recovery_insertions l
       left join public.catalyst_events c using (dedupe_key)
       where l.recovery_id = v_recovery.recovery_id and l.partition_date = p_boundary
         and not coalesce((p_days->0->'eligible_pairs') ?
           (c.provider_article_id || '|' || (c.facts->>'cik')), false)
     ) or exists (
       select 1 from public.sec_edgar_issuer_filing_evidence i
       where i.recovery_id = v_recovery.recovery_id and i.partition_date = p_boundary
         and not coalesce((p_days->0->'eligible_pairs') ? (i.accession_number || '|' || i.cik), false)
     ) then
    raise exception 'Massive filing-date recovery ledger mismatch';
  end if;

  v_bridge := jsonb_build_object('status', 'complete', 'kind', 'massive_filing_date',
    'coverage_end', p_boundary, 'expected_revision', 15, 'public_overlap', jsonb_array_length(v_public),
    'private_overlap', jsonb_array_length(v_private));
  v_validation := jsonb_build_object('ok', true, 'kind', 'official_daily_master_index',
    'revision', 16, 'filing_date', v_fresh, 'eligible_pairs', jsonb_array_length(p_official_pairs),
    'pause_started_at', v_control.ingestion_paused_at, 'recorded_at', v_now);
  if p_activate is distinct from true then
    return jsonb_build_object('activated', false, 'revision', 15,
      'bridge', v_bridge, 'validation', v_validation - 'revision');
  end if;

  update public.sec_edgar_gap_recovery_state set reconciliation_status = 'reconciled',
    canonical_checkpoint_revision = 16, reconciled_at = v_now, updated_at = v_now,
    bridge_evidence = v_bridge, independent_validation = v_validation,
    recovery_acceptance = jsonb_build_object('ok', true, 'kind', 'massive_filing_date',
      'revision', 16, 'recorded_at', v_now)
    where recovery_id = v_recovery.recovery_id;
  update public.sec_edgar_sync_state set revision = 16, ingestion_paused = false,
    ingestion_pause_reason = null, consecutive_failures = 0, updated_at = v_now
    where stream_key = v_control.stream_key;
  insert into public.sec_edgar_massive_checkpoint (canonical_revision, through_date, replay_date, issuer_universe)
    values (16, p_boundary, p_boundary, p_issuer_universe);

  -- Any writer error rolls back both gates, the activation, and all filing writes.
  v_first_sync := public.commit_sec_edgar_massive_window_v1(0, v_fresh, p_boundary - 6, p_days);
  if v_first_sync is null then raise exception 'First Massive sync did not commit'; end if;
  return jsonb_build_object('activated', true, 'provider', 'massive', 'revision', 16,
    'bridge', v_bridge, 'validation', v_validation, 'first_sync', v_first_sync);
end;
$$;

revoke all on function public.cutover_sec_edgar_massive_v1(date,jsonb,jsonb,jsonb,boolean)
  from public, anon, authenticated;
grant execute on function public.cutover_sec_edgar_massive_v1(date,jsonb,jsonb,jsonb,boolean)
  to service_role;
