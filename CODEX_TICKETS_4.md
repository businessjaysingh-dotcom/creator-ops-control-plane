# Cadence Ops Live Polish & Content Pack: Codex Ticket Pack 4 (`T39` to `T49`)

Repo: `jayy8800/creator-ops-control-plane`, branch `main`, starting from local `HEAD` (`93e309d`, built on `origin/main` `3717c07`).
Live: `https://creator-ops-control-plane.vercel.app/`
Source: Finley live review of `3717c07` + Jay's feature requests + codebase verification by Gemini.

**Confirmed Execution Order:**
1. **Top Priority (`T39`–`T41` · P1–P3):** Restore Lighthouse desktop Accessibility to `100`, fix `HowItWorks` step crossfade, center Statement eyebrow.
2. **Jay's Interactive Upgrades (`T42`–`T44` · J1–J3):** Realistic CSS/SVG iPhone frame in Step 2, interactive 5-tab `ProofStage` mini-demo sidebar (all 5 views verified built in `/app`), and browsable/auto-scrolling `Final CTA` reprise.
3. **Motion & Density Polish (`T45`–`T46` · M4–M5):** Staggered FAQ + optional `@supports (animation-timeline: view())` reveal enhancement, richer Step 3 & flagship `Friday Payout Close` sample payout rows, and balanced phone `Works with` wrap.
4. **Pack 2 (`T13`–`T25` in `CODEX_TICKETS_2.md`):** Dark Control Room `/login`, `/signup`, `/submit`, `/app`, `/portal`, iPhone fixes, security headers, SEO/icons, `/privacy`, `/terms`.
5. **Content & Trust (`T47`–`T49` · C1–C3, AFTER Pack 2):** `/guides` (plain TSX, Jay approves topics first), `/changelog` (real commits only), honest `/signup` sample-workspace links + Pack 2 `T23`/`T24` sitemap & footer wiring.

---

## Verified `/app` Feature Check (for J2 & C3)
- **All 5 `ProofStage` sidebar views exist in `/app` today:** `Daily QA` (`/app?view=qa`), `Friday close` (`/app?view=payouts`), `Watchlist` (`/app?view=qa&tab=watchlist`), `Spark codes` (`/app?view=qa&tab=spark`), and `Roster` (`/app?view=roster`). Every single one can safely be an interactive mini-demo tab in `T43`.
- **No public read-only `/app` route exists today:** `/app` requires Supabase Auth (`303 -> /login`). Therefore `C3` (`T49`) links cleanly to `/signup` (`"Create workspace & load sample data"`), never a fake public demo.

---

## TICKET HEADER (paste above every ticket)

```text
You are working in jayy8800/creator-ops-control-plane on main. Work like a senior product engineer on a design-led team.

BEFORE YOU START
1. Read AGENTS.md, HANDOFF-OPTION-1-LIVE.md, STACK_DECISIONS.md and CODEX_TICKETS_4.md. Run git log --oneline -10.
2. Read the exact files listed in the ticket before editing.
3. Use ONLY CSS custom properties from `.page` in src/app/landing.module.css for landing colors, spacing, and typography. Never hardcode hex values in landing components.
4. Use Playwright MCP to visually inspect http://localhost:3000 at 1440x900 (Chromium) and 390x844 (WebKit iPhone 15 Pro), checking transitions, hover, focus, and reduced-motion states. Use Context7 MCP for Next.js 15, Tailwind 4, and motion/react docs.

GUARDRAILS (hard rules)
- Landing UI / static content layer only. Never edit src/app/api/**, src/app/app/**, src/app/portal/**, src/app/submit/**, src/app/login/**, src/app/signup/**, src/app/auth/**, src/lib/** (reading is fine), src/middleware.ts, supabase/**, RLS, R2 presign/playback, SHA-256 dedupe, 004/005 payout logic, or CSV exports.
- Zero new npm packages (`motion`, `lucide-react`, and `sonner` are already installed).
- Copy rules: zero em dashes in UI copy. Zero fake stats, testimonials, customer logos, or pricing. Zero unbuilt claims. All sample figures/handles clearly labelled "Sample data".
- Motion: import from "motion/react". Respect `prefers-reduced-motion` everywhere. Keep hero H1/lead/CTAs at `opacity: 1` on initial paint.
- Keep Lighthouse at 100/100/100/100 on mobile AND desktop, CLS 0, zero horizontal overflow down to 320px, and all 78+ Vitest tests passing.

DEFINITION OF DONE (every ticket)
1. `npm test && npm run build` pass (78+ tests).
2. Capture Playwright screenshots (including mid-transition frames where requested) at 1440x900 and 390x844 WebKit, saved to `screenshots-landing/<ticket>/` (gitignored).
3. Run Lighthouse mobile + desktop and confirm 100/100/100/100 and CLS 0.
4. Report every acceptance checkbox Yes/No.
5. Append a short entry to `HANDOFF-OPTION-1-LIVE.md`.
6. Commit to local `main` with the ticket's exact commit message. Stop after the requested batch/ticket.
```

---

## TOP PRIORITY (`P1`–`P3`)

### T39 (`P1`). Fix Desktop Accessibility Contrast Inside `ProofStage`

```text
TICKET T39 (P1): Raise ProofStage initial opacity so Desktop Lighthouse Accessibility returns to 100

Goal: fix the 28 Lighthouse desktop contrast failures inside ProofStage caused by starting the stage at `opacity: 0.6` (which drops "Sample data" to 3.07:1 and sidebar items to 3.84:1 at scroll=0).

Files: src/components/landing/ProofStage.module.css, src/components/landing/ProofStage.tsx.

1. Raise ProofStage's initial scroll-0 opacity from `0.6` to `0.88` (or `0.90` if Lighthouse needs the extra margin for `#8E98A6` "Sample data" text at 12px/13px) so `opacity = calc(0.88 + 0.12 * var(--flat, 0))` (verify exact contrast >= 4.5:1 for all text inside ProofStage at scroll=0!).
2. Keep the 3D `rotateX(14deg -> 0deg)`, `scale(0.92 -> 1)`, and `translateY(40px -> 0)` tilt-to-flat transition completely intact.
3. Verify the first-screen visual look at 1440x900 remains balanced and identical in framing.

Acceptance
- [ ] Lighthouse desktop Accessibility is 100 (zero contrast failures anywhere inside ProofStage at scroll=0)
- [ ] Lighthouse mobile and desktop are both 100/100/100/100, CLS 0
- [ ] ProofStage 3D tilt-to-flat motion still runs smoothly on desktop scroll
- [ ] 78/78 tests and production build pass

Commit: fix(landing): raise ProofStage initial opacity for 100 desktop accessibility
```

---

### T40 (`P2`). Smooth Overlapping Crossfade in `HowItWorks` (Keep Review Video Mounted)

```text
TICKET T40 (P2): Replace HowItWorks hard-cut step swap with true overlapping crossfade

Goal: eliminate the hard `display: none` cut between steps 1->2 and 2->3 in HowItWorks by using full `motion` transitions with genuine simultaneous overlap, while keeping the Step 2 `<video>` mounted and paused during exit so it never unmounts or flickers.

Files: src/components/landing/HowItWorks.tsx, src/components/landing/HowItWorks.module.css.

1. Replace the `display: none` / `animateMini` step switching on desktop with a layered relative stage container using full `motion` (`motion.div` + `AnimatePresence mode="popLayout"` for steps 1 and 3, AND a persistent layered `motion.div` for Step 2 so `<SamplePlayer>` / `<video>` stays mounted in the DOM and simply pauses on exit without unmounting!).
2. Exact transition values (both forward scroll, reverse scroll, and direct step-button click):
   - Outgoing panel: `opacity: 1 -> 0`, `scale: 1 -> 0.98`, `filter: blur(0px) -> blur(4px)`, `pointerEvents: "none"`.
   - Incoming panel: `opacity: 0 -> 1`, `scale: 0.98 -> 1`, `filter: blur(0px)`.
   - Duration: `450ms` (`0.45s`), easing `[0.22, 1, 0.36, 1]` (`EASE_OUT`).
3. Ensure Step 2 calls `video.current?.pause()` whenever `active !== 1` (and resumes only when user plays or active).
4. `prefers-reduced-motion: reduce`: instant swap (`duration: 0`), zero blur, zero scale.
5. Keep stacked mobile/tablet layout (`< 1024px`) intact with zero layout shift (`CLS 0`).

Acceptance
- [ ] Mid-transition Playwright frame captures (~200ms into 1->2 and 2->3 swaps, plus reverse 3->2) visibly show BOTH outgoing and incoming panels overlapping smoothly
- [ ] Step 2 `<video>` remains mounted across step swaps (no unmount/re-fetch in DOM/network) and pauses automatically when leaving Step 2
- [ ] Works identically on scroll forward, scroll reverse, and step clicks
- [ ] Reduced motion = instant swap, zero blur; Lighthouse 100/100/100/100, CLS 0

Commit: feat(landing): smooth overlapping crossfade for How it works steps
```

---

### T41 (`P3`). Center `Statement` Eyebrow on Desktop

```text
TICKET T41 (P3): Center "Why agencies switch" eyebrow in Statement section

Goal: fix the off-center Statement eyebrow ("Why agencies switch" sitting left at x=249 instead of centered over the 72px headline because of global `p { max-width: 64ch }`).

Files: src/components/landing/Statement.module.css.

1. Add `margin-inline: auto;` to `.eyebrow` inside `src/components/landing/Statement.module.css`.
2. Verify horizontally centered bounding box alignment against the centered `h2` at `1024px`, `1280px`, and `1440px` in Playwright.

Acceptance
- [ ] "Why agencies switch" eyebrow center X matches the `h2` center X within 1px at 1024, 1280, and 1440px
- [ ] Lighthouse 100/100/100/100, CLS 0, 78/78 tests pass

Commit: fix(landing): center Statement eyebrow across desktop widths
```

---

## JAY'S INTERACTIVE REQUESTS (`J1`–`J3`)

### T42 (`J1`). Realistic CSS/SVG iPhone Frame in `HowItWorks` Step 2

```text
TICKET T42 (J1): Upgrade How it works Step 2 review clip to realistic CSS/SVG iPhone frame

Goal: replace the generic rounded rectangle in HowItWorks Step 2 with a realistic, clean CSS/SVG iPhone device frame (no external device image, zero new packages) so the creator clip feels immediately authentic.

Files: src/components/SamplePlayer.tsx, src/components/SamplePlayer.module.css, src/components/landing/HowItWorks.tsx, src/components/landing/HowItWorks.module.css.

1. Build the iPhone shell strictly in CSS + inline SVG (no PNG mockup):
   - Aspect ratio `19.5 / 9` (portrait `9 / 19.5`), thin dark titanium-slate bezel (`6px`–`8px` in `--surface-2` with crisp `1px solid var(--border-strong)` rim), large outer corner radius (`38px`–`42px`, inner screen radius `32px`–`34px`), subtle device drop shadow (`0 24px 60px -20px rgb(0 0 0 / 0.75)`).
   - Top status bar inside the screen (`aria-hidden="true"`): left time (`9:41`, `11px`–`12px` semibold tabular), center **Dynamic Island** pill (`#000000` capsule), right crisp inline SVG signal bars + Wi-Fi + battery icons.
   - Edge-to-edge full-bleed `<video>` filling the screen cleanly (`object-fit: cover`), with the status pill (`Needs review` / `Approved` / `Fix requested`), floating timestamp comment card, and bottom scrub bar + cue dots positioned comfortably below the Dynamic Island and above the bottom home indicator pill.
2. Remove the floating `"Sample"` chip from inside the video screen and place a quiet `"Sample clip"` caption (`--fs-caption`, `--text-muted`) cleanly *outside* beneath the device frame.
3. Keep poster fallback (`/demo/sample.jpg`) clean in WebKit/Safari (never show an error banner if autoplay/decode fails).

Acceptance
- [ ] Crisp CSS/SVG iPhone frame (Dynamic Island, SVG status bar, thin bezel, large radius, edge-to-edge video, home indicator) renders cleanly at 1440, 390, and 375px with zero overflow
- [ ] No "Sample" chip covers the video; quiet sample caption sits outside the device
- [ ] Interactive Approve / Request fix + cue markers + WebKit poster fallback still work
- [ ] Lighthouse 100/100/100/100, CLS 0

Commit: feat(landing): realistic CSS/SVG iPhone review frame in How it works
```

---

### T43 (`J2`). Interactive 5-Tab `ProofStage` Mini-Demo Sidebar

```text
TICKET T43 (J2): Make ProofStage sidebar an interactive 5-view mini-demo with layoutId active pill

Goal: turn the 5 static sidebar items (`Daily QA`, `Friday close`, `Watchlist`, `Spark codes`, `Roster` — ALL 5 verified built in `/app`) into accessible interactive tabs with a sliding active pill (`motion` `layoutId`) and smooth right-pane crossfade.

Files: src/components/landing/ProofStage.tsx, src/components/landing/ProofStage.module.css.

1. Convert the desktop sidebar `<ul>` into an accessible vertical tablist (`role="tablist"`, `aria-orientation="vertical"`, `aria-label="Workspace views"`):
   - Each item is a `<button type="button" role="tab" aria-selected={...} tabIndex={...}>` with `min-height: 44px`, crisp hover state (`color: var(--text)`, subtle `--surface` tint), visible `--focus` ring, and keyboard support (`ArrowDown`, `ArrowUp`, `Home`, `End`, copying the pattern from `src/components/Tabs.tsx`).
   - Sliding active pill rendered with `<motion.span layoutId={reduced ? undefined : "proofstage-nav"} transition={{ duration: reduced ? 0 : 0.22, ease: EASE_OUT }} />`.
2. Right pane (with `role="tabpanel"`) swaps smoothly using the same overlapping `450ms` crossfade pattern from T40 (`opacity` + subtle `scale 0.98 -> 1` + `blur(4px)` on exit; instant swap & zero blur under reduced motion). Keep the middle 9:16 clip mounted (do not unmount `<video>`).
3. All 5 views strictly match real built `/app` screens (clearly under the single `"Sample data"` label, zero unbuilt claims):
   - **Friday close (default):** existing 6-row payout close + Ready/Held/Blocked summary + inspector bar.
   - **Daily QA:** compact sample QA card (`Serum hook, take 2 · @maya.ugc`, FTC/disclosure check passed, payout link `@maya.ugc · Skincare Q4`, Discord + Airtable sync status).
   - **Watchlist:** 3 sample exception rows (`@kai.creates · Awaiting publication`, `@devon.ugc · Missing proof link`, `@tessa.ugc · View milestone on hold`) with amber/neutral status pills.
   - **Spark codes:** 3 sample Spark Ads authorization rows ordered by expiry (`Serum · Expires in 3 days` amber, `Cleanser · 9 days`, `Moisturizer · 14 days`).
   - **Roster:** 4 sample creators (`@maya.ugc · Wise · W-9 verified` green, `@devon.ugc · Wise · W-9 missing` amber, `@tessa.ugc · Dots · W-9 verified` green, `@ari.ugc · Dots · W-9 verified` green).
4. Interaction with scroll choreography: the first click on any sidebar tab pauses the scroll-driven row steps cleanly (until user switches back or reloads) so scroll never fights the user's chosen tab.
5. Phone (`< 960px`): sidebar stays hidden, mobile ProofStage unchanged.

Acceptance
- [ ] All 5 sidebar items are 44px accessible `<button role="tab">` controls with keyboard arrow navigation and sliding `layoutId` pill
- [ ] Clicking any tab crossfades the right pane smoothly without unmounting the video and pauses scroll-driven row steps cleanly
- [ ] Reduced motion = zero slide, zero blur, instant pane swap
- [ ] Phone (`< 960px`) unchanged; `?record=1` still works cleanly; Lighthouse 100/100/100/100, CLS 0

Commit: feat(landing): interactive five-view ProofStage sidebar demo
```

---

### T44 (`J3`). Browsable `Final CTA` Payout Preview (Auto-Scroll + Pause + Mobile Swipe)

```text
TICKET T44 (J3): Make Final CTA payout reprise browsable with pause control and mobile swipe

Goal: replace the abruptly cut-off 160px cropped reprise at the bottom of the Final CTA with a clean, browsable full-batch preview (all 6 rows + Ready/Held totals + "CSV ready" end state) with gentle desktop auto-scroll, pause control, mobile swipe snap, and generous breathing room above the footer.

Files: src/components/landing/ProofStage.tsx (or extract new src/components/landing/FinalBatchPreview.tsx + .module.css), src/app/page.tsx, src/app/landing.module.css.

1. Replace the cropped 160px `ProofReprise` with `FinalBatchPreview` inside the Final CTA:
   - Shows header (`Week of Dec 7 · Draft batch`), animated Ready (`$2,140`) / Held (`$1,490`) counters ticking up once on `whileInView` (tabular-nums, static final values under reduced motion), all 6 repo-accurate sample rows (`@maya.ugc`, `@devon.ugc`, `@tessa.ugc`, `@kai.creates`, `@lena.films`, `@ari.ugc`), and a clean `"CSV ready · Wise.csv / Dots.csv"` closing bar.
   - Labelled once with quiet `"Sample data"` text.
2. Desktop interaction (`>= 768px`, `prefers-reduced-motion: no-preference`):
   - Smooth, slow vertical scroll/progression through all 6 rows and the `"CSV ready"` end state inside a clean fixed-height framed viewport (~`280px`–`320px` tall, `overflow: hidden` with subtle top/bottom edge fade, zero CLS).
   - Pauses automatically on hover OR keyboard focus inside the preview.
   - Includes a visible, accessible 44px **Pause / Play** toggle button (`aria-pressed`, `Pause` / `Play` icon from `lucide-react`) in the preview header so users can stop and inspect any row.
3. Mobile interaction (`< 768px`):
   - Horizontal swipe/drag cards (`scroll-snap-type: x mandatory`, `overflow-x: auto`, zero page-level horizontal scroll) or clean vertical scroll-snap list letting users browse all 6 rows + `"CSV ready"` smoothly with touch.
4. `prefers-reduced-motion: reduce`: render the full static 6-row list + `"CSV ready"` summary cleanly with zero auto-scroll and zero number ticking.
5. Add generous breathing room (`margin-bottom` / `padding-bottom` ~`96px`–`128px` desktop, `64px` phone) between the Final CTA preview and the footer border.

Acceptance
- [ ] All 6 rows, totals, and `"CSV ready"` end state are browsable (never abruptly cut off after 2 rows)
- [ ] Desktop auto-scroll pauses cleanly on hover, focus, and via visible Pause/Play button
- [ ] Mobile swipe/snap works cleanly at 390 and 375px with zero page overflow
- [ ] Reduced motion renders static full list with zero motion; Lighthouse 100/100/100/100, CLS 0

Commit: feat(landing): browsable Final CTA payout preview with pause control
```

---

## MOTION & DENSITY POLISH (`M4`–`M5`)

### T45 (`M4`). Staggered FAQ Entrance & Progressive CSS Scroll-Driven Reveal

```text
TICKET T45 (M4): Staggered FAQ questions and progressive @supports scroll-driven reveals

Goal: stagger the 5 FAQ items cleanly on scroll-in and layer optional GPU-native CSS `animation-timeline: view()` inside `@supports` while keeping our `Reveal.tsx` observer fallback for Safari/Firefox.

Files: src/components/landing/Faq.tsx, src/components/landing/Faq.module.css, src/components/landing/Reveal.tsx, src/app/landing.module.css.

1. FAQ (`Faq.tsx`):
   - Stagger each `<details>` question row in on `whileInView` (`once: true`, `amount: 0.2`): `opacity: 0 -> 1`, `translateY: 24px -> 0`, `600ms`, `EASE_OUT`, `70ms` stagger per item (capped at 5).
   - Under `prefers-reduced-motion: reduce`: all 5 FAQ rows render immediately at final position.
2. Progressive CSS scroll-driven reveal (`@supports (animation-timeline: view())`):
   - Add an opt-in progressive CSS enhancement block wrapped strictly in `@media (prefers-reduced-motion: no-preference)` AND `@supports (animation-timeline: view())` for non-hero section reveals (`opacity` + `translateY` only), keeping `Reveal.tsx`'s IntersectionObserver / `motion` path as the clean fallback for Safari and Firefox so nothing breaks or double-animates!
   - Guard against double-animating the same element in Chrome (either use CSS view-timeline ONLY on a dedicated class without JS `Reveal`, or detect `CSS.supports("animation-timeline: view()")` inside `Reveal.tsx`).

Acceptance
- [ ] FAQ questions stagger smoothly in (60–80ms apart, 24px rise, 600ms) on Chrome and WebKit
- [ ] Zero double-animation in Chrome; clean fallback verified in WebKit/Safari
- [ ] Reduced motion shows all FAQ items and sections immediately with zero motion
- [ ] Lighthouse 100/100/100/100, CLS 0

Commit: feat(landing): stagger FAQ reveal and progressive view-timeline support
```

---

### T46 (`M5`). Richer Close-Friday Panels & Balanced Mobile `Works with` Strip

```text
TICKET T46 (M5): Populate sparse Close Friday panels with real sample rows and balance phone Works-with strip

Goal: fill the two sparse payout visual frames (HowItWorks Step 3 "Close Friday" and Features flagship "Friday Payout Close") with readable sample payout rows + reasons (reusing the ProofStage sample data), and fix the orphaned "Dots" wrap on phone width.

Files: src/components/landing/HowItWorks.tsx, src/components/landing/HowItWorks.module.css, src/components/landing/diagrams/BatchToCsv.tsx, src/components/landing/Features.module.css, src/app/landing.module.css (Works-with strip).

1. `HowItWorks` Step 3 (`CloseFriday`) & `Features` flagship `Friday Payout Close` (`BatchToCsv`):
   - Replace the sparse 2-number box with a compact, crisp batch card showing the same verified sample rows (`@maya.ugc · Ready · W-9 verified`, `@devon.ugc · Held · Missing W-9`, `@tessa.ugc · Held · Audit hold`, `@ari.ugc · Ready · W-9 verified`) alongside the Ready (`$2,140`) / Held (`$1,490`) totals and the `Wise.csv` / `Dots.csv` export chips (keeping `BatchToCsv`'s clean SVG flow pulse on scroll).
   - Ensure comfortable readability (`>= 13px` text, tabular-nums mono, zero clipping at 1440, 1024, 768, 390).
2. Mobile `Works with` strip (`375px` and `393px`):
   - Fix the single orphaned `"Dots"` wrapping alone onto line 2. Either tighten icon gap/padding slightly so all 5 marks (`Cloudflare R2`, `Discord`, `Airtable`, `Wise`, `Dots`) fit cleanly on 1 balanced row at `375px+`, OR use a balanced `3 + 2` centered flex/grid layout (`max-width` / `row-gap: 12px`) so `"Dots"` is never stranded alone!

Acceptance
- [ ] HowItWorks Step 3 and Flagship Friday Payout Close panels read like real, rich product screens (no sparse empty void)
- [ ] At 375px and 390px, "Dots" never wraps alone as an orphan; zero horizontal overflow at 320px
- [ ] Lighthouse 100/100/100/100, CLS 0, 78/78 tests pass

Commit: feat(landing): enrich payout panels with sample rows and balance Works-with strip
```

---

## CONTENT & TRUST (`C1`–`C3` · LOWER PRIORITY · RUN AFTER PACK 2 `T13`–`T25`)

> [!IMPORTANT]
> Wait to run `T47`–`T49` until **after** Pack 2 (`T13`–`T25`) ships AND Jay confirms the 4 guide topics below!

### T47 (`C1`). Agency Playbook Guides (`/guides` + 4 Plain-TSX Long-Form Guides)

```text
TICKET T47 (C1): Static /guides index and 4 practical agency guides (plain TSX, zero new packages)

Prerequisite: Pack 2 (T13–T25) complete + Jay's explicit OK on these 4 topics.

Files (new): src/app/guides/page.tsx, src/app/guides/[slug]/page.tsx, src/content/guides.ts (plain TypeScript data/JSX, NO MDX package!), src/app/guides/[slug]/opengraph-image.tsx (uses built-in next/og).

1. 4 practical, founder-grade guides (zero fake stats, zero customer claims, zero em dashes, zero tax/legal advice claims):
   - `friday-creator-payout-close`: Running a Friday creator payout close without a spreadsheet
   - `w9-collection-checklist-ugc-agencies`: W-9 collection checklist for agencies paying US creators (explicit general-info disclaimer: "General operational guidance only, not tax or legal advice.")
   - `stop-duplicate-clip-uploads`: Stopping duplicate clip uploads and double payments
   - `discord-airtable-creator-review`: Keeping Discord and Airtable while organizing creator clip review
2. Styling: dark Control Room `.cr` layout (`max-width: 720px` readable prose, 17px body, 1.65 line-height, clean TOC, subtle CTA to `/signup` at the bottom).
3. SEO & AEO: per-guide `generateMetadata` (unique title, description, canonical URL, OpenGraph + Twitter card), `Article` JSON-LD, and `opengraph-image.tsx` (1200x630 dark `#0B0D10` card).

Acceptance
- [ ] `/guides` and all 4 `/guides/<slug>` pages return 200, dark Control Room styled, zero new npm packages
- [ ] Every guide has unique metadata, Article JSON-LD, and working `/opengraph-image`
- [ ] W-9 guide includes explicit non-tax-advice note; zero fake stats, zero em dashes
- [ ] Lighthouse 100/100/100/100 on desktop and mobile

Commit: feat(content): add /guides index and four agency operations guides
```

---

### T48 (`C2`). Public `/changelog` Built Strictly from Real Commits

```text
TICKET T48 (C2): Dated /changelog page built strictly from real shipped milestones

Prerequisite: Pack 2 (T13–T25) complete.

Files (new): src/app/changelog/page.tsx, src/content/changelog.ts.

1. Populate `src/content/changelog.ts` strictly from verified real commits and shipped milestones in `HANDOFF-OPTION-1-LIVE.md` / `git log` (dated, plain founder language, zero internal commit jargon, zero invented features):
   - Landing page proof-backed redesign & dark Control Room system (Dec 14, 2026)
   - Friday Payout Close, whole-payee W-9 holds, Wise & Dots CSV export, realtime creator portal refresh (Dec 13, 2026)
   - Private Cloudflare R2 creator uploads up to 250 MB, SHA-256 duplicate blocking, in-app roster & campaign management (Dec 13, 2026)
   - Supabase Auth, agency workspace isolation, Discord & Airtable live delivery log with retry (Dec 13, 2026)
2. Clean dark `.cr` timeline layout, unique metadata (`Changelog | Cadence Ops`), canonical URL.

Acceptance
- [ ] Every changelog entry corresponds 1-to-1 to a real shipped feature verified in git history
- [ ] Readable on 1440 and 390px iPhone SE, zero em dashes, zero fake claims
- [ ] Lighthouse 100/100/100/100

Commit: feat(content): add public /changelog from verified shipped milestones
```

---

### T49 (`C3`). Honest Sample Workspace Links + Sitemap & Footer Wiring

```text
TICKET T49 (C3): Wire /guides and /changelog into sitemap, footer Product group, and honest sample-workspace links

Prerequisite: T47, T48, and Pack 2 (T23 + T24) complete.

Files: src/app/sitemap.ts, src/app/page.tsx (footer Product links only), src/app/guides/page.tsx (CTA).

1. Update `src/app/sitemap.ts` (from T23) to include `/guides`, all 4 `/guides/<slug>` URLs, and `/changelog`.
2. Update the landing footer's `Product` group to add `Guides` (`/guides`) and `Changelog` (`/changelog`) while preserving Pack 2 T24's `Legal` group (`Privacy`, `Terms`).
3. Honest sample-workspace CTA: because `/app` requires an authenticated account (no public read-only sample route exists), keep sample CTA copy accurate (`"Create workspace & load sample data"` -> `/signup`), never linking to a broken or fake public demo.

Acceptance
- [ ] `/sitemap.xml` lists `/guides`, all 4 guides, `/changelog`, `/privacy`, and `/terms`, and every listed URL returns HTTP 200
- [ ] Footer preserves `Privacy` and `Terms` while adding `Guides` and `Changelog` under `Product`
- [ ] No fake public demo link; sample CTA routes cleanly to `/signup`
- [ ] `npm test && npm run build` pass, Lighthouse 100/100/100/100

Commit: feat(seo): wire guides and changelog into sitemap and footer
```
