-- Reuse the private broadcast policy and the empty refresh signal from 005.
begin;

create or replace function public.cadence_notify_portal_qa()
returns trigger language plpgsql security definer set search_path = '' as $$
declare recipient uuid;
begin
  for recipient in
    select distinct u.id
    from public.creators c
    join auth.users u on lower(u.email) = lower(c.email) and u.email_confirmed_at is not null
    where c.id = new.creator_id and c.org_id = new.org_id
  loop
    perform realtime.send('{}'::jsonb, 'posted', 'cadence:earnings:' || recipient::text, true);
  end loop;
  return new;
exception when others then
  raise warning 'Cadence portal QA refresh unavailable (%)', SQLSTATE;
  return new;
end $$;

revoke execute on function public.cadence_notify_portal_qa() from public, anon, authenticated;
drop trigger if exists cadence_portal_qa_changed on public.video_submissions;
create trigger cadence_portal_qa_changed
  after update of qa_status, review_note on public.video_submissions
  for each row when (new.creator_id is not null and
    (old.qa_status is distinct from new.qa_status or old.review_note is distinct from new.review_note))
  execute function public.cadence_notify_portal_qa();

commit;
