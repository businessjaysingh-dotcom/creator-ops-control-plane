-- 012_security_hardening.sql
-- DRAFT ONLY. Not committed, not applied. Needs Jay and Gemini approval first.
-- Target: live project orrxjjzihcbwzubhccvc only. Never wcifuownrcfvxpnrjvwa.
-- Goal: make the two intentional "RLS on, no policies" tables say so explicitly,
-- so the INFO advisor clears, without changing who can read or write anything.
-- The two SECURITY DEFINER portal functions and leaked password protection
-- need no SQL change (see SECURITY_AUDIT.md).

begin;

-- 1. cadence_intake_limits: rate-limit counters for the public upload routes.
--    Only public.cadence_limit_intake (SECURITY DEFINER, service_role only) touches it.
--    anon and authenticated have no table grants today. This adds an explicit
--    deny so that stays true even if a grant is added later by mistake.
revoke all on table public.cadence_intake_limits from public, anon, authenticated;

drop policy if exists cadence_intake_limits_deny_clients on public.cadence_intake_limits;
create policy cadence_intake_limits_deny_clients
  on public.cadence_intake_limits
  as restrictive
  for all
  to anon, authenticated
  using (false)
  with check (false);

comment on table public.cadence_intake_limits is
  'Server only. Written only by public.cadence_limit_intake (SECURITY DEFINER, executable by service_role). No client access by design.';

-- 2. org_connections: Slack and Discord webhook URLs and the Airtable token.
--    Read and written only by the service role from server-only code
--    (src/lib/org-connections.ts), after workspace() checks the signed-in owner.
--    service_role bypasses RLS, so a deny policy for anon and authenticated
--    does not affect it.
revoke all on table public.org_connections from public, anon, authenticated;

drop policy if exists org_connections_deny_clients on public.org_connections;
create policy org_connections_deny_clients
  on public.org_connections
  as restrictive
  for all
  to anon, authenticated
  using (false)
  with check (false);

comment on table public.org_connections is
  'Server only. Holds provider webhook URLs and the Airtable token. Accessed only by the service role from server code. No client access by design.';

-- 3. Document why the portal functions are SECURITY DEFINER and callable by
--    signed-in users. Comments only; grants and bodies are unchanged.
comment on function public.cadence_portal() is
  'Creator portal read. SECURITY DEFINER on purpose: creators are not org owners, so RLS would hide their rows. Scoped inside to auth.uid() with a confirmed email matching creators.email. Execute: authenticated only.';
comment on function public.cadence_proof(uuid, text) is
  'Creator saves an https analytics proof link on their own clip. SECURITY DEFINER on purpose. Scoped inside to auth.uid() with a confirmed email matching creators.email, link must start https:// and be at most 2048 chars. Execute: authenticated only.';

commit;

-- Read-only checks to run after applying (all should show the expected values):
-- select tablename, policyname, permissive, roles, cmd from pg_policies
--   where tablename in ('cadence_intake_limits','org_connections');
--   expect 1 RESTRICTIVE policy each, roles {anon,authenticated}
-- select c.relname, c.relacl from pg_class c join pg_namespace n on n.oid=c.relnamespace
--   where n.nspname='public' and c.relname in ('cadence_intake_limits','org_connections');
--   expect no anon or authenticated entries
-- select proname, proacl from pg_proc where proname in ('cadence_portal','cadence_proof');
--   expect unchanged: {postgres=X/postgres,authenticated=X/postgres}
-- Then re-run the security advisor: expect the 2 INFO items gone,
-- the 2 SECURITY DEFINER WARNs and the leaked password WARN still listed.
-- App smoke test: creator portal loads, saving a proof link works,
-- Connections page shows saved connections, creator upload from /submit works.
