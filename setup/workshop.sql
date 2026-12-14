begin;

create table if not exists public.sim_workshop_progress (
  participant_no integer primary key check (participant_no between 1 and 25),
  completed_count integer not null default 0 check (completed_count between 0 and 6),
  started_at timestamptz,
  updated_at timestamptz
);

insert into public.sim_workshop_progress (participant_no)
select generate_series(1, 25)
on conflict do nothing;

alter table public.sim_workshop_progress enable row level security;
revoke all on public.sim_workshop_progress from public, anon, authenticated;
grant select on public.sim_workshop_progress to authenticated;

drop policy if exists workshop_read_progress on public.sim_workshop_progress;
create policy workshop_read_progress on public.sim_workshop_progress
for select to authenticated
using (
  (select auth.jwt() -> 'app_metadata' ->> 'workshop_role') = 'facilitator'
  or 'P' || participant_no::text = (select auth.jwt() -> 'app_metadata' ->> 'workshop_participant')
);

-- Zero records the first sign-in. Re-sending an already saved completion is safe.
create or replace function public.record_workshop_progress(module_number integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  participant text := auth.jwt() -> 'app_metadata' ->> 'workshop_participant';
  recorded integer;
begin
  if auth.uid() is null or participant is null or participant !~ '^P([1-9]|1[0-9]|2[0-5])$' then
    raise exception 'Participant sign-in required' using errcode = '42501';
  end if;
  if module_number is null or module_number < 0 or module_number > 6 then
    raise exception 'Invalid module number' using errcode = '22023';
  end if;

  select completed_count into strict recorded
  from public.sim_workshop_progress
  where participant_no = substring(participant from 2)::integer
  for update;

  if module_number = 0 then
    update public.sim_workshop_progress
    set started_at = now(), updated_at = now()
    where participant_no = substring(participant from 2)::integer and started_at is null;
  elsif module_number = recorded + 1 then
    update public.sim_workshop_progress
    set completed_count = module_number,
        started_at = coalesce(started_at, now()),
        updated_at = now()
    where participant_no = substring(participant from 2)::integer;
    recorded := module_number;
  elsif module_number > recorded then
    raise exception 'Complete the preceding module first' using errcode = '22023';
  end if;
  return recorded;
end;
$$;

revoke all on function public.record_workshop_progress(integer) from public, anon, authenticated;
grant execute on function public.record_workshop_progress(integer) to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_catalog.pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'sim_workshop_progress'
  ) then
    alter publication supabase_realtime add table public.sim_workshop_progress;
  end if;
end;
$$;

commit;
