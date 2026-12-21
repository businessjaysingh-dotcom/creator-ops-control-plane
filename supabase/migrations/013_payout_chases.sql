begin;

create table if not exists public.payout_chases (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  creator_id uuid not null references public.creators(id) on delete cascade,
  reason text not null check (reason in ('missing_w9', 'hold_for_audit')),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  last_chased_at timestamptz,
  next_chase_at timestamptz,
  last_channel text check (last_channel in ('copy', 'email', 'manual')),
  created_at timestamptz not null default now(),
  unique (org_id, creator_id, reason)
);

alter table public.payout_chases enable row level security;
revoke all on public.payout_chases from public, anon, authenticated;
grant select, insert, update on public.payout_chases to authenticated;

drop policy if exists payout_chases_org_owner on public.payout_chases;
create policy payout_chases_org_owner on public.payout_chases
  for all to authenticated
  using (exists (
    select 1 from public.organizations o
    where o.id = payout_chases.org_id and o.owner_user_id = (select auth.uid())
  ))
  with check (
    exists (select 1 from public.organizations o
      where o.id = payout_chases.org_id and o.owner_user_id = (select auth.uid()))
    and exists (select 1 from public.creators c
      where c.id = payout_chases.creator_id and c.org_id = payout_chases.org_id)
  );

-- Keep the increment atomic across coordinators and preserve the caller's RLS.
create or replace function public.cadence_record_chase(
  p_org_id uuid, p_creator_id uuid, p_reason text, p_channel text
) returns void language sql security invoker set search_path = '' as $$
  insert into public.payout_chases as ch
    (org_id, creator_id, reason, last_channel, attempt_count, last_chased_at, next_chase_at)
  values (p_org_id, p_creator_id, p_reason, p_channel, 1, now(), now() + interval '48 hours')
  on conflict (org_id, creator_id, reason) do update set
    attempt_count = ch.attempt_count + 1,
    last_channel = excluded.last_channel,
    last_chased_at = excluded.last_chased_at,
    next_chase_at = excluded.next_chase_at;
$$;
revoke all on function public.cadence_record_chase(uuid, uuid, text, text) from public, anon;
grant execute on function public.cadence_record_chase(uuid, uuid, text, text) to authenticated;

commit;
