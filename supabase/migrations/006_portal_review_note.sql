begin;
-- The request_fix action stores revision_requested under the 003 status constraint.
create or replace function public.cadence_portal() returns setof jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',c.id,'agency',o.name,'handle',c.handle,
    'days',c.streak_days,'target',c.streak_target,'tax',c.w9_status,
    'clips',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,
      'title',v.clip_title,'status',v.qa_status,'proof',v.analytics_proof_url,
      'note', case when v.qa_status in ('FIX_REQUESTED', 'revision_requested')
                   then v.review_note else null end)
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
revoke execute on function public.cadence_portal() from public,anon;
grant execute on function public.cadence_portal() to authenticated;
commit;
