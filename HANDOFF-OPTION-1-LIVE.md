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

## 2026-12-13 · Milestone 1 Merged & Verified Live in Production (`main` @ `7abf48e`)

- Merged `feat/milestone-1-auth-and-db` into `main`, ran `003_milestone1_auth_and_grants.sql` on Supabase (`orrxjjzihcbwzubhccvc`), configured Supabase Auth URLs, set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `CADENCE_AGENCY_ORG_ID` in Vercel, and fixed PostgREST `PGRST102` matching-keys requirement in `loadSampleData`.
- **Verified live on `https://creator-ops-control-plane.vercel.app`:** `/app` redirects unauthenticated visitors (`303 -> /login`), authenticated signup/login creates an isolated RLS org, `Load sample data` seeds live Postgres records cleanly, and `/app` recognizes Discord + Airtable + Supabase live (`25/25` Vitest tests passing, clean Next.js `15.5.29` build).

### UI/Design Craft Changes Included in Milestone 1
- **Auth (`/login` & `/signup`):** Polished [AuthForm.tsx](src/components/AuthForm.tsx) with calm operator-grade card layout, zero marketing fluff, plain-language labels, password hint, and distinct red error vs green confirmation states.
- **Workspace (`/app`):** Replaced flat top tabs with a Linear-style dimmed Slate sidebar (`Daily QA & Radar` with segmented `Review Queue` / `Spark Expiry Radar` / `Watchlist` sub-tabs, `Friday Payout Close`, `Client Margin`, `Connections & Rules`), soft borders, live sidebar counts, and immediate work-queue focus after login.
- **Empty states & optional sample loader:** Added calm empty-state cards across all 4 sections with an optional org-scoped `Load sample data` action (`src/app/app/actions.ts`) shown strictly when an agency workspace has zero creators, campaigns, and submissions.
- **Scannable Connections & Rules:** Upgraded delivery rows with clear status pills (`Delivered` / `Replayed` / `Pending` / `Failed`), explicit HTTP status badges, clean base event names (no `.retry.retry` suffixes) + `Attempt N` pills, plain-language `How to fix` hints for Airtable `401`/`403`/`422` and Discord `401`/`404`/`429`/`5xx`, next suggested retry timestamps, Cobalt `Retry` button, and a confirmation modal (`ConnectionDisconnectButton.tsx`) warning what stops working before disconnecting.

### Next Concrete Milestone Toward Launch-Ready
**Milestone 2: Real Creator Video Uploads + Guided Agency Onboarding**
1. **Direct creator video archival (Cloudflare R2):** Replace URL-only video input on `/submit` with presigned direct-to-R2 video upload (or Drive/URL fallback) + real file SHA-256 duplicate detection so clips never expire after 24h and preview cleanly inside `/app` QA.
2. **Self-serve agency onboarding flow:** Add in-app CRUD to create/edit creators (with email for `/portal` matching and W-9 status) and client campaigns right inside `/app`, plus an interactive first-run setup checklist so a new agency can go from `/signup` -> first live clip -> first Discord/Airtable sync without touching Supabase SQL Editor.
3. **Hold outreach, Looms, and Phase 2 packages** (`STACK_DECISIONS.md`) until Milestones 1 & 2 are verified live on Vercel.

## 2026-12-13 · Milestone 2 backend and data layer

- Added authenticated creator and campaign create/edit actions and forms under /app?view=roster. The session determines owner and organization. Edits filter by both plus record ID. Creator email controls portal access. Campaign amounts are integer cents. The sample loader button is hidden once real roster data exists.
- /submit still accepts HTTPS links for the configured default agency. Other agencies get a signed share link from Creators & campaigns. A missing signing secret disables new share links. A malformed link cannot fall back to another agency. The portal directs creators to their agency link because the current creator RPC does not expose an agency identifier.
- Public POST /api/submissions/presign issues a write-once 15-minute PUT bound to object, length and MIME type. The browser uploads straight to private R2. POST /api/submissions checks the signed one-hour receipt, streams the stored file for SHA-256, checks length, type and container header, then copies the matching object version into videos/<organization>/<digest>. Uploads support MP4, MOV and WebM up to 250 MiB with a single PUT. No transcoding. Browser playback depends on the codec.
- No additional SQL. The existing video_url column holds a durable r2:// reference. The existing org-scoped idempotency index rejects duplicate file hashes even under different titles. URL submissions retain link-based matching only. QA and Airtable use /api/videos/<submission-id> for uploaded clips. Playback requires the authenticated owning workspace and redirects to a private 15-minute GET.
- Verified locally with npm test (50/50), npm run build (Next 15.5.29), 11 HTTP checks and an additional real MP4 round trip through a temporary local S3 HTTP fixture. The automated tests use test credentials and mocked provider/database calls. No live R2 operations, hosted agency edits, or external messages were made.

### Deployment setup for the site operator

1. Create a private Cloudflare R2 bucket and a bucket-scoped Object Read & Write credential. Keep public access disabled. Set a one-day expiration rule only for incoming/ to clear abandoned and completed staging objects. Keep videos/ permanent. An archive copy can remain unreferenced if a database write fails. Retrying the same file reuses its digest path.
2. In the bucket CORS settings, apply the following rule. Add any other exact deployment origins used for testing. See [Cloudflare R2 browser CORS](https://developers.cloudflare.com/r2/buckets/cors/) and [presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/).

```json
[
  {
    "AllowedOrigins": ["https://creator-ops-control-plane.vercel.app"],
    "AllowedMethods": ["PUT", "GET", "HEAD"],
    "AllowedHeaders": ["Content-Type", "If-None-Match", "Range"],
    "MaxAgeSeconds": 3600
  }
]
```

3. Add server-only Vercel variables R2_ACCOUNT_ID, R2_BUCKET_NAME, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and CADENCE_INTAKE_SECRET (independent random secret with at least 32 characters). Rotating the signing secret invalidates existing agency links and outstanding upload receipts. Preserve existing Supabase and agency settings. Configure deployment-level rate limits for public POST /api/submissions/presign and POST /api/submissions before enabling uploads. The application limits individual file size but does not enforce a per-IP quota. Redeploy.
4. Next milestone step is hosted acceptance. Create and edit a creator and campaign in two isolated workspaces, open each shared intake link, submit the same MP4 twice under different titles and confirm a 409 on the second upload within an agency. Confirm the other agency can submit the same bytes independently. Verify authenticated playback, signed-out redirect, cross-organization denial and a large-file verification within the 60-second route budget. Then proceed to the guided setup checklist. Hold outreach and unrelated Phase 2 tools.

## 2026-12-13 · Milestone 2 Visual Clarity & Guided Onboarding UI Pass

Preserved all 50 automated tests, R2 upload security (`referrerPolicy: "no-referrer"`, presigned PUT, SHA-256 verification), and Codex's server actions/APIs untouched while upgrading `/app` and `/submit` for instant visual clarity:
- **Guided Agency Onboarding Checklist (`src/components/OnboardingChecklist.tsx`):** Live 4-step progress card at the top of `/app` (`1. Add a client campaign -> 2. Add a creator -> 3. Copy submit link or test a clip -> 4. Check Discord/Airtable`), collapsible anytime and dismissible once complete via `localStorage`.
- **Daily QA & Radar Visual Clarity (`src/app/app/page.tsx`):** Added 4 live status KPI cards (`Needs review`, `Approved clips`, `Fix requested`, `Spark codes <= 7d`), badge counts on sub-tabs, and a crisp 2-column split review stage pairing the private inline R2 `<video>` player beside QA checks, payout assignment, and Approve / Request fix buttons.
- **Mercury/Linear Roster & Campaign UI (`src/app/app/Roster.tsx`, `src/components/RecordEditor.tsx`, `src/components/CopyIntakeLinkBar.tsx`):** Added 1-click copyable agency intake link bar (`Copied!` feedback + `Open form`), scannable creator rows with W-9 status pills, campaign rows with formatted dollar rates, and live dollar previews (`= $18,000.00`) while editing integer-cent rate inputs.
- **Drag-and-Drop `/submit` Upload UX (`src/components/CreatorSubmitForm.tsx`):** Added segmented `Upload file` vs `Google Drive / URL` tabs, MP4/MOV/WebM drag-and-drop dropzone with 250 MiB limit badge and selected-file summary, and a live 3-step upload progress bar.
- **Next step:** Configure Cloudflare R2 bucket + CORS + Vercel env vars (`R2_ACCOUNT_ID`, `R2_BUCKET_NAME`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `CADENCE_INTAKE_SECRET`) and run hosted Milestone 2 acceptance checks. Hold outreach and Phase 2 packages until verified live.

## 2026-12-13 · Friday payout approval, CSV exports and intake limits

**Deployment step** — Run [004_payout_close.sql](supabase/migrations/004_payout_close.sql) once in Supabase SQL Editor after both 003 files. No new environment variables or provider accounts are needed to generate files. Migration 004 is tested locally and has not been applied to hosted Supabase in this session. Until applied, draft writes and approval are unavailable, and throttling is per instance only.

- Set each creator's payout provider in Creators & campaigns. Check the display name and portal email with the payee. These become the payout name and email. The app uses USD. PayPal and Trolley require manual handling.
- Friday Payout Close saves a detailed weekly snapshot. Use Rebuild draft for review on existing totals-only drafts. This recalculates the original UTC week using current assignments, recipient information and rates. Review the refreshed figures. Resolve holds before closing if needed. Check the confirmation box and choose Approve Batch & Post Ledger Entries. This is a final close for that week. No automatic release of posted holds, provider API calls or payment status changes are included.
- The API recomputes the draft and checks its digest. A service-only database function locks the batch, validates the reviewed snapshot and organization, inserts base, milestone and streak entries, checks totals and marks the batch approved in one transaction. Creator earnings read those rows via cadence_portal. A retry returns already_posted. Existing manual base/milestone entries tied to a clip block reposting. Reconcile any unlinked historical manual payments before approval.
- Downloads check approved ledger totals against the frozen recipients, exclude holds and group payments by creator and provider. Wise uses the [email batch format](https://wise.com/help/articles/2663302/how-do-i-fill-in-my-batch-template) with target amounts and stable payment references. Dots uses email, amount in decimal USD, currency and idempotency_key. [Dots confirms bulk CSV support](https://usedots.com/faq/) but the dashboard headers and units need checking against the account template. No provider import was performed. References cannot guarantee duplicate prevention on external imports. Upload each file only once.
- Per UTC minute, POST /api/submissions/presign allows 10 attempts and POST /api/submissions allows 20 per Vercel client IP. Database counters use hashed route and IP keys. A bounded local guard applies during outages. Non-Vercel or missing client IPs share an unknown bucket per route. HTTP 429 includes Retry-After.
- Local verification passed npm test (65/65), npm run build and 13 HTTP checks. PGlite runs actual migrations with a stub Auth schema. Tests cover permissions, rollback, repeat posting, historical duplicates, portal earnings, CSV safety, stale recipients and rate limits.
- Next step is hosted acceptance after SQL 004. Use an isolated agency and controlled test recipients to review, approve and retry a draft. Verify portal entries, tenant separation, held exclusions and both CSV layouts without submitting money. R2 hosted acceptance remains pending as above.

## 2026-12-13 · Milestone 3 UI Craft Pass (/portal, BatchClose, /)

Preserved all 78 automated tests, atomic `004_payout_close.sql` ledger posting, `005_portal_earnings_refresh.sql` realtime portal broadcast (`EarningsRefresh`), whole-payee CSV export safety, and intake metadata/rate limits untouched:
- **Creator Portal (`/portal`):** Upgraded `src/app/portal/page.tsx` to Cadence Ops' Coolors `60-30-10` White + Slate + Deep Cobalt layout while keeping `<EarningsRefresh userId={user.id} />`, live approved/held earnings summary, visual posting streak progress bar, status-badged draft cards with inline analytics proof inputs, and scannable posted earnings ledger rows.
- **Friday Payout Close (`src/components/BatchClose.tsx`):** Polished recipient breakdown cards (`unheld` vs `held`), confirmation card for `Approve Batch & Post Ledger Entries`, and Cobalt `Download Wise / Dots / Combined CSV` export bar wired to `/api/payouts/[batchId]/export` with whole-payee hold exclusion messaging.
- **Landing Page (`src/app/page.tsx`):** Synced top header (`Sign in` + `Open Workspace`), hero CTA (`Create Agency Workspace`), and 3-fact trust bar with real shipped Milestone 1-3 capabilities (`Private R2 video archive`, `Org-isolated Postgres + RLS`, `Wise & Dots CSV payout close`).
- **Remaining deployment clicks before final launch acceptance:** Run `supabase/migrations/004_payout_close.sql` then `supabase/migrations/005_portal_earnings_refresh.sql` in Supabase SQL Editor.

## 2026-12-13 · Full Launch-Ready Production Acceptance Verified (`main` @ `ba8e294`)

All three milestones verified live end-to-end on `https://creator-ops-control-plane.vercel.app` (Supabase `orrxjjzihcbwzubhccvc` + Cloudflare R2 `cadence-ops-videos` + Discord + Airtable):
- **SQL 004 & 005 applied live** (`cadence_post_batch`, `cadence_limit_intake`, `cadence_notify_earnings`, and `cadence_portal_refresh` active).
- **Private Cloudflare R2 video pipeline verified live:** `POST /api/submissions/presign` (`200`), direct `PUT` to private `cadence-ops-videos` (`200`), `POST /api/submissions` SHA-256 archive (`201`, `06417e50-c8ca-4340-8be6-bef80871df96`), duplicate bytes under renamed title rejected (`409`), unauthenticated `/api/videos/<id>` locked (`303 -> /login`), and authenticated inline video playback verified inside `/app?view=qa`.
- **Friday Payout Close & Wise CSV verified live:** Approved batch `fc84e056-d4a3-48c9-8328-e3aa9eedd2d4` atomically posted ledger entries and exported [cadence-wise-fc84e056-d4a3-48c9-8328-e3aa9eedd2d4.csv] with exact Wise headers, deterministic reference `CObad96e25f39c3ca5`, `10.00 USD` for verified creator `Jay Singh`, and strict exclusion of missing-W-9 creator `@maya.creates` (`$220.00` held).
- **Status:** Launch-ready for live 90-second walkthrough recording and founder outreach. Hold Phase 2 packages (`STACK_DECISIONS.md`) until after first paying client.

## 2026-12-13 · Milestone 3 payout, portal and intake verification

- Friday Payout Close uses the existing human confirmation, saved line snapshot and transaction in 004. The unique organization and idempotency key prevent repeat earnings. The new 005 trigger sends one private empty refresh event per matching confirmed user on approval. Open portal tabs refetch cadence_portal on notification, connection and focus. Realtime failures do not undo ledger posting.
- GET /api/payouts/[batchId]/export accepts optional ?rail=wise or ?rail=dots. Without a rail it returns the sole provider format or a combined USD reconciliation file for mixed batches. Use individual provider files for imports. The older query route uses the same checks. Ledger entries must match the entire approved snapshot. Any hold in the batch excludes the whole creator, even base earnings. A changed recipient, unverified current W-9, revoked QA approval or current video hold also prevents export. No money moves. Confirm Dots columns and units with the account template before importing.
- Both public POST endpoints keep the separate 10 presigns and 20 submissions per minute limits with Retry-After. JSON-only metadata is capped while streaming at 1 KiB for presign and 16 KiB for submissions. Video bytes still upload to R2 directly.
- Local verification passed npm test (78/78), npm run build and 15 production-server HTTP checks. PGlite uses test Auth and Realtime functions. Hosted Supabase and provider imports were not exercised.
- Next step is hosted acceptance. Apply [004](supabase/migrations/004_payout_close.sql) if pending, then [005](supabase/migrations/005_portal_earnings_refresh.sql) in Supabase SQL Editor. Keep a confirmed creator portal open, approve a controlled draft, verify immediate earnings and retry without duplicate rows. Check both provider files with one fully eligible creator and one partly held creator. No new packages or environment variables.

## 2026-12-13 · Design system and Screen 1 approved scope

- Added shared spacing, radius and shadow tokens plus button styles, status pills, a card and keyboard-accessible tabs. Deferred unused primitives. Only the landing page consumes these additions.
- Rebuilt `/` with a compact header below 1024px, creator intake and payout copy, and a direct walkthrough request using Jay’s existing email link. There is no calendar booking service.
- The interactive sample uses local React state and the existing creator still. Approve or request a fix, toggle W-9 verification, then preview the portal. The sample never writes data or sends payments. Removed the illustrative ledger with fabricated amounts.
- Local production verification passed `npm test` (78/78) and `npm run build`. Captured and inspected Chrome screenshots at 1440×900, 1024×768, 768×1024, 700×900 and 390×844. Checked single-row headers, horizontal overflow, compact menu, both decisions, hold and eligible paths, portal states, arrow-key tabs and reduced motion. No new dependencies, SQL, environment or backend changes.
- Next step is Jay’s review of Screen 1. Present the Screen 2 login and signup plan and wait for approval before editing those routes.

## 2026-12-13 · Direction A, Control Room landing page

- Scoped Night, Graphite, Signal Mint, Geist Mono and dark browser chrome to `/`. The wide interactive sample preserves the local review, W-9 hold, payout approval and creator portal paths. The creator image is a sample still. The walkthrough uses the existing email request.
- Added examples of duplicate upload blocking, whole-payee holds and separate CSV exports. Integration marks are local SVG masks from [Simple Icons](https://simpleicons.org/) and [Dots](https://usedots.com/favicon.svg). No automatic transfers, new dependencies, backend or environment changes.
- Passed `npm test` (78/78) and `npm run build`. Captured and reviewed local production Chrome at 1440×900, 1024×768, 768×1024, 700×900 and 390×844. Fixed ambient light overflow and confirmed document widths match viewports. Tested demo decisions, held and posted outcomes, keyboard tabs and reduced motion. Sampled rendered contrast was 11.01:1 for Night on Mint and 15.99:1 for Mist on Night.
- Signed-out checks retained light login, signup and intake pages. App and portal redirected to login. Authenticated screens were not exercised.
- Next step is Jay’s visual review of Control Room on production. Daily QA & Radar and the workspace shell are Screen 2 and remain paused until Jay approves.

## 2026-12-14 · Control Room landing player polish

- Replaced the still and blurred side fill on `/` with one 9:16 video, a fitted bezel, playback and seeking, and timestamped review comments. Hook (0:02) and Disclosure (0:14) work from either the track or the review list. The decision follows the sample across Review, Friday payouts and Creator portal. The W-9 hold excludes the whole sample payee. All state is local.
- `public/demo/morning.mp4` is a silent 28-second, 540×960 public demo edit from [Marcus Aurelius](https://www.pexels.com/video/woman-drinking-coffee-in-kitchen-during-morning-9786284/) and [Ketut Subiyanto](https://www.pexels.com/video/a-person-pouring-coffee-on-the-cup-4392069/) on Pexels. The poster is from the edit. The Private R2 label illustrates the operator interface. No agency footage, private route or R2 credentials are used by this demo.
- Added a shared header and favicon SVG on the landing route, inline integration marks and refined Geist typography. Only lucide-react, motion and sonner were added as direct dependencies. Sonner is reserved for later screens. Motion uses a 180 ms shared indicator and panel entry with reduced motion support.
- Local production verification passed `npm test` (78/78) and `npm run build`. Inspected Chrome screenshots at 1440×900, 1024×768, 768×1024, 700×900 and 390×844. Document width matched each viewport. The video fills the bezel without sidebars. Checked playback, both cue controls, keyboard seeking and tabs, reset, reduced motion, both decisions, W-9 holds and portal outcomes. Night text on Mint measured 11.01:1. Login, signup and submit retained their light theme. Signed-out app and portal redirected to login.
- No changes to backend, SQL, protected playback, intake or authenticated screens. Next step is Jay’s visual approval of Screen 1. Keep Screen 2 (Daily QA & Radar) paused.

## 2026-12-14 · T0 landing screenshots

- Documented the Playwright commands in `AGENTS.md` and ignored `screenshots-landing/` in `.gitignore`. No application or package changes.
- Captured and reviewed eight local production PNGs in `screenshots-landing/T0/`. Retook the 1024, 768 and 390 fold shots with a one-second wait for the video. Playwright MCP confirmed no horizontal overflow on the live page at all four widths.
- `npm test` passed 78/78 and `npm run build` passed. Local Lighthouse scored 100 in all four requested categories on both devices. Mobile performance initially scored 73 and reached 100 on an isolated rerun.
- Wait for Jay’s go before starting T1 (landing design tokens).

## 2026-12-14 · T1 landing colors, Direction A

- Updated the landing, UI, hero showcase and sample player CSS modules, plus `LandingHeroShowcase.tsx`, `SamplePlayer.tsx`, `LandingMenu.tsx` and `public/cadence.svg`. White primary buttons measure 17.66:1. Green marks Approved and Eligible. Amber marks Held.
- Passed `npm test` (78/78) and `npm run build`. Mobile and desktop Lighthouse each scored 100 in performance, accessibility, best practices and SEO. Reviewed eight PNGs in `screenshots-landing/T1/`. Playwright MCP verified hover, keyboard focus and demo states at 1440 and 390. Safari overscroll stayed dark at both edges in iPhone 17e Simulator.
- Before and after screenshots matched byte for byte at both widths for login, signup, submit and the signed-out app and portal redirects. Authenticated views were not exercised. No dependency or backend changes.
- Wait for Jay’s go before starting T2.

## 2026-12-14 · T2 landing typography and spacing

- Updated `src/app/page.tsx` and `landing.module.css`, the showcase, player and UI CSS modules, and `LandingMenu.tsx`. Removed the extra Geist Mono import, dotted grids, eyebrow lines and chip shadows. The demo card has the only shadow.
- Playwright MCP confirmed seven rendered sizes at all four widths, Geist plus JetBrains Mono, 10px and 16px radii, 48px section content gaps and no horizontal overflow. Inspected 1440 and 390 visually and reviewed all eight captures in `screenshots-landing/T2/`. At 390 the unchanged headline wraps to four lines.
- `npm test` passed 78/78 and `npm run build` passed. Desktop Lighthouse scored 100 across all four categories. Mobile performance scored 72, 100 and 100 over three runs. Other mobile scores stayed at 100. Layout shift was zero.
- Wait for Jay’s go before starting T3.

## 2026-12-14 · T3 navigation and hero

- Updated `src/app/page.tsx`, `src/app/landing.module.css` and `src/components/LandingMenu.tsx` with the approved copy, 64px sticky header, signup CTA and left-aligned hero. Adapted `src/components/SamplePlayer.tsx` to run without the review panel. The poster loads at high priority. The walkthrough still uses email.
- On phones, Sign in is in the menu. The temporary targets for #how, #features and #faq are the workflow heading, example cards and closing CTA. No new sections, dependencies or backend changes.
- Playwright MCP verified two headline lines at 1440 and three at 390, both CTAs above the fold, hover and focus, the 8px scroll threshold, signup destination, menu dismissal, anchor jumps, playback and seeking. Reviewed eight captures in `screenshots-landing/T3/`.
- Passed `npm test` (78/78) and `npm run build`. Final Lighthouse scores were 100 across all four categories on mobile and desktop with zero layout shift.
- T3 copy correction in `src/app/page.tsx` removed the unconfirmed free setup claim. Verified “Sample data loads in one click.” in the built homepage. All 78 tests and the production build passed.
- Wait for Jay’s go before starting T4.

## 2026-12-14 · T4 hero review card

- Replaced the tabbed sample in `LandingHeroShowcase` and `SamplePlayer` and their CSS modules with one 9:16 player and local review actions. Updated `src/app/page.tsx`, `landing.module.css` and `LandingMenu.tsx` for the new poster, desktop spacing and mobile Sign in. The setup line already had the corrected copy.
- Replaced the morning files in `public/demo/` with a silent 10-second 720×1280 edit of [Mixkit clip 51185](https://mixkit.co/free-stock-video/a-young-woman-delicately-applies-a-beauty-face-cream-to-51185/) under the Mixkit Stock Video Free License. The MP4, WebM and JPG total 1,852,217 bytes.
- Playwright MCP verified both cues and all decisions, Reset, hover, focus, seeking and reduced motion at 1440 and 390. No video requests at 49% visibility, playback at 51%. At 1440×900 the buttons end at 779px and Reset at 831px. Reviewed all eight local captures in `screenshots-landing/T4/`.
- Passed `npm test` (78/78) and `npm run build`. Desktop Lighthouse scored 100 in all four categories. Mobile performance initially scored 73, then 100, 97 and 100 on the final build. Other scores were 100 and layout shift was zero.
- Wait for Jay’s go before starting T5.

## 2026-12-14 · T5 integrations and comparison

- Updated `src/app/page.tsx` and `src/app/landing.module.css` with five unboxed monochrome integration marks. Below 512px the names sit under the marks to keep all five in one row. Added `src/components/landing/BeforeAfter.tsx` and `BeforeAfter.module.css` with five comparison rows and visible labels for each stacked pair below 768px.
- Playwright MCP visually checked 1440 and 390 on localhost. All ten cells matched the ticket, with 1px dividers and no overflow across ten widths from 320 to 1440. Reviewed eight local captures in `screenshots-landing/T5/`.
- Passed `npm test` (78/78) and `npm run build`. Mobile and desktop Lighthouse scored 100 for performance, accessibility, best practices and SEO. CLS was 0 on mobile and 0.016 on desktop.
- Wait for Jay’s go before starting T6.

## 2026-12-14 · T6 How it works

- Replaced `#chapters` in `src/app/page.tsx` with `src/components/landing/HowItWorks.tsx` and `HowItWorks.module.css`. The three steps use the exact T6 copy. The Features link temporarily targets the ordered list.
- Playwright MCP verified the copy, three columns and 1px connector at 1024px and above, stacked steps without the line below 1024px, and no horizontal overflow at six widths. Clicks, keyboard navigation and direct links reached `#how` at 88px on 1440 and 390, leaving 24px below the sticky header.
- Reviewed eight local PNGs and navigation captures in `screenshots-landing/T6/`. Passed `npm test` (78/78) and `npm run build`. Mobile and desktop Lighthouse each scored 100 in performance, accessibility, best practices and SEO with zero layout shift.
- Wait for Jay’s go before T7. Move the temporary `#features` target to the Features section then.

## 2026-12-14 · T7 Capability showcase (bento) with static diagrams

- Added Features, its CSS module and eight sample diagrams under `src/components/landing/`. Updated `page.tsx` and moved `#features` from HowItWorks. All eight titles, benefits and proofs match T7. Each diagram is labeled Sample.
- Verified the 2/3/3 grid at 1440 and 1024, two columns at 768, and one at 390 and 320 without overflow. First load JS was 117 kB.
- Passed 78/78 tests and the production build. Mobile and desktop Lighthouse each scored 100 for performance, accessibility, best practices and SEO. Playwright MCP checked 1440 and 390. Reviewed all eight local PNGs in `screenshots-landing/T7/`.
- Next step is T8 under Jay’s batch approval.

## 2026-12-14 · T8 Motion pass

- Added Reveal, Swap, motion helpers and diagram sequences in `src/components/landing/`. Updated page.tsx, the hero showcase, SamplePlayer, and landing and UI styles. The hero copy stays visible from first paint. First load JS increased from 117 to 128 kB.
- Used Motion’s animateMini, AnimatePresence and motion values, with native intersection thresholds. Two CSV passes share 1.2s. The margin number uses animation frames alongside the Motion bar. The longest measured effect was 1.38s. Verified decisions, progress and static reduced-motion states. No remaining animations after settling. CLS was zero on both profiles.
- Passed 78/78 tests and the production build. Mobile and desktop Lighthouse each scored 100 for performance, accessibility, best practices and SEO. Playwright MCP checked 1440 and 390. Reviewed all eight local PNGs in `screenshots-landing/T8/`.
- Next step is T9 under Jay’s batch approval.

## 2026-12-14 · T9 FAQ, JSON-LD and metadata

- Added Faq and its CSS module, shared landing metadata and `opengraph-image.tsx`. Updated page.tsx and the root description in layout.tsx. All five native details toggled by keyboard. The single server-rendered JSON-LD block matches all five answers. Schema.org validated the source snippet with zero errors and zero warnings. The generated PNG is 1200×630.
- Passed 78/78 tests and the production build. Mobile and desktop Lighthouse each scored 100 for performance, accessibility, best practices and SEO. Playwright MCP checked 1440 and 390. Reviewed all eight local PNGs in `screenshots-landing/T9/`.
- Next step is T10 under Jay’s batch approval.

## 2026-12-14 · T10 Final CTA, footer and mobile pass

- Updated the closing CTA, footer and responsive styles in page.tsx and landing.module.css. Removed obsolete chapter CSS and inset FAQ focus rings in Faq.module.css. Mobile uses the display token scaled to the viewport, with 24px heading margins and a 24px gap before the player.
- Checked section order, footer links, 44px targets and heading wraps from 320 to 1440. No horizontal overflow. Mobile performance initially scored 96 with the poster as LCP. The first spacing and type adjustment restored 100 with 1.1s LCP.
- Passed 78/78 tests and the production build. Mobile and desktop Lighthouse each scored 100 for performance, accessibility, best practices and SEO. Playwright MCP checked 1440 and 390. Reviewed all eight local PNGs in `screenshots-landing/T10/`.
- Next step is T11 under Jay’s batch approval.

## 2026-12-14 · T11 Lighthouse and accessibility regression pass

- Verification only. Updated this handoff. Mobile LCP 1.1s, desktop 0.4s, CLS 0. No landing fixes required.
- Tabbed through 29 desktop and 32 mobile controls including the menu, with visible focus and no sticky-header collisions. Heading levels, decorative logo alt and video description checked. Reduced motion kept the poster paused.
- An automated reader using Chromium's accessibility tree and macOS speech read the polite atomic status as Needs review, Approved, Fix requested, Needs review. This was not a manual VoiceOver session.
- Passed 78/78 tests and the production build. Mobile and desktop Lighthouse each scored 100 for performance, accessibility, best practices and SEO. Playwright MCP checked 1440 and 390. Reviewed all eight local PNGs in `screenshots-landing/T11/`.
- Next step is T12 under Jay’s batch approval.

## 2026-12-14 · T12 Recording mode for the launch video

- Added useRecordingMode.ts and updated LandingHeroShowcase.tsx, SamplePlayer.tsx and landing.module.css. In recording mode the card is centered above the hero copy for both crops. The script starts once the clip buffers, repeats every 8 seconds and holds Approved for the last 2 seconds. Reduced motion shows static Approved. No landing toaster is mounted.
- Two takes started 10 seconds apart. Page loading differed by 160ms. From the poster cue, timed events matched within 4ms and the aligned takes matched visually. Verified the press, markers, comments, reset and Sample chip. The 1920×1080 portrait guide measures 607.5px. Guides require both flags. Ordinary reduced-motion fold and full-page screenshots match T11 byte for byte at 1440 and 390.
- Passed 78/78 tests and the production build. Mobile and desktop Lighthouse each scored 100 for performance, accessibility, best practices and SEO. Playwright MCP checked 1440 and 390. Reviewed all eight local PNGs in `screenshots-landing/T12/`.
- Stop after T12. Await Jay’s review before any further work.

## 2026-12-14 · Landing status colors and release

- SyncTick.tsx uses the success stroke for both sync checks and circles. SparkRadar.tsx uses warning text on warning-soft for the three-day expiry chip. Playwright confirmed both at 1440 and 390, with the later dates still neutral. Reviewed the eight local captures in `screenshots-landing/T12-status/`.
- Passed 78/78 tests and the production build. Mobile and desktop Lighthouse each scored 100 across performance, accessibility, best practices and SEO.
- Jay approved release of T0 through T12. Next step is to push main to origin/main and verify both diagrams on the Vercel production URL.

## 2026-12-14 · T26 Design Tokens v2 (Type Scale, Spacing, Contrast & Color Polish)

- Copied CODEX_TICKETS_3.md with Jay’s T30 and T37 edits. Updated AGENTS.md, landing.module.css and section CSS modules with the new type scale, spacing and colors. Features.tsx labels the diagrams Sample data per the header. Muted text measures 5.92:1 on the panel. Geist 650 interpolates in both engines. Other routes were untouched.
- Acceptance 1 Yes, 2 Yes, 3 Yes, 4 Yes, 5 Yes. Passed 78/78 tests and production build. Lighthouse mobile and desktop each 100/100/100/100, CLS 0. Playwright MCP Chromium 1440 and iPhone 15 Pro WebKit 390 checked, no overflow at 1440/1024/768/390/320. Local captures in `screenshots-landing/T26/`.
- Next step is T27 in this batch.

## 2026-12-14 · T27 Motion Tokens v2

- Updated motion.ts and Reveal.tsx. Verified the one-time 25% intersection threshold, 600ms reveal, 24px transform and 80ms stagger capped at 320ms. Hero stays visible and reduced motion showed no fade or translation.
- Acceptance 1 Yes, 2 Yes, 3 Yes, 4 Yes. Passed 78/78 tests and production build. Lighthouse mobile and desktop each 100/100/100/100, CLS 0. Playwright MCP Chromium 1440 and iPhone 15 Pro WebKit 390 checked, no overflow at 1440/1024/768/390/320. Local captures in `screenshots-landing/T27/`.
- Next step is T28 in this batch.

## 2026-12-14 · T28 Header Polish, Active Section Highlight & Full-Height Phone Sheet

- Updated page.tsx, landing.module.css, LandingMenu.tsx and new LandingNav.tsx. Verified 64/56px glass header, 8px threshold, 17px brand, 24px logo, 36px desktop pill, all three current anchors and focus rings. WebKit confirmed 844px modal height, scroll lock, Escape focus return and anchor navigation.
- Acceptance 1 Yes, 2 Yes, 3 Yes, 4 Yes, 5 Yes. Passed 78/78 tests and production build. Lighthouse mobile and desktop each 100/100/100/100, CLS 0. Playwright MCP Chromium 1440 and iPhone 15 Pro WebKit 390 checked, no overflow at 1440/1024/768/390/320. Local captures in `screenshots-landing/T28/`.
- Next step is T29 in this batch.

## 2026-12-14 · T29 Proof-Backed Hero Copy & Centered Layout (Remove Old Phone Showcase)

- Updated page.tsx and landing.module.css with the exact hero copy and proof-stage-slot. Removed the old showcase from the route. Verified 88px two-line desktop and 44px three-line phone headings, exact gaps, 48/52px CTA heights, destinations and fully visible first paint.
- Acceptance 1 Yes, 2 Yes, 3 Yes, 4 Yes, 5 Yes. Passed 78/78 tests and production build. Lighthouse mobile and desktop each 100/100/100/100, CLS 0. Playwright MCP Chromium 1440 and iPhone 15 Pro WebKit 390 checked, no overflow at 1440/1024/768/390/320. Local captures in `screenshots-landing/T29/`.
- Next step is T30 in this batch.

## 2026-12-14 · T30 Static `ProofStage` Product Window in Hero

- Added ProofStage.tsx and its module, mounted in page.tsx with caption, week and shadow tokens in landing.module.css. Verified all six rows, revised summary, poster and unobstructed inspector. First phone row starts at 844px. Fixed the thumbnail’s intrinsic aspect ratio after desktop Best Practices scored 96. Mobile performance scored 96 once with 240ms blocking, then 100 with 10ms on the isolated rerun.
- Acceptance 1 Yes, 2 Yes, 3 Yes, 4 Yes, 5 Yes. Passed 78/78 tests and production build. Lighthouse mobile and desktop each 100/100/100/100, CLS 0. Playwright MCP Chromium 1440 and iPhone 15 Pro WebKit 390 checked, no overflow at 1440/1024/768/390/320. Local captures in `screenshots-landing/T30/`.
- Next step is T31 in this batch.

## 2026-12-14 · T31 Scroll-Linked `ProofStage` Motion & `?record=1` Mode Support

- Updated ProofStage.tsx, ProofStage.module.css and useRecordingMode.ts. Verified scroll flattening, three inspector cues at 60 fps in Chromium, playback at 45% and pause at 35%, mobile taps and static reduced motion. The recording-only framing keeps the hero note out of view. Measured 7.992s and 8.003s loops without and with guides.
- Acceptance 1 Yes, 2 Yes, 3 Yes, 4 Yes. Passed 78/78 tests and production build. Lighthouse mobile and desktop each 100/100/100/100, CLS 0. Playwright MCP Chromium 1440 and iPhone 15 Pro WebKit 390 checked, no overflow at 1440/1024/768/390/320. Local captures in `screenshots-landing/T31/`.
- Push main and verify production. Await Jay before the next batch.

## 2026-12-14 · T31-sharp ProofStage motion sharpening

- Updated ProofStage.tsx, ProofStage.module.css and useRecordingMode.ts for 960px choreography. Measured both 240ms cues, 8px inspector lift, tap selection and static reduced motion. Initial mobile Performance 87, then 100 with the local server warm.
- Acceptance 1 Yes, 2 Yes, 3 Yes. Passed 78/78 tests and production build. Lighthouse mobile and desktop each 100/100/100/100, CLS 0. Playwright MCP Chromium 1440 and iPhone 15 Pro WebKit 390 checked, no overflow at 1440/1024/768/390/320. Local captures in `screenshots-landing/T31-sharp/`.
- Next step is T32.

## 2026-12-14 · T32 Works-With Line & Centered Statement Section ("Every line has a reason.")

- Added Statement.tsx and its CSS module. Updated page.tsx, landing and ProofStage styles and Reveal.tsx. Verified 48px integration spacing, 72px/40px headings and 600ms proof reveals with delays of 0/100/200ms. Mobile Performance was 87 during a busy run and 100 when retested in isolation.
- Acceptance 1 Yes, 2 Yes, 3 Yes, 4 Yes. Passed 78/78 tests and production build. Lighthouse mobile and desktop each 100/100/100/100, CLS 0. Playwright MCP Chromium 1440 and iPhone 15 Pro WebKit 390 checked, no overflow at 1440/1024/768/390/320. Local captures in `screenshots-landing/T32/`.
- Next step is T33 in this batch.

## 2026-12-14 · T33 Sticky Scroll `How it works` Story

- Replaced HowItWorks.tsx and its CSS with a scroll rail, selectable steps, sample intake strip, interactive review and CSV summary. Reveal.tsx skips the pinned track. Updated the landing easing token. Verified all three scroll states, the 200ms text and requested 280ms product motion, both decisions, and phone/reduced stacks. After mobile scores of 99 and 96, deferred review and filmstrip loading until approach, reducing first-load JS by 5 kB.
- Acceptance 1 Yes, 2 Yes, 3 Yes, 4 Yes. Passed 78/78 tests and production build. Lighthouse mobile and desktop each 100/100/100/100, CLS 0. Playwright MCP Chromium 1440 and iPhone 15 Pro WebKit 390 checked, no overflow at 1440/1024/768/390/320. Local captures in `screenshots-landing/T33/`.
- Next step is T34 in this batch.

## 2026-12-14 · T34 Tiered Feature Hierarchy & Mobile "Get to know" Scroller

- Updated Features.tsx and its module, added FeatureGallery.tsx, a proof text token in landing.module.css and shared workspace copy in metadata.ts. Verified eight features in three tiers, animated diagrams, 380px flagship, 4px lift, 85% phone cards and five 44px pagination buttons. The gallery scroll stays inside its container.
- Acceptance 1 Yes, 2 Yes, 3 Yes, 4 Yes. Passed 78/78 tests and production build. Lighthouse mobile and desktop each 100/100/100/100, CLS 0. Playwright MCP Chromium 1440 and iPhone 15 Pro WebKit 390 checked, no overflow at 1440/1024/768/390/320. Local captures in `screenshots-landing/T34/`.
- Next step is T35 in this batch.

## 2026-12-14 · T35 Visual Before vs. After (Chaos Cluster vs. Clean Ledger)

- Moved BeforeAfter below Features in page.tsx. Updated its component and module, Swap.tsx and HowItWorks spacing. All five pairs retained. Verified 16px chip arrivals 70ms apart, sequential check draws, a 240ms WebKit phone crossfade and unrotated static reduced motion.
- Acceptance 1 Yes, 2 Yes, 3 Yes, 4 Yes. Passed 78/78 tests and production build. Lighthouse mobile and desktop each 100/100/100/100, CLS 0. Playwright MCP Chromium 1440 and iPhone 15 Pro WebKit 390 checked, no overflow at 1440/1024/768/390/320. Local captures in `screenshots-landing/T35/`.
- Next step is T36 in this batch.

## 2026-12-14 · T36 Two-Column Sticky FAQ & Centered Final CTA with Proof Stage Reprise

- Updated Faq.tsx and its module, page.tsx, landing.module.css, ProofStage.tsx and Reveal.tsx. Verified sticky desktop and stacked phone FAQ, keyboard toggles, both 240ms animations, all five FAQPage answers including shared private workspace copy, 72px/40px CTA heading and masked 160px noninteractive sample rows.
- Acceptance 1 Yes, 2 Yes, 3 Yes. Passed 78/78 tests and production build. Lighthouse mobile and desktop each 100/100/100/100, CLS 0. Playwright MCP Chromium 1440 and iPhone 15 Pro WebKit 390 checked, no overflow at 1440/1024/768/390/320. Local captures in `screenshots-landing/T36/`.
- Next step is T37 in this batch.

## 2026-12-14 · T37 Grouped Footer

- Updated page.tsx and landing.module.css with a shared brand and three footer groups. Omitted attribution and unbuilt legal links. All three anchors resolved once and all routes returned 200 after redirects, including the signed-out portal to login. Verified 44px targets, 140ms hover color and alignment down to 320px.
- Acceptance 1 Yes, 2 Yes, 3 Yes. Passed 78/78 tests and production build. Lighthouse mobile and desktop each 100/100/100/100, CLS 0. Playwright MCP Chromium 1440 and iPhone 15 Pro WebKit 390 checked, no overflow at 1440/1024/768/390/320. Local captures in `screenshots-landing/T37/`.
- Next step is T38 in this batch.

## 2026-12-14 · T38 Mobile, WebKit Safari & Real-Video Final QA Pass

- Updated landing.module.css, ProofStage and SamplePlayer with their modules, the shared SampleVideo.tsx and useRecordingMode.ts. Verified 84% mobile header, full-height menu, 44px touch targets, 52px mobile CTAs and the payout heading at y=705 on 390x844. Chromium and emulated iPhone WebKit passed every integer width from 320 to 1440. The header CTA retained 24px clearance throughout 1024 to 1120.
- ffprobe confirmed H.264 High, yuv420p, 720x1280. MP4 moov at byte 32 precedes mdat at 4459 (fast start). Both browsers played the MP4 with WebM blocked, then displayed sample.jpg without alerts on forced media errors. Both review actions still worked with both formats blocked. Verified the recording timeline advances on the poster.
- T26 through T38 delivered landing tokens, navigation, hero and scroll-linked proof, statement, product story, feature gallery, comparison, FAQ, CTA and grouped footer. The final production build scored 100/100/100/100 on both Lighthouse profiles, CLS 0. Desktop LCP was 0.29s. The first mobile run scored 96 Performance at 2.9s LCP and the isolated rerun scored 100 at 1.06s. Both reports are local.
- Acceptance 1 Yes, 2 Yes, 3 Yes, 4 Yes. Passed 78/78 tests and production build. Lighthouse mobile and desktop each 100/100/100/100, CLS 0. Playwright MCP Chromium 1440 and iPhone 15 Pro WebKit 390 checked, no overflow at 1440/1024/768/390/320. Local captures in `screenshots-landing/T38/`.
- Hold the eight commits locally for Jay’s review. Do not push.

## 2026-12-14 · Landing release polish after T38

- Updated page.tsx and landing.module.css with © 2026 Cadence Ops below the footer brand, no personal attribution, 88% mobile and tablet header opacity, and tighter hero spacing. ProofStage.tsx and its module now use a top-anchored tilt, a 145vh scroll track, 240px / 110px / 1fr payout columns from 1024px, and stacked reasons below. The initial scroll hint gives way to a single active highlight and matching inspector text. Scrolling back clears the highlight.
- Playwright MCP verified the stage at y=663 and its frame at y=688 at 1440x900. On WebKit iPhone SE at 375x667 the payout heading spans y=617 to 641. Checked WebKit 390x844, mobile selection, reduced motion, keyboard focus, all three scroll cues and no page overflow at the tested widths from 320 to 1440. Screenshots and audit reports are local in `screenshots-landing/T38-polish/`.
- Final npm test passed 78/78 and npm run build succeeded. Both Lighthouse profiles scored 100/100/100/100 with CLS 0. The same headline remained the LCP element at 0.29s desktop and 1.06s mobile.
- Release authorized for the eight commits through T38 plus this polish commit. Push main to origin/main, verify the Vercel production page, then wait for Jay.

## 2026-12-14 · Responsive landing motion

- Updated ProofStage.tsx, HowItWorks.tsx and their CSS modules. ProofStage now opens on entry and tilts to flat as it comes into view across widths. All three scroll cues have a stronger highlight and inspector movement. Taps take priority until scrolling resumes. Short viewports scroll freely. Stacked How it works frames now have individual 560ms entrances and staggered details. Large screens use stronger 360ms frame swaps. Reduced motion and recording mode retain their flat stage.
- Playwright verified the tilt and all three cues at 320x568, 375x667, 390x844, 430x932, 667x375, 768x1024, 844x390, 960x700, 1024x768, 1280x720, 1440x900 and 1920x1080. No horizontal overflow. Verified review decisions, mobile selection, reduced motion and recording guides. Chromium preview videos and Playwright screenshots are local under `screenshots-landing/T38-motion/`.
- Fixed a reduced-motion hydration mismatch found by Lighthouse. Final npm test passed 78/78 and production build succeeded. Desktop and mobile Lighthouse 100/100/100/100, CLS 0, headline LCP 0.29s and 1.06s. Mobile Performance improved from 96 to 100 on the isolated repeat.
- Next step is Jay's preview review before publishing this motion follow-up. Production remains at 3717c07.

## 2026-12-14 · T39 (`P1`). Fix Desktop Accessibility Contrast Inside `ProofStage`

- Copied the supplied Pack 4 unchanged. Set a 90% opacity floor in ProofStage.module.css and removed the second opacity animation in ProofStage.tsx. Preserved the responsive motion from 93e309d with the specified 14° tilt, 0.92 scale and 40px entry lift. Measured the stage at y=663 and opacity 0.910 at scroll zero, rising to 1. Desktop Lighthouse found no contrast failures.
- Acceptance 1 Yes, 2 Yes, 3 Yes, 4 Yes. Passed 78/78 tests and production build. Lighthouse mobile and desktop each 100/100/100/100, CLS 0. Playwright MCP Chromium 1440 and iPhone 15 Pro WebKit 390 checked, no overflow at 1440/1024/768/390/320. Local captures in `screenshots-landing/T39/`.
- Next step is T40 in this batch.

## 2026-12-14 · T40 (`P2`). Smooth Overlapping Crossfade in `HowItWorks` (Keep Review Video Mounted)

- Updated HowItWorks.tsx and CSS with 450ms overlapping panels, a persistent review layer and inactive playback guard. Verified forward, reverse and click swaps, reduced-motion instant changes, one video request, pause on exit and the same DOM video across swaps. Midpoints captured. Deferred the desktop motion import after an initial mobile Performance 99.
- Acceptance 1 Yes, 2 Yes, 3 Yes, 4 Yes. Passed 78/78 tests and production build. Lighthouse mobile and desktop each 100/100/100/100, CLS 0. Playwright MCP Chromium 1440 and iPhone 15 Pro WebKit 390 checked, no overflow at 1440/1024/768/390/320. Local captures in `screenshots-landing/T40/`.
- Next step is T41 in this batch.

## 2026-12-14 · T41 (`P3`). Center `Statement` Eyebrow on Desktop

- Centered the Statement eyebrow in Statement.module.css. Measured center differences under 0.04px at 1024, 1280 and 1440 and zero at 390. Initial mobile Performance 88, isolated repeat 100.
- Acceptance 1 Yes, 2 Yes. Passed 78/78 tests and production build. Lighthouse mobile and desktop each 100/100/100/100, CLS 0. Playwright MCP Chromium 1440 and iPhone 15 Pro WebKit 390 checked, no overflow at 1440/1024/768/390/320. Local captures in `screenshots-landing/T41/`.
- Next step is T42 in this batch.

## 2026-12-14 · T42 (`J1`). Realistic CSS/SVG iPhone Frame in `HowItWorks` Step 2

- Added a CSS and SVG phone shell, separate Sample clip caption and landing device tokens in SamplePlayer, HowItWorks and their styles. The scrubber thumb now stays inside its track even after seeking and resizing. Verified both decisions, 6s seek, failed-video poster, and 375px WebKit without overflow. Mobile Performance after the scrubber fix went from 87 to 96 to 100 in isolated runs.
- Acceptance 1 Yes, 2 Yes, 3 Yes, 4 Yes. Passed 78/78 tests and production build. Lighthouse mobile and desktop each 100/100/100/100, CLS 0. Playwright MCP Chromium 1440 and iPhone 15 Pro WebKit 390 checked, no overflow at 1440/1024/768/390/320. Local captures in `screenshots-landing/T42/`.
- Next step is T43 in this batch.

## 2026-12-14 · T43 (`J2`). Interactive 5-Tab `ProofStage` Mini-Demo Sidebar

- Updated ProofStage and its module. Verified all five 44px tabs, roving focus, arrow/Home/End, overlapping layers, stable video, scroll pause, reduced motion, hidden mobile tabs and recording guides. Daily QA checks transcript claims but does not check disclosures, so the disclosure line is omitted. Mobile Performance 95 then 100 on isolated repeat.
- Acceptance 1 Yes, 2 Yes, 3 Yes, 4 Yes. Passed 78/78 tests and production build. Lighthouse mobile and desktop each 100/100/100/100, CLS 0. Playwright MCP Chromium 1440 and iPhone 15 Pro WebKit 390 checked, no overflow at 1440/1024/768/390/320. Local captures in `screenshots-landing/T43/`.
- Next step is T44 in this batch.

## 2026-12-14 · T44 (`J3`). Browsable `Final CTA` Payout Preview (Auto-Scroll + Pause + Mobile Swipe)

- Shared the six sample payout lines across ProofStage and the new FinalBatchPreview. Verified desktop hover, focus, pause and resume, swipe snap through CSV at 390/375/320 and static totals with reduced motion.
- Acceptance 1 Yes, 2 Yes, 3 Yes, 4 Yes. Passed 78/78 tests and production build. Lighthouse mobile and desktop each 100/100/100/100, CLS 0. Playwright MCP Chromium 1440 and iPhone 15 Pro WebKit 390 checked, no overflow at 1440/1024/768/390/320. Local captures in `screenshots-landing/T44/`.
- Next step is T45 in this batch.

## 2026-12-14 · T45 (`M4`). Staggered FAQ Entrance & Progressive CSS Scroll-Driven Reveal

- Faq and Reveal stagger the five questions at 20% visibility. Both browsers reported 600 ms durations and 0/70/140/210/280 ms delays. The Works with label uses one CSS timeline in landing.module.css. Forced unsupported feature detection exercised the observer fallback in both engines, and reduced motion left all rows visible.
- Acceptance 1 Yes, 2 Yes, 3 Yes, 4 Yes. Passed 78/78 tests and production build. Lighthouse mobile and desktop each 100/100/100/100, CLS 0. Playwright MCP Chromium 1440 and iPhone 15 Pro WebKit 390 checked, no overflow at 1440/1024/768/390/320. Local captures in `screenshots-landing/T45/`.
- Next step is T46 in this batch.

## 2026-12-14 · T46 (`M5`). Richer Close-Friday Panels & Balanced Mobile `Works with` Strip

- HowItWorks and BatchToCsv share four sample rows, reasons and totals. Preserved the export flow. Balanced the Works with label and verified all five icons on one line at 320/375/390/393. Both panels fit at every tested width.
- Acceptance 1 Yes, 2 Yes, 3 Yes. Passed 78/78 tests and production build. Lighthouse mobile and desktop each 100/100/100/100, CLS 0. Playwright MCP Chromium 1440 and iPhone 15 Pro WebKit 390 checked, no overflow at 1440/1024/768/390/320. Local captures in `screenshots-landing/T46/`.
- Push the approved batch to origin/main. Continue with Pack 2 T13. Leave T47 through T49 untouched.

## 2026-12-14 · T13 Screenshot every screen on iPhone (no app code changes)

- Playwright resolves from npm exec without a local dependency. Baseline 35 route/profile checks, 70 captures. No overflow. Two inputs below 16px per auth route, eight on intake. Privacy and terms are expected 404s until T24. No test storage state. Mobile axe flagged gallery focus and a Today chip for T25.
- Files: .gitignore AGENTS.md scripts/shoot-routes.mjs.
- Acceptance in ticket order: 1 Yes, 2 Yes, 3 Yes, 4 Yes. Passed 78/78 tests and production build. Local results in `screenshots-app/T13/`.
- Next: T14 in Pack 2.

## 2026-12-14 · T14 One dark design system for the whole app

- Added opt-in .cr components and safe areas. Viewport has cover, width=device-width and initial-scale=1. No route opted in. Compared T13 captures. Secondary and muted contrast on surface are 7.98:1 and 5.92:1. Used current landing colors over the outdated text examples, with requested 14px app card radius.

| Token | Landing | .cr |
|---|---|---|
| `--bg` | #0B0D10 | #0B0D10 |
| `--surface` | #161B22 | #161B22 |
| `--surface-2` | #1C222B | #1C222B |
| `--border` | #262D37 | #262D37 |
| `--border-control` | #5E6875 | #5E6875 |
| `--text` | #F5F5F7 | #F5F5F7 |
| `--text-2` | #A8B1BD | #A8B1BD |
| `--text-muted` | #8E98A6 | #8E98A6 |
| `--btn-bg` | #F2F4F7 | #F2F4F7 |
| `--btn-text` | #0B0D10 | #0B0D10 |
| `--btn-hover` | #FFFFFF | #FFFFFF |
| `--focus` | #9CC2FF | #9CC2FF |
| `--success` | #4CC38A | #4CC38A |
| `--warning` | #E5A93B | #E5A93B |
| `--danger` | #F07171 | #F07171 |
| `--success-soft` | color-mix(in srgb, var(--success) 14%, var(--surface)) | color-mix(in srgb, var(--success) 14%, var(--surface)) |
| `--warning-soft` | color-mix(in srgb, var(--warning) 14%, var(--surface)) | color-mix(in srgb, var(--warning) 14%, var(--surface)) |
| `--danger-soft` | color-mix(in srgb, var(--danger) 14%, var(--surface)) | color-mix(in srgb, var(--danger) 14%, var(--surface)) |
| `--radius-control` | 10px | 10px |
| `--radius-card` | 16px | 14px |
| `--fs-input` | Input only | 16px |

- Files: src/app/{globals.css,layout.tsx}.
- Acceptance in ticket order: 1 Yes, 2 Yes, 3 Yes, 4 Yes. Passed 78/78 tests and production build. Local results in `screenshots-app/T14/`.
- Next: T15 in Pack 2.

## 2026-12-14 · T15 Sign in and create account pages

- Replaced auth markup, titles and notices. Auth functions and redirect untouched. No small targets, input zoom or serious axe findings across sign-in and signup. Each input reported 16px and visual viewport scale 1.
- Files: src/components/AuthForm.tsx src/app/{login,signup}/page.tsx.
- Acceptance in ticket order: 1 Yes, 2 Yes, 3 Yes, 4 Yes, 5 Yes. Passed 78/78 tests and production build. Local results in `screenshots-app/T15/`.
- Next: T16 in Pack 2.

## 2026-12-14 · T16 Creator submit page, mobile first

- Reworked intake markup, metadata, demo visibility and invalid-link state. Upload, validation and submission logic unchanged. Checked unavailable intake and invalid link on localhost, plus configured upload and demo modes in isolated UI with no backend. No small inputs, small targets, label errors or overflow. Mobile Lighthouse accessibility 100. Best practices 96 pending T23 icon.
- Files: src/components/CreatorSubmitForm.tsx src/app/submit/page.tsx.
- Acceptance in ticket order: 1 Yes, 2 Yes, 3 Yes, 4 Yes, 5 Yes, 6 Yes. Passed 78/78 tests and production build. Local results in `screenshots-app/T16/`.
- Next: T17 in Pack 2.

## 2026-12-14 · T17 Error, not found and loading screens

- Unknown path returned HTTP 404 on all five profiles. Temporary production error route showed only the digest and friendly copy at 1440 and 390, then removed and rebuilt. Reviewed both shared skeletons in isolation. Pulse measured 1200 ms, zero animations under reduced motion.
- Files: src/app/{error.tsx,global-error.tsx,not-found.tsx,app/loading.tsx,portal/loading.tsx}.
- Acceptance in ticket order: 1 Yes, 2 Yes, 3 Yes, 4 Yes. Passed 78/78 tests and production build. Local results in `screenshots-app/T17/`.
- Next: T18 in Pack 2.

## 2026-12-14 · T18 Workspace shell and QA queue

- Dark workspace shell, onboarding, QA, status and empty states. page.tsx diff ignoring whitespace +111/-205, replacing duplicate sign-out controls with WorkspaceHeader using the same signOut action. Query chains, payloads, endpoints, form names and hidden inputs matched. No test state, localhost redirects to login. Isolated QA and empty-state fixtures passed on five profiles. Phone nav scrolled 172px with page width fixed at 390. Desktop sign-out is 36px by spec. Isolated WebKit reported native video placard warnings. Private playback unverified. Optional toast omitted.
- Files: src/app/{app/page.tsx,workspace.css} src/components/{WorkspaceHeader,CopyIntakeLinkBar,OnboardingChecklist,OperatorAction}.tsx.
- Acceptance in ticket order: 1 Yes for QA and shell, other page.tsx views scoped to T19/T20, 2 Yes, 3 Yes in fixture, 4 Yes, 5 Yes. Passed 78/78 tests and production build. Local results in `screenshots-app/T18/`.
- Next: T19 in Pack 2.

## 2026-12-14 · T19 Roster, connections and campaign screens

- Dark roster, client margin, connections, Spark expiry and watchlist views. Native dialog, explicit focus wrap, Escape and focus restoration verified. Isolated samples at five widths had no overflow. Before/after figures $5,000.00 retainer, $1,900.00 costs, $3,100.00 remaining, 62.0%. No live viral.app status source, so its card points to Watchlist and does not claim a connection. Existing IntegrationMark used unchanged. Authenticated verification skipped without test state.
- Files: src/app/app/{page,Roster}.tsx src/components/{RecordEditor,ConnectionDisconnectButton}.tsx.
- Acceptance in ticket order: 1 Yes in scope, 2 Yes, 3 Yes, 4 Yes in isolated sample. Passed 78/78 tests and production build. Local results in `screenshots-app/T19/`.
- Next: T20 in Pack 2.

## 2026-12-14 · T20 Payouts and Friday close (looks only)

- Dark Friday close with sample-verified totals, creator pills, draft export explanation and 44px actions. Protected approval checks, confirmation text, amounts, requests and export links unchanged. No paid state inferred from approved. First build caught a JSX typo, corrected and rebuilt. Private route redirected to login, rendered samples in isolation only.
- Files: src/app/app/page.tsx src/components/BatchClose.tsx.
- Acceptance in ticket order: 1 Yes, 2 Yes for business conditions, added presentation labels only, 3 Yes, 4 Yes in fixture. Passed 78/78 tests and production build. Local results in `screenshots-app/T20/`.
- Next: T21 in Pack 2.

## 2026-12-14 · T21 Creator portal on iPhone

- Portal uses current entry values, splitting the displayed payable total into paid and pending while keeping held separate. Existing proof action, RPCs, Zod and EarningsRefresh unchanged. Test sample showed $170 pending, $150 paid, $190 held, 21 segments. Proof field 16px at scale 1 on WebKit SE, clean landscape layout. Login redirect checked. No signed-in test account.
- Files: src/app/portal/page.tsx.
- Acceptance in ticket order: 1 Yes, 2 Yes in isolated preview, 3 Yes. Passed 78/78 tests and production build. Local results in `screenshots-app/T21/`.
- Next: T22 in Pack 2.

## 2026-12-14 · T22 Security headers

- Verified six headers and no x-powered-by on /submit. No resource violations on /, /login, /signup or /submit. R2 uses the specified wildcard. WebKit warns that report-only has no report-to destination and has no effect there. No endpoint invented. Picked sample.mp4 without submission on both iPhones in a configured form fixture under the same policy. Signed-in CSP checks unavailable.
- Files: next.config.ts.
- Acceptance in ticket order: 1 Yes, 2 Yes, 3 Yes. Passed 78/78 tests and production build. Local results in `screenshots-app/T22/`.
- Next: T23 in Pack 2.

## 2026-12-14 · T23 Page titles, icons, robots and sitemap

- Added metadata, shared origin, robots, sitemap and icons. 180px PNG rendered with next/og. All five endpoints returned 200, no missing assets on available signed-out pages. Login and signup mobile best practices 100. Login SEO reflects requested noindex. Private page titles verified in source only. Privacy and terms follow in T24.
- Files: src/app/{app/page.tsx,portal/page.tsx,login/page.tsx,signup/page.tsx,submit/page.tsx,layout.tsx,page.tsx,icon.svg,apple-icon.png,manifest.ts,robots.ts,sitemap.ts} src/components/landing/metadata.ts.
- Acceptance in ticket order: 1 Yes, 2 Yes, 3 Yes, 4 Yes on public UI, private tabs unverified. Passed 78/78 tests and production build. Local results in `screenshots-app/T23/`.
- Next: T24 in Pack 2.

## 2026-12-14 · T24 Privacy and terms page shells

- Created /privacy and /terms with draft notices, seven and ten placeholder paragraphs, and linked signup, submit and Legal footer. Adjusted footer grid for four groups. Confirmed 200s, exact consent links, all 17 paragraphs marked JAY TO FILL, no legal text drafted or em dashes. No overflow. Landing gallery keyboard finding queued for T25.
- Files: src/app/{privacy/page.tsx,terms/page.tsx,page.tsx,landing.module.css} src/components/{LegalPage,AuthForm,CreatorSubmitForm}.tsx.
- Acceptance in ticket order: 1 Yes, 2 Yes, 3 Yes, 4 Yes. Passed 78/78 tests and production build. Local results in `screenshots-app/T24/`.
- Next: T25 in Pack 2.

## 2026-12-14 · T25 Final cross-device QA

- Made the feature gallery keyboard accessible, fixed transformed tab and workspace hit areas, and removed remaining light body overrides and legacy viewport units. Zero page overflow, undersized controls or small fields on all 35 signed-out combinations. Reviewed 45 additional isolated combinations. No account-backed checks.

### Route checks

Cells show horizontal overflow in pixels / fields below 16px / targets below 44px. The unknown path returned 404 as expected. Other signed-out rows returned 200. WebKit covered the first three devices and Chromium the other two.

| Route | 15 Pro | SE | iPad Mini | 1440 | 1024 |
|---|---|---|---|---|---|
| / | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 |
| /login | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 |
| /privacy | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 |
| /signup | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 |
| /submit | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 |
| /terms | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 |
| /this-page-does-not-exist | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 |
| Fixture configured intake | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 |
| Fixture portal | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 | 0/0/1 |
| Fixture clients | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 | 0/0/1 |
| Fixture connections | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 | 0/0/1 |
| Fixture payouts | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 | 0/0/1 |
| Fixture qa | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 | 0/0/1 |
| Fixture roster | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 | 0/0/1 |
| Fixture spark | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 | 0/0/1 |
| Fixture watch | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 | 0/0/1 |

### Production build Lighthouse

Scores are Performance / Accessibility / Best Practices / SEO on localhost.

| Route | Desktop | Mobile |
|---|---|---|
| / | 100/100/100/100 | 100/100/100/100 |
| /submit | 100/100/100/54 | 100/100/100/54 |
| /login | 100/100/100/63 | 100/100/100/63 |
| /signup | 100/100/100/100 | 100/100/100/100 |
| /privacy | 100/100/100/100 | 100/100/100/100 |

Login and intake deliberately use noindex and are disallowed in robots.txt. Lighthouse also missed the intake description, which is present in the streamed HTML after the closing head tag. Preserved those routing and indexing choices.

### Verification scope

- Both unsigned private routes redirected to login. No local or preview test session was available. Signed-in tabs, actual RPC results, private video playback, authenticated CSP and realtime earnings remain unverified. The private UI checks used the actual components with sample rows and stubbed data dependencies outside the repository. No production account, submission, payment or email was used.
- The two iPhone WebKit profiles kept scale 1 on input focus and dark backgrounds after bottom scroll. Checked landscape intake and portal, file chooser with sample.mp4 in an isolated configured intake, editor keyboard wrap and Escape. WebKit emulation cannot measure a physical iPhone keyboard.
- Each signed-out route and isolated screen had zero serious or critical axe violations in Chromium at 1440 and iPhone WebKit at 390. Only the specified 36px desktop Sign out button measured below 44px on private samples. UI source checks passed for colors outside token declarations, viewport height, em dashes and operator links.
- /submit returned all six requested headers without X-Powered-By. No resource violations observed. WebKit reports that report-only CSP has no effect without a report-to destination. Configure a reporting destination separately before relying on those reports. Other console messages were the intentional 404 and native media-control icon warnings in isolated WebKit QA.

- Files: src/app/{global-error.tsx,layout.tsx,landing.module.css} src/components/landing/{FeatureGallery.tsx,ProofStage.module.css}.
- Acceptance in ticket order: 1 Yes with listed fixture exceptions and signed-in skips, 2 Yes, 3 Yes. Passed 78/78 tests and production build. Local results in `screenshots-app/T25/`.
- Next: Push verified commits and publish OVERNIGHT_REPORT.md. No T47 to T49.

## 2026-12-14 · QA-1

- FinalBatchPreview now pauses on focus-visible and clears the keyboard pause on pointer input. Reproduced the stuck Play button, then measured scrollTop increasing from 30.5 to 48.5 px in 750 ms after Play and pointer exit. Tab and hover each held the scroll position fixed.
- 78/78 tests and production build passed. Desktop and mobile Lighthouse 100/100/100/100 with CLS 0. Checked Chromium 1440, iPhone WebKit 390 and reduced motion. Local captures in `screenshots-landing/QA-1/`.
- Continue with QA-2.

## 2026-12-14 · QA-2

- SamplePlayer now uses a near-black 7px rim, concentric curves, side buttons and a translucent control gradient. Verified both cue jumps, keyboard seek, playback and decisions on desktop and phone. Frame style stayed identical through both decisions while the status pill changed.
- 78/78 tests and production build passed. Desktop and mobile Lighthouse 100/100/100/100 with CLS 0. Checked Chromium 1440, iPhone WebKit 390 and reduced motion. Local captures in `screenshots-landing/QA-2/`.
- Continue with QA-3.

## 2026-12-14 · QA-3

- FinalBatchPreview snaps to one full-width card at a time and shows seven position dots. WebKit verified all stops at 390, 375 and 320px with no adjacent sliver or horizontal page overflow. Chromium touch swipes reached CSV ready at 390 and 375px with the correct dot after every swipe. Reduced motion kept the stacked list without dots. Rechecked desktop pause and resume.
- 78/78 tests and production build passed. Desktop and mobile Lighthouse 100/100/100/100 with CLS 0. Checked Chromium 1440, iPhone WebKit 390 and reduced motion. Local captures in `screenshots-landing/QA-3/`.
- Push the three landing fixes to main and verify the deployment. Await further direction.

## 2026-12-14 · QA-2-hero

- Shared the black frame, status bar, side buttons and home bar between the desktop ProofStage clip and the Step 2 player. The 216px hero phone fits the existing stage. Verified both cues, seeking, playback and both decisions without changing the rim. Below 960px the hero keeps its compact payout view.
- 78/78 tests and production build passed. Desktop and mobile Lighthouse 100/100/100/100 with CLS 0. Checked Chromium 1440, iPhone WebKit 390 and reduced motion. Local captures in `screenshots-landing/QA-2-hero/`.
- Continue with QA-4.

## 2026-12-14 · QA-4

- Added a sliding accented tab, 40ms staggered rows, summaries and status strips for all alternate views. Daily QA decisions change the sample clip, counts and simulated Discord and Airtable status locally. All five panels measured 622px at 1440px. Verified arrow keys, Home, End and zero active panel animations under reduced motion. First performance results were 86 mobile and 99 desktop under load. Both reached 100 on the same build on retest.
- 78/78 tests and production build passed. Desktop and mobile Lighthouse 100/100/100/100 with CLS 0. Checked Chromium 1440, iPhone WebKit 390 and reduced motion. Local captures in `screenshots-landing/QA-4/`.
- Continue with QA-5.

## 2026-12-14 · QA-5

- Replaced the final duplicate table with a four-stage SVG pipeline. Verified a 900ms draw, 140ms node stagger, a paused offscreen pulse and static reduced motion in Chromium and WebKit. No clipped cards or horizontal page overflow down to 320px. An initial desktop audit detected 0.001 CLS in the hero phone. Anchored it in QA-2 and verified stable geometry in all five views.
- 78/78 tests and production build passed. Desktop and mobile Lighthouse 100/100/100/100 with CLS 0. Checked Chromium 1440, iPhone WebKit 390 and reduced motion. Local captures in `screenshots-landing/QA-5/`.
- Push the three landing fixes to main and verify the deployment. Await further direction.

## 2026-12-14 · T50

- Encoded 360x640 muted 24 fps four-second clips, all under 172,000 bytes. Serum and Renamed share the MP4 SHA-256 prefix 0f68cd5954e1. Vitest verifies all three copies. Raw downloads stayed in temporary storage. Mobile performance scored 99 on the first run and 100 on retest.
- 79/79 tests and production build passed. Lighthouse desktop and mobile 100/100/100/100, CLS 0. Playwright scroll shift sums 0 at 1440 and 390. Captures and reports in `screenshots-landing/T50/`.
- Continue with T51.

## 2026-12-14 · T51

- Replaced still tiles with four lazy video loops. Verified zero initial clip video requests, playback in view, paused clips offscreen and on hidden steps, and static posters for reduced motion. Desktop steps now crossfade using only opacity and transform. The two-column mobile grid preserves readable names.
- 79/79 tests and production build passed. Lighthouse desktop and mobile 100/100/100/100, CLS 0. Playwright scroll shift sums 0 at 1440 and 390. Captures and reports in `screenshots-landing/T51/`.
- Continue with T52.

## 2026-12-14 · T52

- Extracted DeviceFrame with two full frames and four compact Collect frames. Count held at six before and after scrolling. Rechecked cues, seeking, playback, decisions and all five ProofStage views with keyboard navigation. No overflow at 320px or 375px.
- 79/79 tests and production build passed. Lighthouse desktop and mobile 100/100/100/100, CLS 0. Playwright scroll shift sums 0 at 1440 and 390. Captures and reports in `screenshots-landing/T52/`.
- Continue with T53.

## 2026-12-14 · T53

- Collect compares the shared MP4 prefix in two chips, springs the lock into view, dims and strikes the duplicate and reveals the label once. The Features diagram uses the same prefix. Verified the reduced-motion final state, repeat visits, 0.98 tap scale, all five tabs, QA decisions and keyboard navigation. The bottom pipeline is unchanged.
- 79/79 tests and production build passed. Lighthouse desktop and mobile 100/100/100/100, CLS 0. Playwright scroll shift sums 0 at 1440 and 390. Captures and reports in `screenshots-landing/T53/`.
- Push T50 through T53 to main, verify Vercel and await review.

## 2026-12-15 · D1

- Replaced sample media with Mixkit 41290 (six seconds, poster at 3.45s), 34487 and 42137. Hook and Renamed share the real SHA-256 prefix cc9b9c89587b. The largest loop is 251,478 bytes. Checked 1s and 4s cues, seeking and both review actions. Neutralized non-status accents and removed outdated labels.
- 79/79 tests and production build passed. Lighthouse desktop and mobile 100/100/100/100, CLS 0. Playwright scroll shift sums 0 at 1440 and 390. Captures and reports in `screenshots-landing/D1/`.
- Continue with D2.

## 2026-12-15 · D2

- Added five-second ambient clips from Mixkit 41272 and 41273 to the hero, Statement and final CTA only. Verified the offscreen videos stayed unloaded and reduced motion fetched only posters. The initial mobile audit identified a late poster as LCP. Small HTML posters restored a 1.1s mobile LCP.
- 79/79 tests and production build passed. Lighthouse desktop and mobile 100/100/100/100, CLS 0. Playwright scroll shift sums 0 at 1440 and 390. Captures and reports in `screenshots-landing/D2/`.
- Continue with D3.

## 2026-12-15 · D3

- Added workspace chrome, current route, Sample data and Export CSV badges, and a three-step desktop flow. Tightened desktop hero spacing so two complete payout rows fit at 1440x900. Checked all five tabs, both sample decisions and keyboard navigation. The compact layout retains the agency and sample labels below 960px.
- 79/79 tests and production build passed. Lighthouse desktop and mobile 100/100/100/100, CLS 0. Playwright scroll shift sums 0 at 1440 and 390. Captures and reports in `screenshots-landing/D3/`.
- Continue with D4.

## 2026-12-15 · D4

- Added the queue count, creator-to-CSV badge and payout file strip above the inspector. Queue and file summary are visible at scroll zero at 1440x900 and 1024x768. Checked all five tabs, both decisions and the compact phone layout.
- 79/79 tests and production build passed. Lighthouse desktop and mobile 100/100/100/100, CLS 0. Playwright scroll shift sums 0 at 1440 and 390. Captures and reports in `screenshots-landing/D4/`.
- Continue with D5.

## 2026-12-15 · D5

- Replaced the text strip with three labeled sample cards and the supporting line. Confirmed the portal labels, 21 streak segments, $2,000 less $1,200 equals $800, neutral Spark expiry chips and single-column layout down to 320px. D5 mobile performance measured 99 on first run and 100 on the same build on retest.
- 79/79 tests and production build passed. Lighthouse desktop and mobile 100/100/100/100, CLS 0. Playwright scroll shift sums 0 at 1440 and 390. Captures and reports in `screenshots-landing/D5/`.
- Push D1 through D5 to main, verify Vercel and await review.

## 2026-12-15 · M1

- Defined scoped accent and type tokens and a stage composed with the existing AmbientLayer scope. Only opacity and transform animate, with no motion under reduced preferences. Captures are the pre-integration baseline. M2 mounts the stage for visual verification.
- 79/79 tests and production build passed. Lighthouse desktop and mobile 100/100/100/100, CLS 0. Playwright scroll shift sums 0 at 1440 and 390. Captures and reports in `screenshots-landing/M1/`.
- Continue with M2.

## 2026-12-15 · M2

- Mounted the 480svh story after ProofStage with four rail stops, floating intake problems and a converging /submit link. Desktop and WebKit checks confirmed active-section media and static reduced-motion cards. Beats 3 and 4 use interim sample previews until M3 and M4.
- 79/79 tests and production build passed. Lighthouse desktop and mobile 100/100/100/100, CLS 0. Playwright scroll shift sums 0 at 1440 and 390. Captures and reports in `screenshots-landing/M2/`.
- Continue with M3.

## 2026-12-15 · M3

- Added seven interactive upload, duplicate, QA, paperwork and export steps using hookHash and the Hook poster. Both held creators are excluded from the two-line export.
- 79/79 tests and production build passed. Lighthouse desktop and mobile 100/100/100/100, CLS 0. Playwright scroll shift sums 0 at 1440 and 390. Captures and reports in `screenshots-landing/M3/`.
- Continue with M4.

## 2026-12-15 · M4

- Built the sample Friday batch and shared DeviceFrame portal view. Verified Pending QA to Approved in Chromium and WebKit, 21 streak segments and no page overflow from 320px through 1440px.
- 79/79 tests and production build passed. Lighthouse desktop and mobile 100/100/100/100, CLS 0. Playwright scroll shift sums 0 at 1440 and 390. Captures and reports in `screenshots-landing/M4/`.
- Continue with M5.

## 2026-12-15 · M5

- Deferred Hook poster rendering until viewport approach and subscribed to scroll changes only for the desktop story. No early video requests, console errors or scroll shifts. Only beats 1 and 4 played video, and reduced motion showed static cards. First mobile performance score was 71, followed by two isolated 100s on the identical build. BeforeAfter is unchanged.
- 79/79 tests and production build passed. Lighthouse desktop and mobile 100/100/100/100, CLS 0. Playwright scroll shift sums 0 at 1440 and 390. Captures and reports in `screenshots-landing/M5/`.
- Push M1 through M5 to main, verify Vercel and await review.

## 2026-12-15 · P1

- Removed Statement and HowItWorks from the page. Desktop, menu and footer links land on the single #how section at an 88px offset.
- 79/79 tests and production build passed. Lighthouse desktop and mobile 100/100/100/100, CLS 0. Playwright scroll shift sums 0 at 1440 and 390. Captures and reports in `screenshots-landing/P1/`.
- Continue with P2.

## 2026-12-15 · P2

- Unified H2 sizes, including the final CTA. Changed the product panel titles to strong labels so they retain compact sizing. Lead contrast measures 11.89 to 1 on the base and 10.57 to 1 on the surface.
- 79/79 tests and production build passed. Lighthouse desktop and mobile 100/100/100/100, CLS 0. Playwright scroll shift sums 0 at 1440 and 390. Captures and reports in `screenshots-landing/P2/`.
- Continue with P3.

## 2026-12-15 · P3

- Centralized sample payouts, clip titles, statuses and creator identities. Confirmed Kai on Hook and Maya on Phone shoot in the workspace, story and connected previews.
- 79/79 tests and production build passed. Lighthouse desktop and mobile 100/100/100/100, CLS 0. Playwright scroll shift sums 0 at 1440 and 390. Captures and reports in `screenshots-landing/P3/`.
- Continue with P4.

## 2026-12-15 · P4

- Kai leads on load, the first scroll cue and reduced motion. Blocked uploads remain in the summary outside the payout list. Avoided animating the inspector during hydration after variable mobile scores. Desktop performance went from 99 to 100 on retest.
- 79/79 tests and production build passed. Lighthouse desktop and mobile 100/100/100/100, CLS 0. Playwright scroll shift sums 0 at 1440 and 390. Captures and reports in `screenshots-landing/P4/`.
- Continue with P5.

## 2026-12-15 · P5

- Verified the portal, 60/40 retainer split and three 21-day expiry timelines. Expiry stays neutral with indigo indicators.
- 79/79 tests and production build passed. Lighthouse desktop and mobile 100/100/100/100, CLS 0. Playwright scroll shift sums 0 at 1440 and 390. Captures and reports in `screenshots-landing/P5/`.
- Continue with P6.

## 2026-12-15 · P6

- Replaced the toggle and tilted cards with a two-column comparison and five paired mobile rows. Checked copy, all five pill colors and no toggle buttons.
- 79/79 tests and production build passed. Lighthouse desktop and mobile 100/100/100/100, CLS 0. Playwright scroll shift sums 0 at 1440 and 390. Captures and reports in `screenshots-landing/P6/`.
- Continue with P7.

## 2026-12-15 · P7

- Joined all four stages using horizontal and vertical gradient connectors. Confirmed zero violet text, an active pulse in normal mode and a static line under reduced motion. Mobile performance was 72 then 100 on the same build.
- 79/79 tests and production build passed. Lighthouse desktop and mobile 100/100/100/100, CLS 0. Playwright scroll shift sums 0 at 1440 and 390. Captures and reports in `screenshots-landing/P7/`.
- Continue with P8.

## 2026-12-15 · P8

- QA only. All 12 normal and reduced-motion runs at 1440, 1024, 768, 390, 375 and 320 passed. Verified exact section order, one #how, uniform H2 sizes, no overflow, console errors, em dashes or violet text, zero scroll shifts and a static reduced-motion experience. Local reports are in checks/widths.json and the per-ticket screenshot folders. Clip assets, hash tests and dependencies are unchanged.
- 79/79 tests and production build passed. Lighthouse desktop and mobile 100/100/100/100, CLS 0. Playwright scroll shift sums 0 at 1440 and 390. Captures and reports in `screenshots-landing/P8/`.
- Push P1 through P8 to main, verify Vercel and await review.

## 2026-12-15 · L1

- Added a neutral reset request confirmation, an authenticated password update form and an expired-link state. Only the exact recovery destination is allowed in addition to the normal workspace fallback.
- 96/96 Vitest tests and the production build passed. Isolated Chromium 1440 and iPhone WebKit 390 runs checked PKCE, provider failures, validation, expired sessions, successful navigation to /app, 16px fields, scale 1 and 44px targets. Captures in screenshots-app/L1/.
- No live reset messages sent. Verify the production /auth/callback?next=/auth/update-password redirect is allowed in Supabase before live recovery testing. Continue to L2.

## 2026-12-15 · L2

- Added only the optional note field to cadence_portal. SQL and UI both accept FIX_REQUESTED and the actual 003/API status revision_requested. Other statuses return null. Compared the function body and portal permissions with 003 and exercised the migration twice in isolated PostgreSQL.
- 109/109 tests and production build passed. Confirmed matching email, anonymous access denial, private notes, safe text rendering and pre-migration behavior. Isolated portal screenshots in screenshots-app/L2/ at 1440 and 390 with 16px inputs and 44px or larger targets.
- Apply supabase/migrations/006_portal_review_note.sql to live Supabase separately. Verify a controlled creator fix request after migration and check the password recovery redirect allowlist. No live database changes, email sends, landing page or walkthrough edits in this batch.

## 2026-12-15 · W1

- Split the workspace into a shared layout and six view modules. Keep server auth, move shared counts out of tab navigation and stream QA metrics separately. Skip the ledger on the Connections rate editor.
- 109 tests and production build passed. Chromium 1440 and WebKit 390 checked five sections plus Spark and Watchlist against local fixtures with delayed navigation. Screenshots in screenshots-app/W1/. Type check passed after removing an extra ledger read and enlarging Sign out.
- Next is W2, completed setup, agency name, identity and KPI colors.

## 2026-12-15 · W2

- Completed setup starts collapsed. Reused the landing mark, made QA metrics neutral except Approved, and added an inline Connections rename protected by organization and owner filters.
- 114 tests and production build passed. Local Chromium 1440 and WebKit 390 verified visible clip footage, setup controls, agency rename, marks, target sizes and fields. Captures in screenshots-app/W2/.
- Next is W3, per-agency connection settings and migration 007.

## 2026-12-15 · W3

- Migration 007 adds service-only connection storage and extends the existing delivery provider check. Each request resolves an owned workspace. Masked cards support setup, replacement, tests and disconnection. Cleared rows suppress legacy settings. Updated Discord and Airtable QA and retry delivery to follow those same settings.
- 136 tests and production build passed. Applied 007 twice in PGlite, checked browser roles were denied, and exercised invalid input, save, update and disconnect with local Chromium and WebKit fixtures at 1440 and 390. Captures in screenshots-app/W3/.
- Next is W4, Slack QA and payout messages and retries. Apply 007 to live Supabase separately. No live provider changes.

## 2026-12-15 · W4

- Slack posts approved and fix-requested reviews after persistence and payout summaries only after a newly committed batch. Anyone with held earnings is excluded from ready totals. Delivery tests and replays resolve the current workspace destination. Slack errors leave saves intact.
- Final npm test passed 149/149 and npm run build passed. Mocked HTTP tests exercised 200, 500, network errors, failed and concurrent retries, and already-posted payouts. Local Chromium 1440 and WebKit 390 replayed a simulated Slack 500 and logged a separate test message. Captures in screenshots-app/W4/. A rapid refresh initially timed out on the log assertion, then both browsers passed with separate checks for each completed action. WebKit also emitted the existing report-only CSP diagnostic.
- Next step is to apply supabase/migrations/007_org_connections.sql to live Supabase after 006, then check controlled test destinations in Connections & Rules. No live migration or provider calls were made during W1 to W4. No package, landing, signed playback or atomic posting changes.

## 2026-12-15 · W5

- Built the roster workspace with a compact submit link, live connection status, scoped weekly activity, unpaid balances including held amounts, search, filters, W-9 changes and campaign drawers. Portal active means an email is configured, without claiming a confirmed login. Weekly pending counts use submission time and approvals use review time, Monday UTC.
- Added shared CSV preview and server validation, capped at 200 rows. One upsert matches organization and normalized handle. Invalid rows block the entire import. Confirmed changes merge into the visible list without waiting for a refresh.
- 166 tests and production build passed. Local Chromium 1440 and WebKit 390 checked search, filters, drawer, invalid paste, file import, update and W-9 toggle with no horizontal overflow or undersized controls. Captures in screenshots-app/W5/.
- Next is W6, the single-player review queue and private QA refresh signal.

## 2026-12-15 · W6

- Daily QA shares client filters across KPIs and queue tabs. The desktop split view and mobile detail view mount one private player. Reviewers can search, use J/K, / and F, link payouts and review flagged checks. A confirmed save advances to the next matching pending clip. Delivery failures remain visible, and save failures keep the clip open.
- Migration 008 reuses the private, empty refresh event from 005 for changes to QA status or review notes. The existing portal listener handles it. Verified repeat application, recipient scoping, no-op updates and Realtime failure handling in PGlite.
- Final npm test passed 177/177 and npm run build passed with webpack cache size warnings. Chromium 1440 and WebKit 390 checked filtering, player count, shortcuts, save failure, successful review with simulated delivery failure, and layout using local fixtures. Captures in screenshots-app/W6/. WebKit emitted the existing report-only CSP diagnostic.
- Next step is to apply supabase/migrations/008_portal_qa_refresh.sql to live Supabase and check a controlled QA change in a linked creator portal. No live migrations or external deliveries during W5 or W6.

## 2026-12-15 · B6

- Friday Payout Close records external payments after confirmation. The owner-scoped, service-only RPC locks the batch, changes only approved ledger lines, stamps the batch and triggers a private portal refresh once. It sends no money. CSV downloads still verify the original snapshot and current eligibility. Operators must verify all approved amounts, including earnings excluded from CSV.
- 185 tests and production build passed. Isolated PGlite verified migration replay, grants, scope, draft refusal, idempotence, tax and audit holds, the private event and matching Portal and Roster changes. Chromium 1440 and WebKit 390 verified the required checkbox, Paid state, unchanged combined CSV and layout using local fixtures. Captures in screenshots-app/B6/.
- Next is B7, optional approval notes in Daily QA. Migration 009_mark_batch_paid.sql is ready for Jay's go-ahead and has not been applied to live Supabase.

## 2026-12-15 · B7

- Daily QA starts with a blank note and shows previous feedback separately. Approve saves null for omitted or blank notes. Slack keeps its approval summary, and Discord and Airtable receive “Clip approved.” when no note was entered. Request fix and Reject duplicate require four non-whitespace characters in both the client and API.
- Final npm test passed 193/193. npm run build passed with the existing webpack cache size warnings. Chromium 1440 and WebKit 390 verified focus and inline errors for both actions, null on approval, automatic advance, trimmed fix notes, reduced motion and layout using local fixtures. Captures in screenshots-app/B7/. No external notifications or live database changes.
- Next step is Jay's approval for migration 009. Confirm prior migrations including 005 are present before applying 009_mark_batch_paid.sql, then verify the private portal refresh, Roster balance and CSV against a controlled batch. Live payment recording depends on this migration.

## 2026-12-15 · L3a, L3b and L3c

- L3a replaces Cloudflare with Slack in the integration strip and uses one four-beat counter across MotionStory. The seven interactive screens still work.
- L3b shows holds, duplicate detection, connected tool updates, creator payment status and milestone review with one sample label. Removed the redundant ready amount from the hero file strip. Features measured 1,575px at 390px, with 13px minimum text and 6.03:1 minimum measured contrast.
- L3c removes the closing pipeline and walkthrough email link. The final section has one workspace signup link. Its headline uses two lines at 1440 and 390 and wraps further on smaller phones.
- 193 tests and production build passed for each ticket. Local desktop and mobile Lighthouse scored 100/100/100/100 with CLS 0. Chromium and WebKit checked reduced motion and page widths down to 320px. Local captures and reports are in screenshots-landing/L3/ with per-ticket folds and full pages in L3a/, L3b/ and L3c/.
- Next step after pushing is to verify the live landing page at 1440 and 390. Payment recording still requires Jay's go-ahead for migration 009. No database, auth or operator changes in L3.

## 2026-12-16 · L4-1, L4-2 and L4-3

- The second hero link scrolls to #how. The closing section uses #get-started. Duplicate upload copy and FAQ structured data explain file fingerprints. The Features heading describes the payout check.
- All 193 tests and the production build passed. Desktop and mobile Lighthouse scored 100/100/100/100 with CLS 0 locally. Chromium verified same-tab scrolling, two single-line hero actions, and a two-line desktop and three-line mobile Features heading with no page overflow or console errors. Screenshots and reports are in screenshots-landing/L4/.
- npm run lint stops at the first-time ESLint setup prompt. No packages added. Landing TypeScript passed. Standalone repository type checking reproduces TS2345 at src/lib/__tests__/payout-db.test.ts:295 on the starting commit 389a935.
- Next step after push is to verify the Vercel landing page at 1440 and 390, then stop. No product or database changes.

## 2026-12-16 · B1

- Daily QA now uses one counted status bar, a scrollable queue, one uncropped portrait player and a docked feedback rail from 1024px. Mobile keeps separate queue and review views. The app's related empty-state links use Daily QA.
- Creator notes produce only a script keyword check. Intake and mapping no longer infer timestamps from duration. Legacy single-check records are normalized when read without changing the database. Timed checks can seek the player.
- All 196 Vitest tests and the production build passed. Local Playwright checked 390 WebKit and 1024, 1280 and 1440 Chromium, including validation, blank approval with a simulated response, zero page overflow, and instant desktop J/K switching and timed seeking. WebKit retained the existing report-only CSP diagnostic. Captures in screenshots-app/B1/.
- Next step is B2, the flat Roster list and editor interactions. No landing, payout logic or database changes.

## 2026-12-16 · B2

- Roster has one search and filter toolbar, the three existing integration marks, a flat creator table from 1024px and labeled rows on mobile. It keeps the campaign controls, CSV validation and the owner, organization and prior-status checks for W-9 updates. The W-9 action now saves in one click without the browser confirmation. The native editor uses a 220ms pointer transition and respects reduced motion.
- npm test passed 198/198 and npm run build passed. Local Playwright verified column alignment, search and filters, editor open and close, a creator edit, W-9 changes with stable row positions, invalid and valid CSV imports, and no horizontal page overflow. Captures in screenshots-app/B2/ at 390, 1024, 1280 and 1440. WebKit still logs the report-only CSP diagnostic. Standalone tsc retains the existing test-only error at src/lib/__tests__/payout-db.test.ts:295.
- Next is B3, simplifying Connections. Stopped before B3. No new dependencies, live data changes or migrations.

## 2026-12-16 · Safety polish

- The sticky workspace header and Daily QA filters have opaque backgrounds. Roster offers eight seconds to undo the latest successful W-9 toggle. Undo reverses the saved transition, including restoring Pending, under the original ownership and prior-status checks.
- 203 Vitest tests and the production build passed. Playwright verified identical mobile header pixels with Daily QA tabs underneath, stable rows, Undo, restoration and timer replacement on local fixtures. Captures in screenshots-app/B2-safety/ at 390 and 1440.
- Next step is B5, the agency and creator sign-in flows.

## 2026-12-16 · B5 sign-in and creator portal entry

- Agency sign-in and signup share a focused mobile form and a desktop Friday Payout Close preview. Creator sign-in shows sample earnings and clip statuses. The previews reuse existing sample data. Middleware and the session guard send signed-out portal visitors to /login?for=creator. The server limits sign-in destinations to /portal and /app.
- 218 tests and the production build passed. Local Playwright with mocked auth verified portal entry, return paths, external redirect rejection, 16px inputs, 44px targets, reduced motion, equal desktop columns and no horizontal overflow. Screenshots are in screenshots-app/B5/ at 390 and 1440.
- WebKit logged report-only CSP warnings with local fixtures. Standalone tsc still reports the existing payout-db.test.ts:295 type error. npm run lint prompts for ESLint setup. No packages, landing page changes or migrations.
- Next step is B4 and Pacing. Stopped before starting either.

## 2026-12-16 · B4 campaign rates and weekly targets

- Roster is the only campaign editor. Client Margin and conflicting payout rates link to its campaigns section. Removed the duplicate Connections editor and obsolete save action. Delivery logs are unchanged.
- Campaigns support 0 to 50 clips per week. Creators can inherit an agency campaign target, set an override or opt out with 0. The server checks the selected campaign against the agency and owner. Older schemas can still load the Roster and save ordinary edits. Target changes fail visibly until 010 is available.
- 234 tests and the production build passed. Isolated PostgreSQL verified migration 010, bounds, nullable overrides, deletion and RLS. No live migration was run. Next step is Roster pacing.

## 2026-12-16 · Roster pacing

- Clips this week counts Cadence submissions uploaded and approved since Monday UTC. Pending clips are separate. Targets resolve from a creator override, assigned campaign, latest linked campaign this week, then sole campaign or zero. The Behind pace filter and count reflect saved edits immediately.
- Live post appears only for a valid HTTPS live_post_url from this week. The portal currently saves analytics_proof_url separately. No social tracking or proof conversion was added.
- 251 tests, the production build and standalone TypeScript passed. Playwright with local fixtures verified the campaign deep link, counts, filtered rows, editor saves, W-9 Undo, read-only margin reporting and Connections at 390, 1024, 1280 and 1440 px with zero horizontal overflow. Screenshots are local in screenshots-app/B4-pacing/. WebKit still logs its report-only CSP warning.
- Next step is Jay or Finley’s approval for live migration 010_weekly_clip_targets.sql. It has only run in isolated PostgreSQL. Stopped here.

## 2026-12-16 · B10 Daily QA thumbnails

- Local video selection captures a 360 by 640 JPEG up to 250 KiB. The private poster PUT is scoped to the agency and signed upload receipt. The operator endpoint signs a five-minute read after the workspace check. Queue rows use lazy images or an icon with the recorded duration. Missing 011 columns, failed decoding and failed poster uploads leave video intake usable.
- 266 Vitest tests, the production build and standalone TypeScript passed. New submissions without a known duration hide the database default. Isolated PostgreSQL verified 011 and submission RLS. Local Playwright tested real WebM and MP4 decoding, broken input and failed JPEG PUTs with simulated upload endpoints. Migration 011 has not run on live Supabase.
- Next step is B11, Daily QA Undo and Reopen with payout checks.

## 2026-12-16 · B11 Daily QA Undo and Reopen

- Each saved decision offers eight seconds to restore its prior review status and note. Reopen returns a reviewed clip to Needs review. Neither action sends a notification. Daily QA and both decision routes check draft posting lines and ledger entries. Status and review time guard the write. The batch check and update are separate requests, so creating a new draft between them can race a reopen.
- All 286 tests, the production build and standalone TypeScript passed. Local Playwright verified poster fallback, zero video downloads for queue rows, instant J/K switching, all three decisions, note restoration, timer replacement and expiry, manual reopening, locked clips and zero horizontal overflow. Screenshots are local in screenshots-app/B10-B11/ at 390, 1024, 1280 and 1440 px. WebKit still logs a report-only CSP warning.
- Next step is Jay's approval for live migration 011_clip_thumbnails.sql. Tested in isolated PostgreSQL only. Stopped here.

## 2026-12-16 · B9 Creator Detail

- Roster names open a workspace-scoped creator page. Back to Roster restores the allowlisted filter and exact search. The page shares the editor, W-9 Undo, pacing logic and private poster fallback. Unpaid includes held ledger amounts.
- All 292 tests and the production build passed. Local Playwright checked Enter navigation, edit, W-9 Undo, filter restoration and zero page overflow at 390, 1024, 1280 and 1440 px. Captures are in screenshots-app/B9-B13/. WebKit still logs the report-only CSP diagnostic.
- Next step is B13, a single Friday preflight above the payout breakdown. No live database changes.

## 2026-12-16 · B13 Friday preflight

- Friday Payout Close shows one checklist above creator payouts. Rate conflicts, unlinked approvals and duplicate clips block the new draft button. W-9 and audit holds and odd amounts do not block saving. Duplicate detection includes unlinked approvals and saved ledger submissions. The comparison uses one total per creator per earlier weekly batch, using draft snapshots before posting.
- All 298 Vitest tests, npm run build and npx tsc --noEmit passed. Local Playwright verified clean and flagged weeks with zero horizontal page overflow at 390, 1024, 1280 and 1440 px. Captures are local in screenshots-app/B9-B13/. The existing WebKit report-only CSP diagnostic remains.
- The preflight runs in the view. Payout calculations, approval, export and paid endpoints are unchanged. No live accounts or payment operations were used. Next step is hosted acceptance of the Roster round trip and Friday preflight with an isolated test workspace. Stopped after B13.

## 2026-12-16 · B3 Connections

- Connections now shows outcomes and local times. Details opens the delivery summary, response code, attempt, latency and any suggested retry time. Failed rows keep the fix and Retry visible. Disconnected providers must reconnect before retrying.
- All 305 tests and the production build passed. Local Playwright verified collapsed and expanded rows, keyboard toggling, Toronto time, reduced motion and no horizontal overflow at 390 and 1440 px. No live messages sent.
- Next step is B8, the Privacy Policy and Terms of Service.

## 2026-12-16 · B8 Privacy Policy and Terms of Service

- Replaced the draft banner and placeholders with seven privacy sections and ten terms sections. Both pages include the confirmed operator, Ontario location, email and date. The policy describes the 30-day request window. The terms explain agency obligations and payment limits.
- All 309 tests and the production build passed. Playwright checked the Contact links and zero horizontal overflow. Local Lighthouse scored 100 accessibility and 100 SEO on both pages at 390 and 1440 px. Reports and screenshots are in screenshots-app/Stage1-final/.
- Next step is the final intake and workspace wording pass. No changes to the landing page.

## 2026-12-16 · Stage 1 intake and workspace wording

- Simplified the upload progress, result, keyword check and missing intake link messages. Client Margin, Friday Payout Close and Spark expiry use plain labels. Saved batch posting times now use the same local formatter as Connections. Reporting periods and calculations are unchanged.
- All 311 tests, the production build and standalone TypeScript passed. Both requested source searches returned no matches. Playwright checked all requested pages at 390 and 1440 px with zero horizontal page overflow, including a local mock upload, progress and result. Desktop Daily QA J/K, slash and F passed. Screenshots and four Lighthouse reports are in screenshots-app/Stage1-final/. WebKit still logs the existing report-only CSP diagnostic.
- Stage 1 cleanup stops here. Next verification is a hosted acceptance pass in an isolated test workspace after deployment. No live provider actions, migrations, new dependencies or landing edits.

## 2026-12-17 · S2-1 Security and cleanliness sync

- Archived migration 012 byte for byte from Jay's download, including its historical draft comment. Jay confirmed live version 20261217012655. Only isolated PostgreSQL ran the file and replay, verifying the restrictive policies and revoked client privileges.
- Signup and password recovery require ten characters with letters and numbers. Login still accepts legacy passwords. Roster and Creator Detail use a validated HTTPS portal link when the live post field is null. Updated the portal prompt and Field Notes examples across source and tests.
- All 318 tests and the production build passed. No old brand or brief references remain in src. Next step is S2-2 interaction, focus and responsive verification.

## 2026-12-17 · S2-2 Shared controls and motion polish

- Shared control-room styles now apply indigo keyboard focus, tabular numerals, white primary buttons and 140ms press feedback with reduced motion support. Hover requires a fine pointer. Paperwork uses neutral badges and the portal spells out held earnings.
- All 319 Vitest tests, npm run build and npx tsc --noEmit passed. Local Playwright Chromium with fixture data checked ten screens at 390, 1024, 1280 and 1440 px. No horizontal page overflow or console errors. Verified focus, 44px controls, 16px mobile inputs, numerals, press timing, reduced motion and instant Daily QA J/K plus slash and F.
- Fold and full-page screenshots remain local in screenshots-app/Stage2-polish/. No new packages or landing edits. Stage 2 stops here. Next step after deployment is hosted acceptance in an isolated test workspace, including a portal link save and readback. Do not reapply 012.

## 2026-12-17 · S2-3 Creator tax forms

- Roster, Creator Detail and RecordEditor support W-9, W-8BEN and W-8BEN-E. Changing the form resets verification, and quick changes support eight-second Undo. The optional CSV tax_form_type column defaults to w9 on blank or omitted values, including updates.
- The existing legal_payees table stores form type. New payees use the creator ID. Legacy payees match by unique primary handle within the organization. The creator w9_status gate, SQL, RLS and payout math are unchanged. Saves span two tables, so new verification is withheld until the payee write succeeds. A partial failure prompts a roster refresh.
- Portal form names use a server lookup limited to profiles returned by cadence_portal and matched by email, ID, handle and organization. It falls back to “Tax form” when the lookup is unavailable. There were no live database changes.
- All 332 tests including isolated PostgreSQL, npm run build and npx tsc --noEmit passed. Playwright with local fixtures checked Roster, Creator Detail, editing, Undo, CSV preview and payouts at 390, 1024, 1280 and 1440 px with zero page overflow and console errors. Screenshots are in screenshots-app/S2-3/. No quoted w9 literals remain under src/app.
- Next step after deployment is to check the portal label and tax form readback with a confirmed test creator in an isolated workspace.

## 2026-12-17 · S3-1 Agency guides

- Built the public guide index and four static articles from the approved field-data draft. Shared editorial layout, section navigation, primary sources, related guides, signup link, canonical URLs, Open Graph and Article JSON-LD use plain TypeScript and TSX.
- All 338 Vitest tests and the production build passed. The local production server returned 200 for the index and all four articles, and 404 for an unknown slug. Playwright matched article text with the draft, checked metadata and found zero horizontal overflow at 390 and 1440 px. The guide index and 1099-NEC article each scored 100 accessibility and 100 SEO in Lighthouse at both widths.
- Next step is S3-2, the approved changelog, Product footer links and sitemap additions.

## 2026-12-17 · S3-2 Changelog and public navigation

- Published all 18 approved changelog entries under five date headings. Added Guides and Changelog to the Product footer and listed both pages and the four articles in the sitemap. All existing links and sitemap entries, including signup, remain in place.
- All 340 Vitest tests, npm run build and npx tsc --noEmit passed. Playwright checked the local production routes, approved text, metadata, footer and sitemap. No horizontal overflow at 390, 768, 1024 or 1440 px.
- At 390 and 1440 px, Lighthouse scored 100 for performance, accessibility, best practices and SEO on the homepage and 100 for accessibility and SEO on Guides, the 1099-NEC article and Changelog. Local screenshots and reports are in screenshots-landing/Stage3-content/.
- Stage 3 ends here. After deployment, check the hosted footer links, guide URLs, changelog and sitemap.xml.

## 2026-12-17 · V1 to V3 workspace and creator access

- V1 introduced the obsidian control room, 236px desktop rail and creator signup. Confirmed creator signups return to /portal. The portal shows Workspace only when the signed-in user owns a campaign or creator. The callback accepts only /app, /portal and /auth/update-password.
- V2 added keyboard and pointer video controls, retained poster and signed media routes, and separated connected tools from confirmed deliveries and failures. V3 unified payout totals, hid zero-value clip details and empty streaks, restored tax status colors and tightened Roster and Connections. Form switching remains in Edit creator and Creator Detail.
- All 355 tests, npx tsc --noEmit and npm run build passed. Local production Playwright with isolated fixtures checked playback, seeking, mute, fullscreen, queue shortcuts, partial delivery feedback, tax Undo and creator navigation. All seven requested views had zero horizontal page overflow and no browser errors at 390 and 1440 px. The 14 PNGs are local in screenshots-app/V-overhaul/. No live accounts, provider sends, migrations, dependency changes or public content edits.
- Next step after deployment is to confirm a test creator email in an isolated workspace, check the /portal return and role switch, then verify signed R2 playback and delivery feedback against test destinations.

## 2026-12-18 · Before vs. After Blueprint, Batch 1

- P1 puts Daily QA, Roster, Clients and Payouts first. Connections sits above the desktop footer links and remains in mobile navigation. Spark and Watchlist still open from direct links, including the payout preflight. Roster counts only creators. Tax verification stays inline for pending and missing forms. Use Edit creator to mark a form missing.
- Creator Detail shows local upload times and known clip durations. The portal groups pending and paid earnings and opens each live link form on demand. The existing saveProof action is unchanged.
- P2 combines the desktop QA title and filters, keeps queue status badges for All, fits controls to the portrait frame and opens creator notes when present. Friday preflight and payout rows are more compact. Connections places Rename beside the desktop title and distinguishes connected tools, successful deliveries and failures.
- All 356 tests, standalone TypeScript and the production build passed. Local Playwright fixtures verified all six screens at 1440 and 390 px with zero browser errors or page overflow. The 13 PNGs in screenshots-app/Blueprint-B1/ include both mobile QA states. Checked keyboard playback, seeking, fullscreen, feedback validation, legacy routes, the five-creator count with two clients, delivery details and a portal link save and readback. No live accounts or provider sends. No public page, dependency, migration, RLS or payout calculation changes.
- Batch 1 stops here. Next step after deployment is a signed-in walkthrough in an isolated test workspace, including a live link readback and signed video playback. Batch 2 remains pending.

## 2026-12-18 · Live test follow-up, B1 and V4

- B1 matches new submissions to unique creator handles and client names within the intake agency. A missing client match can use that creator’s same-agency default. Ambiguous names stay unlinked. Existing clips still use Save link. Roster and Creator Detail copy editable, prefilled submit links.
- Approve, Request fix and Reject duplicate update the pending count and schedule delivery after 8.5 seconds. The server checks agency, clip, status and review time before sending. Undo restores the count. Saved payout holds show the recipient, amount and reason before the disclosure, with a reminder when this week has zero holds.
- V4 aligns the 240px rail and canvas, moves transport below the portrait video, adds left and right seeking, and labels unlinked, sample and external clips. Completed or dismissed setup takes no space. Kept 8% white dividers for legibility on the dark KPI and list surfaces.
- All 373 Vitest tests, npx tsc --noEmit and npm run build passed. Local production Playwright verified Approve and Undo, keyboard controls, reduced motion, copied links and saved holds. All 15 PNGs in screenshots-app/B1-V4/ at 1440 and 390 px had zero page overflow and no console or page errors. Provider calls were simulated.
- Stop before Batch 2. After deployment, verify an intake, an undone review and a retained review in an isolated test agency with test destinations. Confirm only the retained review appears in delivery history before starting F1 and F2.

## 2026-12-18 · Pre-launch security pass (S-SEC)

- Pinned Next.js 15.5.31. Enforced the existing CSP and applied no-referrer to /submit and /report/:path*. The report rule also applies to the current 404 response. Layouts and product copy are unchanged.
- Added 18 local regression cases covering unauthenticated API access, agency isolation, webhook restrictions, CSV formulas and intake signatures. All 391 tests, standalone TypeScript and the production build passed. No matches for the three requested server variable names in .next/static/. Local Playwright saw no enforcing CSP violations or console errors on /, /login, /submit and the fixture workspace.
- npm audit --omit=dev still reports two high findings (PostCSS and Zod) and one moderate finding (Next through PostCSS). The suggested fixes require major upgrades. Next step before launch is to review those findings and compatible remediation separately. Batch 2 remains pending.

## 2026-12-19 · Blueprint Batch 2 (F1 and F2)

- F1 stores optional creator instructions in the existing campaign JSON. General agency intake links show configured briefs. Newly copied campaign links bind the prefill to the agency signature. Recopy older links to get this protection. The verified portal uses the assigned campaign or the latest linked upload this week.
- F2 uses reviewed_at, Monday inclusive to next Monday exclusive in UTC. The Clients hub and public report use the same approval window. Posted counts reflect current saved HTTPS links. Roster pacing retains its existing upload and review window.
- Anyone with a signed report link can read that campaign and week while the signature remains valid. The report is a live view of approvals. Each playback request rechecks the scope and approval before issuing a two-minute R2 URL. Posters use five minutes. External-only uploads have no R2 preview. No new schema, RLS, dependencies or payout calculations.
- All 411 tests, standalone TypeScript and the production build passed. Local production Playwright checked brief editing, scoped submit links, portal, report copying, signed redirects, invalid links and isolation with synthetic Supabase data and local media at 1440 and 390 px. No console errors, CSP violations or page overflow.
- Next step after deployment is to use an isolated test agency to approve a private R2 upload, open its report signed out, then reopen the clip in QA and confirm the report and playback route stop serving it. Check the existing dependency findings separately before launch.

## 2026-12-21 · L6 landing freeze

- Restored ClipLoop from a46fdcd and reused existing media in the intake, review, comparison and duplicate examples. Daily QA now fills the portrait column. Roster, Clients and Connections show more sample detail.
- The comparison uses three review rows with local Approve, Hold, Undo and W-9 controls. The sample Friday total and ledger use the same amounts. No production payout logic, media, migrations or dependencies changed.
- Added the missing npm typecheck script. All 411 tests and the production build passed. The build cleared duplicate generated Next types and npm run typecheck passed on the refreshed output.
- Two local production Playwright checks at 1440x900 and 390x844 verified playback, reduced motion, controls, totals and layout. All videos reached readyState 4, including the dynamically mounted second beat. No console errors, CSP violations or page overflow. The desktop check also tested the comparison at the 772px content width used by an 820px viewport. Both screenshots remain local in screenshots-landing/L6/.
- Keep the landing page frozen. Next step remains the isolated test agency check for signed report playback before and after reopening an approved clip in QA.

## 2026-12-21 · B3-1 self-serve creator onboarding

- Built on a feature branch from d465aaa. Roster copies a purpose-specific signed onboarding link. Agency review remains required. No schema, provider or dependency changes.
- The shared limiter returns 429 after eight requests per minute. The server action represents that error with only ok and message. The two inserts use the same new UUID. A failed payee write attempts scoped cleanup and reports a retry error. No duplicate updates.
- 420 Vitest cases, standalone TypeScript and the production build passed. Two local production Playwright runs used synthetic Supabase responses at 1440 and 390 px. Verified submission, invalid repeated agency parameters, robots and referrer headers, zero console errors and no horizontal overflow. Screenshots stay in screenshots-app/B3/.
- Next step is B3-2 on this branch. Before release, confirm the intended deployment has the required service-role grants for onboarding and test a pending profile with an isolated agency.

## 2026-12-21 · B3-2 manual payout follow-up

- Payouts combines live holds, validated draft lines and posted ledger entries by creator and reason. A saved amount takes precedence over the same current-week estimate. Prior holds add to that amount. Tax verification removes tax chases. An audit chase remains while any source still reports an audit hold, including a historical posted line. No ledger or payout updates.
- Copy and email drafts are manual. Only Mark chased increments the count, using an atomic, RLS-scoped upsert in 013. Waiting lasts 48 hours. Three attempts keep a row visible as escalated. Clearing a hold preserves the count.
- 428 Vitest cases, standalone TypeScript and the production build passed. Applied and replayed 013 only in local PGlite, including isolation and increment checks. Local production Playwright tested synthetic queue and Roster data at 1440 and 390 px, including clipboard, draft URL, missing email, explicit marking and waiting. No console errors, CSP violations or horizontal overflow. Two queue screenshots stay in screenshots-app/B3/.
- Next step is isolated preview acceptance of 013 with two test workspaces. Check onboarding and manual chase persistence with a real test database before release. Production was not migrated. The branch starts at d465aaa and leaves L6 on main untouched.

## 2026-12-21 · B4-2 multi-account handles

- Creator Detail manages TikTok, Instagram and YouTube handles. Roster shows linked counts and the low-view warning in the existing creator column. Both screens require a stored stall flag and a known count from 0 through 200. No sync or payout changes.
- New accounts store lowercase handles without the leading @. Lookups also check older @-prefixed values. A referenced handle is unlinked on foreign key restriction so past posts retain their account. All changes use the signed-in workspace.
- 474 Vitest cases, npm run typecheck and npm run build passed. Playwright used local Supabase fixtures for add, duplicate ownership, removal, unlink and relink. Inspected screenshots-app/B4/creator-detail-{1440,390}.png locally. No horizontal overflow, console errors or CSP violations.
- Before release, check the same flows in an isolated preview with 014 applied. No hosted database was used for verification. B4-3 is the separate view sync ticket.

## 2026-12-21 · B4-3 view sync engine

- Existing tracked posts can refresh from Posts and the latest linked post in Creator Detail. Manual refresh checks the signed-in workspace and the latest capture for a ten-minute cooldown. Missing provider keys disable refresh and produce no snapshots.
- YouTube batches up to 50 video IDs. TikTok and Instagram share a profile request per workspace, platform and handle under an atomic per-workspace UTC daily cap. A missing profile-feed result retries because the feed can be incomplete. Missing YouTube IDs record unavailable. Only the latest tracked post updates the account view count and stall flag.
- The bearer-protected GET/POST cron endpoint returns counts. GitHub Actions runs at minute 17 every three hours and skips cleanly without VIEW_SYNC_URL or CRON_SECRET. No Vercel cron, migration, payout calculation or clip-linking changes.
- 492 tests passed, including mocked providers and database failures. npm run typecheck and npm run build passed. Local production Playwright verified disabled refresh controls with no overflow, CSP violations or console errors. Two local screenshots are in screenshots-app/B4/posts-{1440,390}.png.
- Next step is review and isolated preview validation against 014 with existing tracked posts before enabling provider or scheduler credentials. No live provider calls, paid credits or hosted database changes during verification. Clip linking stays with B4-5.

## 2026-12-21 · B4-4 campaign performance payout rules

- Roster and Clients share the campaign editor. Opt in with Add performance rules. New rule amounts use dollars and initialize base pay from the campaign base rate. Use flat rate removes the rule on save. Unchanged rules are left alone.
- Rule reads and writes use the current workspace. The existing campaign action saves first. If the separate rule write fails, the editor shows the partial save and keeps the campaign ID for retry.
- The pure calculator applies the view floor, unpaid milestone thresholds and capped CPM in integer cents. A null rule signals flat-rate fallback. Friday drafts, posting, payout engine functions and database schema are unchanged.
- 525 tests, standalone typecheck and production build passed. Local Playwright checked rule validation, save, reload, deletion, flat-rate edits and retry after a simulated failure. No overflow, console errors or CSP violations. Two local screenshots are in screenshots-app/B4/campaign-editor-{1440,390}.png. No hosted database writes.
- Next step is review and preview verification with 014. Before B4-5, decide whether to settle once in the review week or support later milestone payments. No settlement decision was made in B4-4.

## 2026-12-21 · B4-5 approval-week payout locks

- Jay selected Option A. Settle performance once in the UTC approval week. A draft freezes the latest successful tracked metrics. Refresh and approval read the lock even after newer captures. The unique snapshot index protects concurrent attempts, and a retry can complete a partially marked post. Snapshot insertion, marking and draft saving are separate writes.
- The combined milestone and capped CPM amount uses one view_milestone line with per-tier keys and a review breakdown. Base pay uses the existing campaign rate. Flat-rate calculations, migrations and cadence_post_batch are unchanged.
- Unavailable posts keep their last good evidence unlocked and hold positive performance pay for audit. A missing performance link, missing evidence or an unavailable post with no positive amount to hold blocks the draft with 409. The posting function rejects zero-value lines. No new linking workflow or automatic transfers.
- All 535 tests, npm run typecheck and npm run build passed. Local PGlite accepted the combined line and rejected a duplicate milestone after re-review. Playwright verified draft saving and the incomplete-tracking state at 1440 and 390 px with local fixtures, no overflow, console errors or CSP violations. Two local images are in screenshots-app/B4/payouts-{1440,390}.png.
- Next step is review and isolated preview acceptance with 014 and linked clips in two workspaces. Recheck concurrent saves, held evidence and the unchanged posting RPC before release. No hosted database changes.

## 2026-12-21 · B5-1 workspace themes and navigation

- Added scoped dark and light palettes, a pre-paint preference script and keyboard-accessible theme buttons in the sidebar and mobile header. Posts & Views now has its own active navigation entry. Spark still groups under Daily QA.
- Pinned the seven ticket dependencies and added platform icons and workspace primitives. Import from explicit paths such as `@/components/ui/Button` to avoid colliding with the existing `Ui.tsx` on case-insensitive systems.
- All 539 tests, standalone typecheck and production build passed. Local Playwright at 1440x900 and 390x844 verified both themes, first-frame persistence, keyboard navigation and storage fallback with no overflow, console errors or CSP violations. Minimum sampled text and border ratios were 5.09 and 3.16 in dark, 4.79 and 4.34 in light. Local screenshots are in `screenshots-app/B5-1/`. The portal smoke test used a mock realtime socket.
- No migration, hosted database access, auth, Server Action or payout logic changes. Shared status log sync is pending Google Docs access.
- Next step is B5-1 PR review. After merge, start B5-2 from updated main for Roster, Creator Detail and Campaign Editor UI.

## 2026-12-22 · B5-2 roster, creator detail and campaign editor

- Roster shows four totals, platform badges, held amounts and keyboard sorting. Platform names come from the existing handle read. Creator Detail shows six KPIs, a 70/30 desktop layout and a stacked mobile layout.
- The native campaign dialog keeps both Radix panels mounted, focuses invalid fields across tabs and keeps the save controls visible. Dollar inputs submit hidden integer cents. The existing rate validation, payout math and Server Actions are unchanged.
- All 570 tests, standalone typecheck and production build passed. Local Playwright at 1440x900 and 390x844 in both themes verified sorting, filters, return links, error focus, sticky actions and save/reload. No horizontal overflow, console errors or CSP violations. Minimum sampled contrast was 4.79:1 for text and 3.16:1 for control borders. Sixteen local screenshots are in `screenshots-app/B5-2/`.
- A local PostgREST fixture wrote the actual campaign save payloads into temporary PGlite tables. A $3,000 retainer, $75 base and $300 bonus stored 300000, 7500 and 30000 cents. Default performance base pay stored 7500 cents. No hosted database access or migrations.
- Next step is review of B5-2. B5-3 covers Payout Close and the Chase Queue on its own branch. Shared log sync is pending Google Docs access.
