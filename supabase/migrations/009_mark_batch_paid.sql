-- Record an external payment. Keep the original approval snapshot for CSV exports.
begin;
alter table public.payout_batches add column if not exists disbursed_at timestamptz;

create or replace function public.cadence_mark_batch_paid(p_batch uuid, p_org uuid, p_owner uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  batch_status text;
begin
  select b.status into strict batch_status
    from public.payout_batches b
    join public.organizations o on o.id = b.org_id
    where b.id = p_batch and b.org_id = p_org
      and b.owner_user_id = p_owner and o.owner_user_id = p_owner
    for update of b for share of o;

  if batch_status = 'disbursed' then return 'already_paid'; end if;
  if batch_status <> 'approved' then
    raise exception 'Cannot mark a draft batch as paid. Approve it first.' using errcode = 'P0001';
  end if;

  update public.ledger_entries set status = 'paid'
    where batch_id = p_batch and org_id = p_org and status = 'approved';
  update public.payout_batches set status = 'disbursed', disbursed_at = now()
    where id = p_batch;
  return 'paid';
end $$;

revoke all on function public.cadence_mark_batch_paid(uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.cadence_mark_batch_paid(uuid,uuid,uuid) to service_role;

drop trigger if exists cadence_earnings_paid on public.payout_batches;
create trigger cadence_earnings_paid after update of status on public.payout_batches
  for each row when (old.status = 'approved' and new.status = 'disbursed')
  execute function public.cadence_notify_earnings();
commit;
