-- Run AFTER 003_intake_and_delivery_pipeline.sql (PostgreSQL 15+).
begin;
grant usage on schema public to authenticated;
grant select (id,owner_user_id) on public.organizations to service_role;
do $$
declare t text;
begin
  foreach t in array array['organizations','creators','campaigns','video_submissions',
    'payout_batches','ledger_entries','legal_payees','social_accounts','live_posts',
    'post_metric_snapshots','webhook_deliveries']
  loop
    execute format('grant select,insert,update,delete on public.%I to authenticated',t);
    execute format('revoke truncate on public.%I from authenticated',t);
    if t in ('creators','campaigns','video_submissions','payout_batches','ledger_entries') then
      execute format('drop policy if exists cadence_org_guard on public.%I',t);
      execute format('create policy cadence_org_guard on public.%I as restrictive
        for all to authenticated using (org_id in
        (select id from public.organizations where owner_user_id = (select auth.uid())))',t);
    end if;
  end loop;
end $$;

drop index if exists public.idx_video_submissions_idempotency;
create unique index idx_video_submissions_idempotency
  on public.video_submissions(org_id,idempotency_key) where idempotency_key is not null;
create unique index if not exists cadence_delivery_key
  on public.webhook_deliveries(org_id,provider,idempotency_key) nulls not distinct;

create index if not exists cadence_org_owner on public.organizations(owner_user_id);
create index if not exists cadence_campaign_org on public.campaigns(org_id);
create index if not exists cadence_campaign_owner on public.campaigns(owner_user_id);
create index if not exists cadence_creator_owner on public.creators(owner_user_id);
create index if not exists cadence_video_org on public.video_submissions(org_id);
create index if not exists cadence_video_owner on public.video_submissions(owner_user_id);
create index if not exists cadence_delivery_org on public.webhook_deliveries(org_id);
create index if not exists cadence_retry_parent on public.webhook_deliveries(retried_from_id);

alter table public.webhook_deliveries add column if not exists attempt_count integer
  not null default 1 check (attempt_count > 0);
with recursive chain as (
  select id,1 as n from public.webhook_deliveries where retried_from_id is null
  union all
  select d.id,c.n+1 from public.webhook_deliveries d join chain c on c.id=d.retried_from_id
)
update public.webhook_deliveries d set attempt_count=c.n,
  event_type=regexp_replace(event_type,'([.]retry)+$',''),
  next_retry_at=case when status='failed' then coalesce(next_retry_at,created_at+interval '5 minutes') end
from chain c where c.id=d.id;

create or replace function public.cadence_signup() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.organizations(owner_user_id,name,slug)
  values(new.id,'My agency','agency-'||gen_random_uuid());
  return new;
end $$;
revoke execute on function public.cadence_signup() from public,anon,authenticated;
drop trigger if exists cadence_signup on auth.users;
create trigger cadence_signup after insert on auth.users
  for each row execute function public.cadence_signup();

alter table public.video_submissions add column if not exists analytics_proof_url text;
-- Only return creator-facing fields for confirmed email matches.
create or replace function public.cadence_portal() returns setof jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',c.id,'agency',o.name,'handle',c.handle,
    'days',c.streak_days,'target',c.streak_target,'tax',c.w9_status,
    'clips',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,
      'title',v.clip_title,'status',v.qa_status,'proof',v.analytics_proof_url)
      order by v.submitted_at desc) from public.video_submissions v
      where v.creator_id=c.id and v.org_id=c.org_id),'[]'::jsonb),
    'entries',coalesce((select jsonb_agg(jsonb_build_object('id',l.id,
      'clip',l.submission_id,'type',l.entry_type,'amount',l.amount_cents,
      'status',l.status,'period',b.period_label) order by l.created_at desc)
      from public.ledger_entries l left join public.payout_batches b
        on b.id=l.batch_id and b.org_id=l.org_id
      where l.creator_id=c.id and l.org_id=c.org_id),'[]'::jsonb))
  from public.creators c join public.organizations o on o.id=c.org_id
  join auth.users u on u.id=auth.uid() and u.email_confirmed_at is not null
    and lower(u.email)=lower(c.email)
$$;
create or replace function public.cadence_proof(clip uuid,link text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  update public.video_submissions v set analytics_proof_url=link
  from public.creators c,auth.users u
  where v.id=clip and v.org_id=c.org_id and v.creator_id=c.id
    and u.id=auth.uid() and u.email_confirmed_at is not null
    and lower(u.email)=lower(c.email)
    and link like 'https://%' and length(link)<=2048;
  return found;
end $$;
revoke execute on function public.cadence_portal(),public.cadence_proof(uuid,text) from public,anon;
grant execute on function public.cadence_portal(),public.cadence_proof(uuid,text) to authenticated;
commit;
