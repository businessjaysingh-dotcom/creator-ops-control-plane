-- Apply after both 003 files. No provider credentials or money transfers.
begin;
alter table public.payout_batches add column if not exists posting_lines jsonb;

-- Owners can save and refresh drafts. Only the server's posting RPC can close a batch.
drop policy if exists cadence_draft_insert on public.payout_batches;
create policy cadence_draft_insert on public.payout_batches as restrictive
  for insert to authenticated with check(status='draft' and approved_at is null);
drop policy if exists cadence_draft_update on public.payout_batches;
create policy cadence_draft_update on public.payout_batches as restrictive
  for update to authenticated using(status='draft') with check(status='draft' and approved_at is null);
drop policy if exists cadence_draft_delete on public.payout_batches;
create policy cadence_draft_delete on public.payout_batches as restrictive
  for delete to authenticated using(status='draft');
drop policy if exists cadence_batch_ledger on public.ledger_entries;
create policy cadence_batch_ledger on public.ledger_entries as restrictive
  for insert to authenticated with check(batch_id is null);

create index if not exists cadence_ledger_submission_type
  on public.ledger_entries(org_id,submission_id,entry_type) where submission_id is not null;
create or replace function public.cadence_post_batch(
  p_org uuid, p_owner uuid, p_batch uuid, p_period text, p_lines jsonb
) returns text language plpgsql security definer set search_path='' as $$
declare
  b public.payout_batches%rowtype;
  c public.creators%rowtype;
  item record;
  ready bigint := 0;
  held bigint := 0;
  line_key text;
begin
  select * into strict b from public.payout_batches
    where id=p_batch and org_id=p_org and owner_user_id=p_owner and period_label=p_period
    and exists(select 1 from public.organizations where id=p_org and owner_user_id=p_owner)
    for update;
  if b.status='approved' then return 'already_posted'; end if;
  if b.status<>'draft' or p_lines is null or b.posting_lines is distinct from p_lines
    or jsonb_array_length(p_lines)=0 or exists(select 1 from public.ledger_entries where batch_id=b.id)
  then raise exception 'Invalid or changed draft'; end if;

  for item in select * from jsonb_to_recordset(p_lines) as x(
    creator_id uuid, submission_id uuid, entry_type text, amount_cents integer,
    status text, email text, name text, rail text, campaign_id uuid)
  loop
    select * into strict c from public.creators where id=item.creator_id
      and org_id=p_org and owner_user_id=p_owner for share;
    if c.email is distinct from item.email or c.display_name is distinct from item.name
      or c.payout_rail is distinct from item.rail or item.amount_cents<=0
      or item.status not in ('approved','missing_w9','hold_for_audit')
      or (item.status='approved' and c.w9_status<>'verified')
      or (item.status='missing_w9' and c.w9_status='verified')
      or (item.status='hold_for_audit' and item.entry_type<>'view_milestone')
    then raise exception 'Invalid recipient or amount'; end if;
    if item.entry_type='streak_bonus' and item.submission_id is null then
      line_key := p_period||':'||c.id::text||':streak_bonus';
    elsif item.entry_type in ('base_video','view_milestone') then
      perform 1 from public.video_submissions v join public.campaigns a on v.campaign_id=a.id
        where v.id=item.submission_id and v.org_id=p_org and v.owner_user_id=p_owner
        and v.creator_id=c.id and a.org_id=p_org and a.id=item.campaign_id
        and v.qa_status='approved' and v.reviewed_at is not null
        and 'Week of '||to_char(date_trunc('week',v.reviewed_at at time zone 'UTC'),'YYYY-MM-DD')=p_period
        and (item.entry_type<>'base_video' or a.base_rate_cents=item.amount_cents)
        for share of v,a;
      if not found then raise exception 'Submission changed'; end if;
      -- Existing manual payments can predate the deterministic key format.
      if exists(select 1 from public.ledger_entries where org_id=p_org
        and submission_id=item.submission_id and entry_type=item.entry_type)
      then raise exception 'duplicate key for submission earnings' using errcode='23505'; end if;
      -- Re-reviewing the same video in another period must not pay it twice.
      line_key := item.submission_id::text||':'||item.entry_type;
    else raise exception 'Invalid line'; end if;

    insert into public.ledger_entries
      (org_id,owner_user_id,batch_id,creator_id,submission_id,entry_type,amount_cents,status,hold_reason,idempotency_key)
    values(p_org,p_owner,b.id,c.id,item.submission_id,item.entry_type,item.amount_cents,item.status,
      case item.status when 'hold_for_audit' then 'Analytics review required'
        when 'missing_w9' then 'Tax form verification required' end,
      encode(sha256(convert_to('cadence:v1:'||p_org::text||':'||line_key,'UTF8')),'hex'));
    if item.status='approved' then ready:=ready+item.amount_cents;
    else held:=held+item.amount_cents; end if;
  end loop;
  if ready<>b.ready_cents or held<>b.held_cents or ready+held<>b.total_cents
  then raise exception 'Ledger totals do not reconcile'; end if;
  update public.payout_batches set status='approved',approved_at=now() where id=b.id;
  return 'posted';
end $$;
revoke all on function public.cadence_post_batch(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.cadence_post_batch(uuid,uuid,uuid,text,jsonb) to service_role;

-- Shared fixed-minute counters across serverless instances. Never store raw IPs.
create table if not exists public.cadence_intake_limits (
  bucket text primary key, window_start bigint not null, hits integer not null
);
alter table public.cadence_intake_limits enable row level security;
revoke all on public.cadence_intake_limits from public,anon,authenticated;
create index if not exists cadence_limit_window on public.cadence_intake_limits(window_start);
create or replace function public.cadence_limit_intake(p_bucket text,p_limit integer)
returns integer language plpgsql security definer set search_path='' as $$
declare
  epoch_sec bigint := floor(extract(epoch from clock_timestamp()));
  win bigint := epoch_sec/60;
  n integer;
begin
  delete from public.cadence_intake_limits where window_start<win-1;
  insert into public.cadence_intake_limits as l values(p_bucket,win,1)
    on conflict(bucket) do update set window_start=win,
    hits=case when l.window_start=win then l.hits+1 else 1 end
    returning hits into n;
  return case when n>p_limit then 60-(epoch_sec%60)::integer else 0 end;
end $$;
revoke all on function public.cadence_limit_intake(text,integer) from public,anon,authenticated;
grant execute on function public.cadence_limit_intake(text,integer) to service_role;
commit;
