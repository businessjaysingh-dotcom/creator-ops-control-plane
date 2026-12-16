-- Zero turns pacing off. A null creator target inherits the campaign target.
alter table public.campaigns
  add column if not exists weekly_clip_target integer not null default 0
    check (weekly_clip_target between 0 and 50);

alter table public.creators
  add column if not exists weekly_clip_target integer
    check (weekly_clip_target is null or weekly_clip_target between 0 and 50),
  add column if not exists default_campaign_id uuid
    references public.campaigns(id) on delete set null;

create index if not exists cadence_creator_default_campaign
  on public.creators(default_campaign_id) where default_campaign_id is not null;
