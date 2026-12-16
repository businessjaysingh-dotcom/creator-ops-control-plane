begin;

create table if not exists public.org_connections (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  provider text not null check (provider in ('slack', 'discord', 'airtable')),
  webhook_url text,
  secret_token text,
  config_json jsonb not null default '{}'::jsonb,
  masked_hint text,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, provider)
);

-- No browser policies. Even the owner must use the workspace-checked server actions.
alter table public.org_connections enable row level security;
revoke all on public.org_connections from public, anon, authenticated, service_role;
grant select, insert, update on public.org_connections to service_role;

-- Preserve every provider introduced by 002. Both 003 migrations leave this check intact.
alter table public.webhook_deliveries drop constraint if exists webhook_deliveries_provider_check;
alter table public.webhook_deliveries add constraint webhook_deliveries_provider_check
  check (provider in ('discord', 'airtable', 'viral_app', 'shortimize', 'dots', 'wise', 'slack'));

commit;
