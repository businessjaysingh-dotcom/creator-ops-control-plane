# Cadence Ops: B5-5 Landing Page Overhaul (Final Codex-Ready Spec)

Prepared for Jay, Finley, and Codex (Astra 6.3). Grounded in `origin/main` (`2951f30`, with `B5-FIX-UI`, `B5-3`, and `B5-4` merged), `docs/design/ANTI-SLOP-UI-RULES.md`, and the Dec 22 Context and Visual Story Brief.

## 1. Guardrail Conflicts Resolved Upfront

1. **Old `docs/tickets/B5-5.md` vs `B5-5-LANDING-OVERHAUL.md`:** This spec supersedes the older L6-freeze `B5-5.md`. Keep the `#08090a` dark theme and CSS module architecture, and allow targeted changes across `src/app/page.tsx`, `src/app/landing.module.css`, `src/app/metadata.ts`, `src/components/landing/*`, and additive exports in `src/lib/samplePayouts.ts`.
2. **WebGL hover rejected:** Zero WebGL on `/`. Violates "new 3D or video assets are out of scope", adds GPU overhead, and degrades on phones.
3. **Hero `ProofStage` 5-tab bar vs `Posts & Views`:** Keep exactly 5 tabs (`Daily QA`, `Roster`, `Posts & Views`, `Clients`, `Payouts`) by swapping out the low-value Hero `Connections` tab and upgrading the "Works with" strip directly under the Hero with concrete Slack, Discord, Airtable, Wise, and Dots activity.
4. **"Weekly Payout Lock" vs flexible cadence:** Zero "Friday" mentions anywhere on `/`, and avoid locking Beat 4's heading to "Weekly". Name Beat 4 **One-click Payout Lock**.
5. **Zero kickers or eyebrows above headings:** Remove the Hero audience chip, `MotionStory` mono beat kickers, `BeforeAfter` kicker, and `FAQ` eyebrow. Let the `01 02 03 04` step nav carry beat position cleanly.

## 2. Hero Headline & Subhead (Approved Pick: Option 1)

- **H1:** Stop chasing handles, views, and payout spreadsheets.
- **Subhead:** Cadence Ops gives UGC, creator, and TikTok Shop agencies one workspace to onboard multi-handle creators, review clips, lock live views, and export clean Wise or Dots payout files.

## 3. Exact Copy for Every Section

Rules applied everywhere: zero em dashes, zero "Friday", zero "SHA-256", zero invented stats/logos/testimonials, and visible `Sample data` tags on every preview metric.

### Hero (`src/app/page.tsx`)
- **H1:** Stop chasing handles, views, and payout spreadsheets.
- **Intro:** Cadence Ops gives UGC, creator, and TikTok Shop agencies one workspace to onboard multi-handle creators, review clips, lock live views, and export clean Wise or Dots payout files.
- **Primary CTA (solid high-contrast button, >= 44px tall):** Create agency workspace (`/signup`)
- **Secondary link:** See a payout close (`#how`)

### Hero `ProofStage` 5-Tab Sample Content
Use `<p>` or `<span>` for preview headings (never `h3` directly after `h1`), `tabular-nums`, and a visible `Sample data` label in each tab:
- **Daily QA:** Real `/demo/sample.mp4` (`sample.jpg` poster) + Approve / Hold / Undo + `Verified file fingerprint` badge.
- **Roster:** KPI strip: `$4,850 Ready · $920 Auto-held · $150 Duplicate blocked`. Rows fill the middle with handles, Clips / Views (`4 clips · 142K views`), right-aligned amounts, single-line truncated emails, and tinted status pills (`Missing W-9 · $420 held` -> `Request tax form`, `Duplicate clip caught` -> `Blocked at upload`, `Tax form verified · Ready`).
- **Posts & Views:** KPI strip: `42 Tracked posts · 1.24M Total views · 2 Stalled (0-200)`. Rows show platform badges (`TikTok`, `Instagram`, `YouTube`), `@handle`, views (`142,400`, `48,900`, `118`), amber `Stalled` pill on `118`, `Synced 2h ago`, and an interactive sample `Refresh now` button.
- **Clients:** KPI strip: `$18,000 Monthly retainer · $7,380 Creator costs · $10,620 (59%) Margin` + per-clip views and cost per clip (`tabular-nums`). Keep existing `samplePayouts.ts` exports intact for tests; add new preview constants alongside them.
- **Payouts:** Heading `Payout Close` (not `Friday Payout Close`), ready/held totals (`$4,850 Ready`, `$920 Held`), W-9/W-8BEN gate, and Wise / Dots CSV chips.

### Upgraded "Works with" Strip (directly below Hero)
- **Label:** Works with your existing stack (`Sample data` tag)
- **Items (real integrations only):**
  - **Slack:** 14 review alerts sent
  - **Discord:** Creator status updates live
  - **Airtable:** 28 approved clips synced
  - **Wise & Dots:** Last batch CSV: 12 creators ready

### 4-Beat `MotionStory` (no mono eyebrows above `h2`)
- **Beat 1 (01 Intake to Roster)**
  - **H2:** One intake link fills your roster cleanly.
  - **Body:** Creators submit their profile, tax form type, and multiple TikTok, Instagram, or YouTube handles once. Repeat video uploads get flagged at intake before anyone wastes time reviewing or paying twice.
  - **Visual badge:** `Duplicate clip caught · $150 double-pay blocked` and `Verified file fingerprint`.
- **Beat 2 (02 Clip Review)**
  - **H2:** Review vertical clips without digging through DMs.
  - **Body:** Watch portrait drafts in one queue, request fixes with a clear note, or approve to queue Slack, Discord, and Airtable updates after an 8-second undo window.
- **Beat 3 (03 Live Posts & Views)**
  - **H2:** Track live views across every creator handle.
  - **Body:** Scheduled syncs and manual refreshes keep YouTube, TikTok, and Instagram view counts in one table, flagging stalled 0 to 200 view posts early instead of discovering them in a broken spreadsheet.
- **Beat 4 (04 One-click Payout Lock)**
  - **H2:** Lock views once and export one clean payout file.
  - **Body:** Before each payout run, lock live view counts and calculate base pay, milestones, and CPM caps in exact cents. Creators missing a W-9 or W-8BEN stay held out of the Wise or Dots CSV automatically, and cleared creators check their own portal.
  - **Honest note:** Cadence Ops builds and checks the payout file. Your agency sends the transfers through Wise or Dots.

### Before vs After (`#before-after`, zero kicker above `h2`)
- **H2:** Close every payout run without chasing anyone.
- **Toggle:** `4-tool week today` / `With Cadence Ops`
- **4 rows:**
  1. **Intake & handles:** Google Forms and DM screenshots miss backup accounts vs One onboarding link saves all TikTok, Instagram, and YouTube handles to the Roster
  2. **Duplicate clips:** Renamed re-uploads slip into shared Drive folders vs File fingerprints block duplicate clips at intake before review
  3. **Live views:** Broken spreadsheets spark disputes over view counts vs Scheduled and manual view syncs log counts and flag 0 to 200 view stalls
  4. **Payout day:** Hand-checking tax forms and CSV totals under deadline pressure vs Lock views once, hold missing W-9 or W-8BEN rows, and export one Wise or Dots CSV
- **Keep working:** Existing Approve / Hold / Undo controls and W-9 / W-8BEN toggle.
- **Honest note:** Cadence Ops builds and exports the payout file. Your agency sends the money through Wise or Dots.

### FAQ (`Faq.tsx`, zero eyebrow above `h2`)
- Strip all "Friday" and "SHA-256" references. Cover multi-handle tracking, scheduled/manual view sync plus Payout Lock, US (W-9) and international (W-8BEN) holds, and Wise/Dots CSV exports (agency sends funds).

### Closing CTA & Honest Trust Footer (`#get-started`)
- **H2:** Close every payout run with nothing to double check.
- **Body:** Keep Slack, Discord, and Airtable. Load sample agency data in one click and walk a clip from upload to payout CSV.
- **Primary CTA (solid high-contrast button, >= 44px tall):** Create agency workspace (`/signup`)
- **Trust line (>= 4.5:1 contrast):** Operated by Jasmeet (Jay) Singh in Ontario, Canada. Cadence Ops exports payout files for Wise and Dots; your agency sends the transfers.

## 4. Visual Formats & Fallbacks (Zero WebGL)

| Beat | Format | Why | Mobile (390px) Fallback | `prefers-reduced-motion` Fallback |
|---|---|---|---|---|
| Hero (`ProofStage`) | Live HTML/CSS interactive 5-tab control plane + `/demo/sample.mp4` (131 KB) ONLY in `Daily QA` | Real clickable proof above the fold, retina-sharp, zero new video assets | 5-tab bar above stacked single-column rows; zero overflow | Video pauses on `sample.jpg` poster with manual play; instant tab switches |
| Beat 1: Intake to Roster | Live HTML/CSS mockup | Sharp truncated emails, multi-handle pills, and duplicate-block badge at all screen sizes | Stacked onboarding card above 2 clean Roster rows (`truncate` emails) | Static state, zero entrance motion |
| Beat 2: Clip Review | Existing short MP4 loop (`/demo/clips/packing.mp4`, 99 KB, muted `playsInline`, `packing.jpg` poster) + live HTML/CSS `<ReviewControls compact />` | Shows real vertical QA, 8s Undo, and queued Slack/Discord/Airtable updates with zero new media | Stacked 9:16 frame (`max-height: 280px`) above >= 44px Approve / Hold controls | Static `packing.jpg` poster with manual play; instant state swaps |
| Beat 3: Live Posts & Views | Live HTML/CSS data table mockup | Crisp `tabular-nums` counts, amber `Stalled` pill, and clickable sample `Refresh now` | 2-column stacked cards per post; zero sideways scroll | Instant timestamp and count update; zero spin/pulse |
| Beat 4: One-click Payout Lock | Live HTML/CSS interactive ledger mockup (`DemoLedger` + `DemoExports` + compact Creator Portal card) | Demonstrates view lock, exact-cent math, W-9/W-8BEN hold gate, CSV export, and Creator Portal together | Stacked KPI strip, single-column rows, full-width CSV chips | Static cards, instant toggle states |

## 5. Cuts, Merges & Final 6-Section Flow

- **CUT `Features.tsx` completely** (the redundant 4-card grid that repeated the same four claims a third time, added ~900px of vertical bloat, and carried Impeccable Finding #12 + "SHA-256").
- **MERGE `Connections` proof into "Works with"** so `Posts & Views` takes the 5th Hero tab without widening the mobile tab bar.
- **Final 6 sections on `/`:**
  1. Hero + 5-tab `ProofStage`
  2. Upgraded `Works with` strip
  3. 4-Beat `MotionStory` (Intake to Roster -> Clip Review -> Live Posts & Views -> One-click Payout Lock)
  4. Interactive `BeforeAfter`
  5. `FAQ`
  6. Closing CTA + Honest Trust Footer

## 6. Codex Build & Impeccable Verification Gate

- **Branching:** Pull latest `main` (`B5-FIX-UI`, `B5-3`, and `B5-4` are already merged), create branch `b5-5-landing-overhaul`, ship 1 clean commit, and open PR into `main` (do not merge).
- **Clear all 13 Impeccable findings (`npx impeccable detect http://localhost:3000/` = 0 findings, Geist recorded as the 1 accepted exception):**
  - Remove gradient text / `background-clip: text` on all 6 headings; use solid `#f7f8f8`.
  - Delete Hero eyebrow chip, `.hero::before` grid background, `BeforeAfter` kicker, `MotionStory` beat kickers, `FAQ` eyebrow, and `Features.tsx`.
  - Remove skipped `h1 -> h3` headings inside `ProofStage.tsx`.
  - Fix "Skip to content" focus jump (`transform: translateY(-200%)` at rest with constant padding, `transform: none` on `:focus`).
  - Lift `--text-faint` from `#62666d` to `#8a8f98` (>= 4.5:1 AA contrast).
- **Guardrails:** Zero "Friday", zero "SHA-256", zero em dashes, zero new npm packages, zero DB migrations, and zero edits to auth, RLS, payout math, `/app/*`, `/login`, `/signup`, `/privacy`, or `/terms`.
- **Checks:** `npm test`, `npm run typecheck`, `npm run build`, `npx impeccable detect http://localhost:3000/`, and dark Playwright screenshots at `1440px`, `1280px`, and `390px` with zero console errors or horizontal overflow.
