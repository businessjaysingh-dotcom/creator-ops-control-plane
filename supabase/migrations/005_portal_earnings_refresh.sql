-- Run after 004_payout_close.sql. Only a refresh signal travels over Realtime.
begin;
drop policy if exists cadence_portal_refresh on realtime.messages;
create policy cadence_portal_refresh on realtime.messages for select to authenticated
  using (extension = 'broadcast' and (select realtime.topic()) =
    'cadence:earnings:' || (select auth.uid())::text);

create or replace function public.cadence_notify_earnings()
returns trigger language plpgsql security definer set search_path='' as $$
declare recipient uuid;
begin
  for recipient in
    select distinct u.id from public.ledger_entries l
    join public.creators c on c.id=l.creator_id and c.org_id=l.org_id
    join auth.users u on lower(u.email)=lower(c.email) and u.email_confirmed_at is not null
    where l.batch_id=new.id and l.org_id=new.org_id
  loop
    perform realtime.send('{}'::jsonb,'posted','cadence:earnings:'||recipient::text,true);
  end loop;
  return new;
exception when others then
  -- Realtime outages must never block the financial transaction.
  raise warning 'Cadence portal refresh unavailable (%)', SQLSTATE;
  return new;
end $$;
revoke execute on function public.cadence_notify_earnings() from public,anon,authenticated;
drop trigger if exists cadence_earnings_posted on public.payout_batches;
create trigger cadence_earnings_posted after update of status on public.payout_batches
  for each row when (old.status='draft' and new.status='approved')
  execute function public.cadence_notify_earnings();
commit;
