-- Provider-specific cursor. Provisioning is a separate, verified cutover action.
create table public.sec_edgar_massive_checkpoint (
  singleton boolean primary key default true check (singleton),
  canonical_revision bigint not null check (canonical_revision >= 16),
  generation bigint not null default 0 check (generation >= 0),
  through_date date not null,
  replay_date date not null,
  issuer_universe jsonb not null check (jsonb_typeof(issuer_universe) = 'object'),
  allowed_empty_dates date[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table public.sec_edgar_massive_day_observation (
  filing_date date primary key,
  eligible_pairs jsonb not null check (jsonb_typeof(eligible_pairs) = 'array')
);

alter table public.sec_edgar_massive_checkpoint enable row level security;
alter table public.sec_edgar_massive_day_observation enable row level security;
revoke all on public.sec_edgar_massive_checkpoint, public.sec_edgar_massive_day_observation
  from public, anon, authenticated;
grant select on public.sec_edgar_massive_checkpoint to service_role;

create function public.commit_sec_edgar_massive_window_v1(
  p_generation bigint,
  p_through_date date,
  p_replay_date date,
  p_days jsonb
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_control public.sec_edgar_sync_state%rowtype;
  v_checkpoint public.sec_edgar_massive_checkpoint%rowtype;
  v_floor date;
  v_replay date;
  v_next date;
  v_finalized date := (clock_timestamp() at time zone 'America/New_York')::date - 1;
  v_window date[];
  v_payload jsonb;
  v_date date;
  v_pairs jsonb;
  v_previous jsonb;
  v_chunk jsonb;
  v_count integer;
  v_public integer := 0;
  v_issuer integer := 0;
begin
  select * into v_control from public.sec_edgar_sync_state
    where stream_key = 'issuer_direct_latest_filings' for update;
  if not found or v_control.ingestion_paused is distinct from false
     or v_control.revision < 16 then
    raise exception 'Massive SEC ingestion is paused or unreconciled';
  end if;

  select * into v_checkpoint from public.sec_edgar_massive_checkpoint where singleton for update;
  if not found or v_checkpoint.generation is distinct from p_generation
     or v_checkpoint.canonical_revision is distinct from v_control.revision
     or not exists (
       select 1 from public.sec_edgar_gap_recovery_state r
       where r.recovery_id = 'issuer_direct_oct26_dec03_v1'
         and r.status = 'completed'
         and r.reconciliation_status = 'reconciled'
         and r.canonical_checkpoint_revision = v_control.revision
         and r.independent_validation->>'ok' = 'true'
         and r.independent_validation->>'revision' = v_control.revision::text
         and r.coverage_end <= v_checkpoint.through_date
     ) then
    raise exception 'Massive SEC cursor or cutover validation mismatch';
  end if;

  v_floor := v_checkpoint.through_date - 6;
  v_replay := case when v_checkpoint.replay_date between v_floor and v_checkpoint.through_date
                   then v_checkpoint.replay_date else v_floor end;
  v_next := v_checkpoint.through_date + 1;
  v_window := array[v_replay];
  if v_next <= v_finalized then v_window := array_append(v_window, v_next); end if;
  if p_through_date is distinct from v_window[cardinality(v_window)] and cardinality(v_window) = 2 then
    raise exception 'Massive SEC cannot skip a filing date';
  end if;
  if (cardinality(v_window) = 1 and p_through_date is distinct from v_checkpoint.through_date)
     or p_replay_date is distinct from (case when v_replay = v_checkpoint.through_date then v_floor else v_replay + 1 end)
     or jsonb_typeof(p_days) is distinct from 'array'
     or jsonb_array_length(p_days) is distinct from cardinality(v_window)
     or (select array_agg((value->>'date')::date order by ord) from jsonb_array_elements(p_days) with ordinality e(value,ord))
        is distinct from v_window then
    raise exception 'Massive SEC requested window does not match the checkpoint';
  end if;

  if v_checkpoint.generation = 0 then
    if cardinality(v_window) <> 2 or v_replay is distinct from v_checkpoint.through_date
       or not exists (
         select 1 from public.sec_edgar_gap_recovery_state
         where recovery_id = 'issuer_direct_oct26_dec03_v1' and coverage_end = v_replay
       )
       or jsonb_array_length(coalesce(p_days->1->'eligible_pairs', '[]'::jsonb)) = 0 then
      raise exception 'Massive SEC first run requires the verified recovery boundary and a fresh eligible day';
    end if;
    if not exists (
         select 1 from public.sec_edgar_gap_recovery_insertions where recovery_id = 'issuer_direct_oct26_dec03_v1'
           and partition_date = v_replay
       ) or exists (
         select 1 from public.sec_edgar_gap_recovery_insertions l
         left join public.catalyst_events c using (dedupe_key)
         where l.recovery_id = 'issuer_direct_oct26_dec03_v1' and l.partition_date = v_replay
           and not coalesce((p_days->0->'eligible_pairs') ?
             (c.provider_article_id || '|' || (c.facts->>'cik')), false)
       ) or exists (
         select 1 from public.sec_edgar_issuer_filing_evidence i
         where i.recovery_id = 'issuer_direct_oct26_dec03_v1' and i.partition_date = v_replay
           and not coalesce((p_days->0->'eligible_pairs') ? (i.accession_number || '|' || i.cik), false)
       ) then
      raise exception 'Massive SEC recovery boundary overlap failed';
    end if;
  end if;

  for v_payload in select value from jsonb_array_elements(p_days) loop
    v_date := (v_payload->>'date')::date;
    v_pairs := v_payload->'eligible_pairs';
    if jsonb_typeof(v_pairs) is distinct from 'array'
       or jsonb_typeof(v_payload->'public_rows') is distinct from 'array'
       or jsonb_typeof(v_payload->'issuer_rows') is distinct from 'array'
       or exists (select 1 from jsonb_array_elements_text(v_pairs) a(pair)
                  where a.pair !~ '^[0-9]{10}-[0-9]{2}-[0-9]{6}\|[0-9]{10}$') then
      raise exception 'Massive SEC invalid day payload';
    end if;
    select eligible_pairs into v_previous
    from public.sec_edgar_massive_day_observation where filing_date = v_date;
    if found and not (v_pairs @> v_previous) then
      raise exception 'Massive SEC coverage shrank on %', v_date;
    end if;

    if exists (
      select 1 from jsonb_array_elements(v_payload->'public_rows') as x(row)
      where (x.row->>'provider') is distinct from 'sec_edgar'
         or (x.row->>'event_date') is distinct from v_date::text
         or x.row->>'published_at' is not null or x.row->>'event_time' is not null
         or not coalesce(v_pairs ? ((x.row->>'provider_article_id') || '|' || (x.row->'facts'->>'cik')), false)
         or (x.row->>'dedupe_key') is distinct from ('sec:' || (x.row->>'provider_article_id') || ':' || (x.row->>'symbol'))
    ) or exists (
      select 1 from jsonb_array_elements(v_payload->'issuer_rows') as x(row)
      where (x.row->>'filing_date') is distinct from v_date::text
         or x.row->>'accepted_at' is not null
         or not coalesce(v_pairs ? ((x.row->>'accession_number') || '|' || (x.row->>'cik')), false)
    ) then
      raise exception 'Massive SEC row provenance mismatch on %', v_date;
    end if;

    insert into public.catalyst_events (
      dedupe_key, symbol, company_name, event_type, verification_state, event_date,
      title, description, source_name, source_url, provider, provider_article_id, related_symbols, facts
    )
    select dedupe_key, symbol, company_name, 'sec_filing_news', 'provider_reported', v_date,
      title, description, 'SEC EDGAR', source_url, 'sec_edgar', provider_article_id,
      coalesce(related_symbols, '{}'::text[]), facts
    from jsonb_to_recordset(v_payload->'public_rows') as x(
      dedupe_key text, symbol text, company_name text, title text, description text,
      source_url text, provider_article_id text, related_symbols text[], facts jsonb
    )
    on conflict (dedupe_key) do nothing;
    get diagnostics v_count = row_count;
    v_public := v_public + v_count;

    for v_chunk in
      select jsonb_agg(value order by ord)
      from jsonb_array_elements(v_payload->'issuer_rows') with ordinality e(value,ord)
      group by (ord - 1) / 200
    loop
      v_count := public.insert_sec_edgar_stream_issuer_evidence_v1(v_chunk);
      if v_count is null then raise exception 'Massive SEC private issuer insert failed'; end if;
      v_issuer := v_issuer + v_count;
    end loop;

    if exists (
      select 1 from jsonb_array_elements(v_payload->'public_rows') x(row)
      where not exists (select 1 from public.catalyst_events c where c.dedupe_key = x.row->>'dedupe_key')
    ) or exists (
      select 1 from jsonb_array_elements(v_payload->'issuer_rows') x(row)
      where not exists (select 1 from public.sec_edgar_issuer_filing_evidence i where i.issuer_identity = x.row->>'issuer_identity')
    ) then
      raise exception 'Massive SEC readback mismatch on %', v_date;
    end if;

    insert into public.sec_edgar_massive_day_observation (filing_date, eligible_pairs)
    values (v_date, v_pairs)
    on conflict (filing_date) do update set eligible_pairs = excluded.eligible_pairs;
  end loop;

  update public.sec_edgar_massive_checkpoint
    set through_date = p_through_date, replay_date = p_replay_date,
        generation = generation + 1, updated_at = clock_timestamp()
    where singleton and generation = p_generation;
  if not found then raise exception 'Massive SEC checkpoint conflict'; end if;

  return jsonb_build_object('through_date', p_through_date, 'generation', p_generation + 1,
                            'public_inserted', v_public, 'issuer_inserted', v_issuer);
end;
$$;

revoke all on function public.commit_sec_edgar_massive_window_v1(bigint,date,date,jsonb)
  from public, anon, authenticated;
grant execute on function public.commit_sec_edgar_massive_window_v1(bigint,date,date,jsonb)
  to service_role;
