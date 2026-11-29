-- Economic calendar sync coverage metadata (prepared for Lovable apply only).
-- Lovable safeguard contract: CREATE TABLE → GRANTS → ENABLE RLS → POLICIES.
-- Singleton row id=1: initialize via supabase/sql/calendar/economic_sync_status_singleton_init_v1.sql
-- or first authorized sync-economic-calendar upsert (not embedded DML in this DDL migration).

create table if not exists public.economic_sync_status (
  id smallint primary key default 1 check (id = 1),
  provider text,
  last_success_at timestamptz,
  last_window_from date,
  last_window_to date,
  last_row_count integer not null default 0,
  last_error_class text,
  updated_at timestamptz not null default now()
);

revoke all on public.economic_sync_status from public;
revoke all on public.economic_sync_status from anon, authenticated;
grant select on public.economic_sync_status to anon, authenticated;
revoke all on public.economic_sync_status from service_role;
grant select, insert, update on public.economic_sync_status to service_role;
revoke references, trigger on public.economic_sync_status from anon, authenticated, service_role;

alter table public.economic_sync_status enable row level security;

create policy "economic_sync_status_public_read"
  on public.economic_sync_status
  for select
  to anon, authenticated
  using (true);

comment on table public.economic_sync_status is
  'Singleton row describing last authorized economic calendar sync (coverage — not a substitute for release data).';
