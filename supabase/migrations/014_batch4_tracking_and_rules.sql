begin;

alter table public.social_accounts
  add column if not exists creator_id uuid references public.creators(id) on delete set null,
  add column if not exists last_post_views bigint check (last_post_views is null or last_post_views >= 0),
  add column if not exists stall_flagged boolean not null default false;

create index if not exists idx_social_accounts_creator
  on public.social_accounts (org_id, creator_id) where creator_id is not null;

drop policy if exists social_accounts_org_owner on public.social_accounts;
create policy social_accounts_org_owner on public.social_accounts
  for all to authenticated
  using (exists (
    select 1 from public.organizations o
    where o.id = social_accounts.org_id and o.owner_user_id = (select auth.uid())
  ))
  with check (
    exists (select 1 from public.organizations o
      where o.id = social_accounts.org_id and o.owner_user_id = (select auth.uid()))
    and (creator_id is null or exists (
      select 1 from public.creators c
      where c.id = social_accounts.creator_id and c.org_id = social_accounts.org_id
    ))
    and exists (select 1 from public.legal_payees p
      where p.id = social_accounts.legal_payee_id and p.org_id = social_accounts.org_id)
  );

alter table public.live_posts
  add column if not exists submission_id uuid references public.video_submissions(id) on delete set null,
  add column if not exists platform text,
  add column if not exists next_sync_at timestamptz,
  add column if not exists sync_locked_at timestamptz,
  add column if not exists sync_error_count integer not null default 0,
  add column if not exists last_sync_error text;

alter table public.live_posts
  drop constraint if exists live_posts_platform_check,
  drop constraint if exists live_posts_sync_error_count_check;
alter table public.live_posts
  add constraint live_posts_platform_check check (platform is null or platform in ('tiktok', 'instagram', 'youtube')),
  add constraint live_posts_sync_error_count_check check (sync_error_count >= 0);

create unique index if not exists live_posts_org_submission_key
  on public.live_posts (org_id, submission_id) where submission_id is not null;
create index if not exists idx_live_posts_next_sync
  on public.live_posts (next_sync_at) where sync_locked_at is null and post_url is not null;

drop policy if exists live_posts_org_owner on public.live_posts;
create policy live_posts_org_owner on public.live_posts
  for all to authenticated
  using (exists (
    select 1 from public.organizations o
    where o.id = live_posts.org_id and o.owner_user_id = (select auth.uid())
  ))
  with check (
    exists (select 1 from public.organizations o
      where o.id = live_posts.org_id and o.owner_user_id = (select auth.uid()))
    and (submission_id is null or exists (
      select 1 from public.video_submissions s
      where s.id = live_posts.submission_id and s.org_id = live_posts.org_id
    ))
  );

alter table public.post_metric_snapshots
  add column if not exists capture_status text not null default 'ok',
  drop constraint if exists post_metric_snapshots_source_check,
  drop constraint if exists post_metric_snapshots_capture_status_check;
alter table public.post_metric_snapshots
  add constraint post_metric_snapshots_source_check
    check (source in ('youtube_api', 'scrape_creators', 'viral_app', 'shortimize', 'manual_audit')),
  add constraint post_metric_snapshots_capture_status_check
    check (capture_status in ('ok', 'unavailable', 'error'));

create unique index if not exists post_metric_snapshots_one_lock
  on public.post_metric_snapshots (live_post_id) where is_lock_snapshot;

revoke insert, update, delete on public.post_metric_snapshots from authenticated;
grant select, insert on public.post_metric_snapshots to service_role;
drop policy if exists post_metric_snapshots_org_owner on public.post_metric_snapshots;
create policy post_metric_snapshots_org_owner on public.post_metric_snapshots
  for select to authenticated
  using (exists (
    select 1 from public.organizations o
    where o.id = post_metric_snapshots.org_id and o.owner_user_id = (select auth.uid())
  ));

create table if not exists public.campaign_payout_rules (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  base_per_clip_cents integer not null default 0 check (base_per_clip_cents >= 0),
  min_view_floor integer not null default 0 check (min_view_floor >= 0),
  cpm_cents_per_1k integer not null default 0 check (cpm_cents_per_1k >= 0),
  cpm_cap_cents integer check (cpm_cap_cents is null or cpm_cap_cents >= 0),
  milestones_json jsonb not null default '[]'::jsonb check (jsonb_typeof(milestones_json) = 'array'),
  payout_window_days integer not null default 14 check (payout_window_days between 1 and 90),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, campaign_id)
);

alter table public.campaign_payout_rules enable row level security;
revoke all on public.campaign_payout_rules from public, anon, authenticated;
grant select, insert, update, delete on public.campaign_payout_rules to authenticated;

drop policy if exists campaign_payout_rules_org_owner on public.campaign_payout_rules;
create policy campaign_payout_rules_org_owner on public.campaign_payout_rules
  for all to authenticated
  using (exists (
    select 1 from public.organizations o
    where o.id = campaign_payout_rules.org_id and o.owner_user_id = (select auth.uid())
  ))
  with check (
    exists (select 1 from public.organizations o
      where o.id = campaign_payout_rules.org_id and o.owner_user_id = (select auth.uid()))
    and exists (select 1 from public.campaigns c
      where c.id = campaign_payout_rules.campaign_id and c.org_id = campaign_payout_rules.org_id)
  );

create table if not exists public.sync_usage_daily (
  org_id uuid not null references public.organizations(id) on delete cascade,
  usage_date date not null,
  provider text not null check (provider in ('youtube_api', 'scrape_creators')),
  calls_used integer not null default 0 check (calls_used >= 0),
  primary key (org_id, usage_date, provider)
);

alter table public.sync_usage_daily enable row level security;
revoke all on public.sync_usage_daily from public, anon, authenticated;
grant select, insert, update on public.sync_usage_daily to service_role;

commit;
