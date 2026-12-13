# Handoff: Option 1 End-to-End Pipeline Live (2026-12-12)

## Verified Live Production State
- **Repo:** `https://github.com/jayy8800/creator-ops-control-plane` (`main` @ `1640e14` + housekeeping docs; `15/15` Vitest passing, clean Next.js 15 build)
- **Live URL:** `https://creator-ops-control-plane.vercel.app` (`/`, `/submit`, `/app`, `/portal`)
- **Live Integrations (all verified in production):**
  - **Supabase (`orrxjjzihcbwzubhccvc`):** `001`, `002`, `003` migrations applied + explicit `service_role` grants (`anon` revoked). `/submit` persists to `video_submissions`; `/app` reads live `video_submissions` + `webhook_deliveries`.
  - **Discord (`#submissions`):** `POST /api/qa/feedback` fires live webhook (`HTTP 204`) and logs to `webhook_deliveries`.
  - **Airtable (`appdYJkTaJoSmBtr8` / `tblTmuw0BaUvDN5KU` `Submissions`):** Verified live `HTTP 200` row creation (`rec1cayM6EImLDLYO`) + PATCH updates + working `Retry` in `Connections & Rules`.
- **Stack & ICP Reference:** See `STACK_DECISIONS.md` (do NOT add Phase 2 tools until after first paying client; skip `inBeat` and `Somerce`).

## Next Milestone (Holding Outreach & Looms Until Launch-Ready)
**Milestone 1: Supabase Auth + Full Supabase Persistence**
1. Add Supabase Auth (login/signup flow + middleware/server session checks protecting `/app` and operator API routes).
2. Replace remaining static mock data across `/app` (payouts, client margins, spark radar, watchlist, connections) and `/portal` with real org-scoped Supabase Postgres persistence and RLS.

## 2026-12-13 · Milestone 1 implementation on feat/milestone-1-auth-and-db

Branch only. The live production notes above describe the prior release. No live database changes, provider tests or production deployment performed in this session.

- Auth uses Supabase SSR cookies, verified users, password signup/login, callback, sign-out and protected operator routes. Every new auth user receives an organization. Operators use their configured agency if owned, otherwise their oldest owned organization. Public intake uses a server-resolved organization and owner. Only the configured agency can use shared Discord and Airtable credentials.
- Replaced sample screens with live QA, assignment, weekly draft totals, monthly linked ledger costs, campaign settings, Spark expiry, a watchlist of held/missing/awaiting-publication posts, connections and delivery history. Weekly estimates use Monday UTC and approval review times. They require linked creators and campaigns. Drafts do not post ledger entries or move money. Existing ledger entries drive portal earnings. Confirmed creator email matches control portal reads and analytics proof edits.
- Retry preserves event names, tracks attempts and parent IDs, and uses a five-minute suggested manual retry time. Failed Airtable permissions have separate 401/403 guidance. No background retries or Phase 2 dependencies.
- Verification passed: npm test (25/25), npm run build (Next 15.5.29), 11 local HTTP checks. Temporary PostgreSQL (PGlite, stub auth schema) ran migrations and reran the new file, verified two-user isolation, signup, duplicate keys including null org webhooks, TRUNCATE denial, creator read and proof access. No real hosted Auth or provider calls tested.

### Exact next step — apply and verify on Supabase
1. PostgreSQL 15+. After the already applied 003_intake_and_delivery_pipeline.sql, run supabase/migrations/003_milestone1_auth_and_grants.sql manually in SQL Editor. Both names start with 003 by request, so do not rely on automatic migration version ordering. The transaction stops on pre-existing duplicate webhook keys, including null orgs. Review duplicates before retrying. No legacy workspaces changes. TRUNCATE revocation targets only the eleven named Cadence tables.
2. Enable email/password and Confirm email, set the Site URL and allow the deployment's /auth/callback. Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY at build time. Keep SUPABASE_SERVICE_ROLE_KEY server-only and ensure any SUPABASE_URL targets the same project.
3. Sign up and confirm the agency owner. Existing users without an organization need an organizations row with their owner_user_id, name and unique slug. Set server-only CADENCE_AGENCY_ORG_ID to the agency organizations.id and redeploy. Retain existing Discord and Airtable server settings. Verify historical unassigned submissions and deliveries before manually assigning their org_id and submission owner_user_id. No automatic claim of historical data.
4. Verify two accounts cannot see each other's records. Submit a public clip, link its creator and campaign in QA, check the confirmed creator portal and proof write, then verify a controlled manual retry with authorized test destinations. Hold outreach and Phase 2.
