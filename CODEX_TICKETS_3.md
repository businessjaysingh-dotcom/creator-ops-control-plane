# Cadence Ops Landing Page v2: Codex Ticket Pack 3 (`T26` to `T38`)

Repo: `jayy8800/creator-ops-control-plane`, branch `main`, starting after commit `8535137` (`T0`–`T12` complete).
Live: `https://creator-ops-control-plane.vercel.app/`
Source: `CADENCE_DESIGN_BOOK.md` (Version 1, Dec 14, 2026) + live codebase audit by Gemini.

**Recommended execution order with Pack 2 (`CODEX_TICKETS_2.md`):**
1. Run **`T26` to `T31`** first (upgrades the tokens, header, positioning copy, and full-width `ProofStage` hero).
2. Run **Pack 2 (`T13` to `T25`)** next (brings `/login`, `/signup`, `/submit`, `/app`, `/portal` into the dark Control Room system, hides operator/demo buttons on `/submit`, adds security headers, legal shells, and iPhone Safari fixes).
3. Run **`T32` to `T38`** to complete the narrative landing upgrades (`Statement`, sticky `How it works`, tiered `Features`, visual `Before/After`, two-column `FAQ`, `Final CTA` reprise, grouped `Footer`, and final mobile/Safari pass).

---

## Planner Pushbacks & Repo-Verified Corrections (Applied Below)

Before turning `CADENCE_DESIGN_BOOK.md` into tickets, I checked every claim and wireframe against `src/lib/payout-close.ts`, `src/lib/payout-export.ts`, `src/components/landing/*`, and `src/app/layout.tsx`:

1. **Whole-payee hold accuracy (`payout-export.ts`):** Concept A listed `@maya.ugc` as `Ready` on Row 1 and `@maya.ugc` as `Held` on Row 3. In our real `payout-export.ts`, any hold on a creator excludes that *entire* creator from the CSV export. **Fix in T30:** Row 3 uses `@tessa.ugc` (`view milestone · Held`) so `@maya.ugc` is genuinely unheld and `Ready`.
2. **Duplicate uploads never enter a batch (`payout-close.ts` line 64):** `buildLines()` skips all non-approved clips, and `/api/submissions` rejects duplicate SHA-256 hashes at upload (`409`). **Fix in T30:** Row 5 (`@lena.films · renamed.mp4`) explicitly reads **`Blocked at upload · Same SHA-256 as earlier upload`** so we never imply duplicates enter Friday payout batches.
3. **Hero text must NOT start at `opacity: 0` (LCP protection):** Part 4 asked the hero eyebrow, H1, subhead, and CTAs to fade up from `opacity: 0` on load. That harms Mobile LCP and risks dropping Lighthouse Performance under 100. **Fix in T31:** Keep hero copy at `opacity: 1` on initial SSR paint; apply the tilt/reveal and scroll-linked choreography strictly to `ProofStage`.
4. **Non-overlapping `Why held?` callout (`concept-a-desktop-focus.png`):** In the wireframe render, the floating callout covered `@lena.films`'s SHA-256 text on rows 5–6. **Fix in T30/T31:** Render the active reason callout in a dedicated bottom **Proof Inspector bar** inside the payout pane (below the 6 rows) so zero rows are ever obscured.
5. **Mobile header parity (`concept-a-mobile.png` vs Section 6.1):** The mobile wireframe re-added a white `Create workspace` pill beside the hero CTA, whereas Section 6.1 specifies `Phone: brand, Sign in, menu button`. **Fix in T28:** Keep `< 640px` header strictly to `brand`, `Sign in`, and menu button (primary CTA sits inside the mobile sheet and in the hero).
6. **Preserve `?record=1` recording mode (`T12`):** Because `T29`/`T30` replace `LandingHeroShowcase` with `ProofStage`, `T31` wires `useRecordingMode` into `ProofStage` so deterministic `?record=1` and `?record=1&safe=1` captures continue to work for launch-video filming.
7. **Strict `AFTER BUILD` gate:** Zero mention of `"Keep the upload tool you have"`, `"keeps every client separate"`, `"read-only proof link"`, `"CSV import"`, `"TikTok links"`, `"original"`, `"no marketplace cut"`, or pricing anywhere in `T26`–`T38`.

---

## TICKET HEADER (paste this above every ticket)

```text
You are working in jayy8800/creator-ops-control-plane on main. Work like a senior product engineer on a design-led team.

BEFORE YOU START
1. Read AGENTS.md, HANDOFF-OPTION-1-LIVE.md, STACK_DECISIONS.md and CODEX_TICKETS_3.md. Run git log --oneline -10.
2. Read the exact files the ticket names before editing.
3. Use ONLY CSS custom properties from `.page` in src/app/landing.module.css for landing colors, spacing, and typography. Never hardcode hex colors in landing components.
4. Use Playwright MCP to visually inspect http://localhost:3000 at desktop (1440x900 Chromium) and mobile (390x844 WebKit iPhone 15 Pro), checking hover, focus, scroll, and reduced-motion states. Use Context7 MCP for current Next.js 15, Tailwind 4, and motion/react docs.

GUARDRAILS (hard rules)
- Landing UI layer only (`/` and its landing components/CSS). Never edit src/app/api/**, src/app/app/**, src/app/portal/**, src/app/submit/**, src/app/login/**, src/app/signup/**, src/app/auth/**, src/lib/** (reading is fine), src/middleware.ts, supabase/**, RLS, R2 presign/playback, SHA-256 dedupe, 004/005 payout logic, or CSV exports.
- Do not add npm packages. `motion`, `lucide-react`, and `sonner` are already installed.
- Copy rules: use the exact launch-safe copy in the ticket. Zero em dashes in UI copy. Zero fake stats, testimonials, customer logos, or pricing. Never use AFTER BUILD claims ("Keep the upload tool you have", "keeps every client separate", "read-only proof link", "CSV import", "TikTok links", "original", "no marketplace cut"). Every sample dollar figure or handle sits inside a container labelled "Sample data".
- Motion: import from "motion/react". Animate transform and opacity only (CSS border-color allowed). Never use `useSpring` on scroll. Respect `prefers-reduced-motion` (`MotionConfig reducedMotion="user"` + `useReducedMotion`). Never hide hero H1/lead/CTAs at `opacity: 0` on initial paint.
- Accessibility: keyboard operable, visible focus ring (`var(--focus)`), tap targets >= 44x44 px on touch, WCAG AA contrast or better, zero horizontal scroll down to 320px.
- Keep Lighthouse at 100/100/100/100 on desktop and mobile, CLS 0, and all 78+ Vitest tests green.

DEFINITION OF DONE (every ticket)
1. `npm test && npm run build` pass (78+ tests).
2. Capture Playwright screenshots at 1440x900 (Chromium) and 390x844 (WebKit iPhone 15 Pro), fold and full page, saved locally to `screenshots-landing/<ticket>/` (gitignored).
3. Verify zero horizontal overflow (`scrollWidth === innerWidth`) at 1440, 1024, 768, 390, and 320px.
4. Report every acceptance checkbox as Yes/No, plus Lighthouse mobile/desktop scores.
5. Append a concise entry to `HANDOFF-OPTION-1-LIVE.md` (what changed, files touched, verification).
6. Commit to local `main` using the ticket's commit message. Do not push until instructed.
7. STOP and wait for Jay's go-ahead before starting the next ticket.
```

---

## T26. Design Tokens v2 (Type Scale, Spacing, Contrast & Color Polish)

```text
TICKET T26: Design tokens v2 (type scale, spacing rhythm, higher-contrast muted text)

Goal: upgrade the landing token block in `.page` to Design Book Part 5.1–5.3 so headlines reach Apple-style scale (88px display, 72px statement, 56px h2), body reads cleanly at 17px on desktop, and muted gray text passes AA comfortably on #161B22 surfaces.

Files: src/app/landing.module.css, src/components/ui.module.css, src/components/landing/*.module.css (token references only), AGENTS.md (update color note to include #8E98A6 muted and #F5F5F7 primary text).

1. Update `.page` tokens in src/app/landing.module.css:
   Colors:
   - --bg: #0B0D10;
   - --bg-raised: #111418;
   - --surface: #161B22;
   - --surface-2: #1C222B;
   - --border: #262D37;
   - --border-strong: #2E3640;
   - --border-control: #5E6875;
   - --text: #F5F5F7;
   - --text-2: #A8B1BD;
   - --text-muted: #8E98A6;
   - --btn-bg: #F2F4F7;  --btn-text: #0B0D10;  --btn-hover: #FFFFFF;
   - --focus: #9CC2FF;
   - --success: #4CC38A;  --warning: #E5A93B;  --danger: #F07171;
   - --success-soft: color-mix(in srgb, var(--success) 14%, var(--surface));
   - --warning-soft: color-mix(in srgb, var(--warning) 14%, var(--surface));
   - --danger-soft: color-mix(in srgb, var(--danger) 14%, var(--surface));

   Typography (clamp scales matching Part 5.1):
   - --fs-display: clamp(44px, 6.1vw, 88px);  (lh 1.02, tracking -0.04em desktop / -0.035em phone, weight 650 with 600 fallback if Geist variable doesn't expose 650)
   - --fs-statement: clamp(40px, 5vw, 72px);  (lh 1.04, tracking -0.035em, weight 600)
   - --fs-h2: clamp(32px, 3.9vw, 56px);       (lh 1.06, tracking -0.03em, weight 600)
   - --fs-h3: clamp(20px, 1.8vw, 24px);       (lh 1.25, tracking -0.015em, weight 600)
   - --fs-lead: clamp(18px, 1.5vw, 21px);     (lh 1.5, tracking -0.005em, weight 400)
   - --fs-body: clamp(16px, 1.2vw, 17px);     (lh 1.6, weight 400)
   - --fs-small: 14px;                        (lh 1.5, weight 450)
   - --fs-eyebrow: clamp(13px, 1vw, 14px);    (lh 1.4, weight 500, no uppercase)
   - --fs-mono: 13px;                         (lh 1.5, weight 450, font-variant-numeric: tabular-nums)

   Spacing & containers (Part 5.2, 4px base):
   - --section-y: clamp(96px, 11vw, 160px);
   - --w-wide: 1200px; --w-content: 1120px; --w-text: 760px; --w-prose: 640px;

2. Keep pill button radius token `--radius-pill: 999px` ready for T28/T29 while preserving existing card (`16px`) and control (`10px`) radii.
3. Verify Geist font weight 650 rendering in Chrome/WebKit; fall back cleanly to 600 if Geist does not interpolate 650.

Acceptance
- [ ] All `.page` token values match Part 5.1–5.3 exactly (`--text` is `#F5F5F7`, `--text-muted` is `#8E98A6`, `--bg-raised` is `#111418`)
- [ ] Contrast of `--text-muted` (`#8E98A6`) on `--surface` (`#161B22`) is >= 5.9:1 (AA)
- [ ] No hardcoded hex colors added outside `.page`
- [ ] No broken layout or horizontal overflow at 1440, 1024, 768, 390, 320
- [ ] Non-landing routes (`/app`, `/login`, `/signup`, `/submit`, `/portal`) untouched

Commit: style(landing): type scale v2, spacing and color tokens
```

---

## T27. Motion Tokens v2

```text
TICKET T27: Motion tokens v2 (600ms reveal, 24px distance, 80ms stagger)

Goal: upgrade landing motion curves and timing constants to Design Book Part 5.4 so entrances feel unhurried and Apple-like while staying strictly reduced-motion safe.

Files: src/components/landing/motion.ts, src/components/landing/Reveal.tsx.

1. In `src/components/landing/motion.ts`, export:
   - EASE_OUT = [0.22, 1, 0.36, 1] as const
   - EASE_IN_OUT = [0.65, 0, 0.35, 1] as const
   - EASE_EXIT = [0.4, 0, 1, 1] as const
   - DURATION_MICRO = 0.14
   - DURATION_UI = 0.24
   - DURATION_REVEAL = 0.6
   - REVEAL_OFFSET_Y = 24
   - REVEAL_STAGGER = 0.08
   - REVEAL_MAX_STAGGER = 5

2. Update `Reveal.tsx` to use `DURATION_REVEAL` (600ms), `REVEAL_OFFSET_Y` (24px), `REVEAL_STAGGER` (80ms, capped at 5 staggered children), `EASE_OUT`, and `viewport={{ once: true, amount: 0.25 }}`.
3. With `prefers-reduced-motion: reduce`, render immediately at final position with zero translate or fade.
4. Keep hero H1, lead, and CTAs outside `Reveal` so LCP stays immediate.

Acceptance
- [ ] `motion.ts` exports all Part 5.4 timing/easing constants
- [ ] `Reveal.tsx` animates only `transform` and `opacity`
- [ ] Reduced-motion emulation shows zero movement and 100% immediate visibility
- [ ] Lighthouse mobile and desktop remain 100/100/100/100, CLS 0

Commit: style(landing): motion tokens v2
```

---

## T28. Header Polish, Active Section Highlight & Full-Height Phone Sheet

```text
TICKET T28: Header polish, active section indicator and safe-area phone sheet

Goal: refine the sticky header per Design Book Part 6.1 (quieter 17px brand, glass blur, active section underline, 36px pill CTA on desktop, and a clean full-height mobile menu sheet with safe-area padding).

Files: src/app/page.tsx, src/app/landing.module.css, src/components/LandingMenu.tsx, new src/components/landing/LandingNav.tsx (small client component for scroll border + active section observer).

1. Header bar:
   - Height 64px desktop (`>= 640px`), 56px phone (`< 640px`).
   - Background `color-mix(in srgb, var(--bg) 72%, transparent)` with `backdrop-filter: saturate(180%) blur(20px)`.
   - Bottom hairline `1px solid var(--border)` fades in after 8px vertical scroll.
   - Safe-area top/horizontal padding (`env(safe-area-inset-top)`, `env(safe-area-inset-left)`, `env(safe-area-inset-right)`).
2. Brand: logo 24px, wordmark "Cadence Ops" 17px weight 600 (quieter than section H3s).
3. Desktop nav (`>= 1024px`):
   - Center links: "How it works" (`#how`), "Features" (`#features`), "FAQ" (`#faq`) — 14px, `--text-2`, gap 32px, hover `--text` 140ms.
   - Active section tracking via IntersectionObserver highlights the current link in `--text` with a `1px` underline (`text-underline-offset: 6px`).
   - Right: "Sign in" (14px text link -> `/login`) and "Create workspace" pill button (`border-radius: 999px`, height 36px, padding `0 14px`, 14px weight 600 -> `/signup`).
4. Phone & narrow viewports (`< 1024px`):
   - Keep header clean: brand left, quiet "Sign in" link + 44x44 menu icon button right (NO filled white CTA pill in `< 640px` header so it never competes with the hero CTA).
   - Opening the menu renders a full-height dark sheet (`min-height: 100dvh`, `padding-bottom: max(24px, env(safe-area-inset-bottom))`) with 28px section links (`How it works`, `Features`, `FAQ`), secondary links (`Submit a clip`, `Creator portal`), and the full-width primary pill CTA (`Create workspace`) anchored at the bottom. Preserve Escape close, focus return, and body-scroll lock.

Acceptance
- [ ] Header is 64px desktop / 56px phone with blur and 8px-scroll border
- [ ] Brand is 17px (logo 24px); desktop CTA pill is 36px tall
- [ ] Active section underline updates cleanly while scrolling `#how`, `#features`, `#faq`
- [ ] On 390px iPhone 15 Pro, header shows brand + Sign in + menu icon (no double white CTA); menu sheet opens full-height with safe-area padding and closes on Escape
- [ ] Keyboard tabbing and visible focus rings work cleanly

Commit: feat(landing): header polish and active section
```

---

## T29. Proof-Backed Hero Copy & Centered Layout (Remove Old Phone Showcase)

```text
TICKET T29: Proof-backed hero copy and centered layout (prepare slot for ProofStage)

Goal: replace the 2-column phone-card hero with the centered Apple-style outcome hero and new proof-backed positioning copy (Design Book Parts 4 & 8).

Files: src/app/page.tsx, src/app/landing.module.css (remove LandingHeroShowcase from `/` hero; keep SamplePlayer.tsx in the repo so T30/T33 can reuse the clip player cleanly).

1. Hero text column:
   - Centered, `max-width: 900px`, margin-inline auto on desktop (`>= 640px`).
   - Left-aligned on phone (`< 640px`) per Part 6.11 so 44px headlines over 3–4 lines read cleanly.
   - Spacing: 112px header-to-eyebrow desktop (56px phone), 20px eyebrow-to-H1, 24px H1-to-lead, 40px lead-to-CTAs, 16px CTA-to-note, 64px note-to-stage slot (48px phone).
2. Exact launch-safe copy (zero em dashes, zero AFTER BUILD claims):
   - Eyebrow (`--fs-eyebrow`, `--text-muted`): `For UGC, creator and TikTok Shop agencies`
   - H1 (`--fs-display`, `text-wrap: balance`, plain `--text`, max 2 lines at 1440): `Every Friday payout, backed by proof.`
   - Subhead (`--fs-lead`, `--text-2`, `max-width: 640px`, `text-wrap: pretty`): `Cadence Ops checks each clip, holds anyone not ready to be paid and hands you the Wise or Dots payout file. Keep Discord and Airtable.`
   - Primary CTA (48px pill button desktop, 52px full-width on `< 640px`, `--btn-bg` / `--btn-text`, `ArrowRight`): `Create agency workspace` -> `/signup`
   - Secondary CTA (48px pill button desktop, 52px full-width on `< 640px`, `1px solid var(--border-strong)`): `Book a 15-min walkthrough` -> existing mailto link
   - Note line (`--fs-small`, `--text-muted`): `Sample data loads in one click.`
3. Hero text renders immediately at `opacity: 1` on initial SSR paint (never hidden for fade-in).
4. Leave a clean container slot (`id="proof-stage-slot"`) 64px below the note for T30.

Acceptance
- [ ] Hero copy matches Part 8 word for word, zero em dashes, zero AFTER BUILD claims
- [ ] H1 is 88px at 1440px (wraps to 2 lines), 44px left-aligned on 390px phone
- [ ] Pill CTAs are 48px desktop / 52px full-width on phone, 12px gap
- [ ] Old phone card (`LandingHeroShowcase`) is no longer rendered in the hero
- [ ] Lighthouse mobile and desktop remain 100/100/100/100

Commit: feat(landing): proof-backed hero copy and layout
```

---

## T30. Static `ProofStage` Product Window in Hero

```text
TICKET T30: Static ProofStage HTML/CSS product window in hero

Goal: build the full-width, code-rendered Friday Close product stage right beneath the hero CTAs (Design Book Part 4 Concept A, incorporating codebase-verified accuracy fixes).

Files: new src/components/landing/ProofStage.tsx, new src/components/landing/ProofStage.module.css, src/app/page.tsx.

1. Outer wrapper:
   - Micro-label `Sample data` (12px, `--text-muted`) positioned 12px above the top-left edge of the stage.
   - Stage container: `width: min(1200px, 100% - 48px)` (phone `100% - 40px`), `border-radius: 20px`, `background: var(--bg-raised)` (`#111418`), `border: 1px solid var(--border)`, `box-shadow: 0 40px 120px -40px rgb(0 0 0 / 0.8)`.
   - Optional subtle neutral white ambient light behind the stage ONLY: `radial-gradient(50% 60% at 50% 40%, rgb(255 255 255 / 0.06), transparent)`. No colored glow, no phone frame, no browser traffic-light dots.

2. Desktop 3-column layout (`>= 1024px`):
   - **Left sidebar (220px, `border-right: 1px solid var(--border)`):** static non-interactive labels representing the real workspace: `Daily QA`, **`Friday close`** (active `--surface-2` pill, `--text`), `Watchlist`, `Spark codes`, `Roster`.
   - **Middle clip pane (320px–340px, `border-right: 1px solid var(--border)`):**
     - Renders `/demo/sample.webm` + `/demo/sample.mp4` with `poster="/demo/sample.jpg"`, `aspect-ratio: 9 / 16`, `object-fit: cover`, `border-radius: 12px`, `muted`, `playsInline`, `loop`, `preload="none"`, `aria-label="Silent sample clip of a creator showing a skincare product"`.
     - Below clip: `Serum hook, take 2` (14px weight 600 `--text`) and `@maya.ugc · Sample skincare campaign` (13px `--text-muted`).
   - **Right payout close pane (flex 1):**
     - Header row: `Week of Dec 7` (16px weight 600 `--text`) left, `Draft batch` (13px `--text-muted`) right.
     - 3-figure summary row (tabular-nums mono): `$2,140` (`Ready`), `$1,490` (`Held`), `1` (`Duplicate blocked this week`).
     - 6 crisp payout/pre-close rows (repo-accurate handles & statuses):
       1. `@maya.ugc · base video` | `Ready` (`--success` on `--success-soft`) | `QA approved · W-9 verified`
       2. `@devon.ugc · 2 videos` | `Held` (`--warning` on `--warning-soft`) | `Missing W-9. Stays out of the CSV`
       3. `@tessa.ugc · view milestone` | `Held` (`--warning` on `--warning-soft`) | `Hold for audit before bonus pays`
       4. `@kai.creates · post` | `Held` (`--warning` on `--warning-soft`) | `On watchlist · No live post link yet`
       5. `@lena.films · renamed.mp4` | `Blocked` (`--text-2` on `--surface-2`) | `Blocked at upload · Same SHA-256`
       6. `@ari.ugc · base video` | `Ready` (`--success` on `--success-soft`) | `QA approved · W-9 verified`
     - **Dedicated non-overlapping Proof Inspector footer bar** (at the bottom of the payout pane, `border-top: 1px solid var(--border)`, `background: var(--surface-2)`): shows the highlighted row's explanation clearly without overlapping any row (`Why held? No verified W-9 on file. Approved clips wait until it is.`). Default highlighted row in static/reduced-motion state: Row 2 (`@devon.ugc`, `background: var(--surface-2)`, `outline: 1px solid var(--border-strong)`).

3. Mobile & Tablet (`< 1024px`):
   - Hide sidebar and full clip pane; show the Payout Close pane cleanly with a compact 48px–64px poster thumbnail beside Row 1 (`@maya.ugc`) so the payout table starts high on a 390x844 iPhone screen (within the first 1.2 viewports) and each row stacks reason text cleanly underneath its creator handle + chip.

Acceptance
- [ ] ProofStage renders cleanly at 1440, 1024, 768, 390, and 320 with zero horizontal overflow
- [ ] `@maya.ugc` has no held lines (Row 3 uses `@tessa.ugc`), and Row 5 explicitly says `Blocked at upload · Same SHA-256`
- [ ] `Why held?` inspector bar sits cleanly without covering any row text
- [ ] `Sample data` label appears once above the stage; no per-row Sample chips
- [ ] Video uses `preload="none"` and crisp poster; LCP and Lighthouse remain 100

Commit: feat(landing): static proof stage in hero
```

---

## T31. Scroll-Linked `ProofStage` Motion & `?record=1` Mode Support

```text
TICKET T31: Scroll-linked ProofStage choreography, clip-in-view playback and ?record=1 mode

Goal: bring ProofStage to life on desktop with Apple/Raycast-style scroll flattening and 3-step proof highlighting (Design Book Part 4 & 5.4), while keeping hero copy instant on first paint and preserving `?record=1` launch-video mode.

Files: src/components/landing/ProofStage.tsx, src/components/landing/ProofStage.module.css, src/components/landing/useRecordingMode.ts.

1. Hero text stays immediately visible (`opacity: 1`) on initial SSR paint (do NOT fade hero H1/CTAs from 0).
2. Desktop scroll choreography (`min-width: 1024px` AND `prefers-reduced-motion: no-preference` AND not `?record=1`):
   - Outer scroll track height `180vh`, inner stage wrapper `position: sticky; top: 88px; perspective: 1200px`.
   - Use `useScroll({ target, offset: ["start start", "end end"] })` + `useTransform` (clamped, NO `useSpring`).
   - `progress 0.00 -> 0.30`: `rotateX: 14deg -> 0deg`, `scale: 0.92 -> 1`, `y: 40px -> 0px`, `opacity: 0.6 -> 1`.
   - `progress 0.30 -> 0.55`: highlight Row 2 (`@devon.ugc`, Missing W-9) + inspector bar swaps (`240ms`, `EASE_IN_OUT`) to: `"Why held? No verified W-9 on file. Approved clips wait until it is."`
   - `progress 0.55 -> 0.80`: highlight Row 3 (`@tessa.ugc`, View milestone) + inspector bar swaps to: `"View milestone bonuses wait for an audit."`
   - `progress 0.80 -> 1.00`: highlight the 3-number Ready/Held/Blocked summary + inspector bar swaps to: `"Ready lines export as one Wise or Dots CSV row per creator."`
3. Clip playback inside the middle pane:
   - Use `IntersectionObserver` (threshold 0.4) to play muted looped `/demo/sample` only while visible and `reducedMotion === false`; pause immediately when scrolled out of view.
4. Phone/tablet (`< 1024px`):
   - No sticky track, no 3D tilt. Stage enters with one clean `600ms` fade-up (`Reveal`) and allows tapping rows 2, 3, or the summary to inspect the 3 reasons.
5. `prefers-reduced-motion: reduce`:
   - Flat, static, Row 2 highlighted, inspector bar visible, poster shown with no autoplay.
6. Preserve `?record=1` and `?record=1&safe=1` (`useRecordingMode.ts`):
   - When `?record=1` is present, flatten the stage deterministically and script the 3 proof states on a clean repeatable 8-second loop (0s flat + clip plays -> 1.5s Row 2 Missing W-9 -> 4.0s Row 3 Audit Hold -> 6.2s Summary Ready CSV -> 8.0s loop), hiding scrollbars and drawing 16:9 / 9:16 safe-area guides only when `safe=1`.

Acceptance
- [ ] At 1440px, stage tilts gently on load and flattens smoothly on scroll, stepping cleanly through all 3 proof callouts at 60fps
- [ ] Zero `opacity: 0` delay on Hero H1/lead/CTAs; Lighthouse mobile and desktop remain 100/100/100/100, CLS 0
- [ ] At 390px and with `prefers-reduced-motion: reduce`, stage is flat, static, and shows no tilt/sticky scroll trap
- [ ] `?record=1` and `?record=1&safe=1` run deterministically without error

Commit: feat(landing): scroll-linked proof stage
```

---

## T32. Works-With Line & Centered Statement Section ("Every line has a reason.")

```text
TICKET T32: Quiet Works-with line and Apple-style centered Statement section

Goal: break the repetitive left-aligned rhythm with a quiet hairline-free integrations line and a bold, centered full-bleed Statement band (Design Book Part 6.3 & 6.4).

Files: new src/components/landing/Statement.tsx, new src/components/landing/Statement.module.css, src/app/page.tsx, src/app/landing.module.css.

1. Works-with line (48px below ProofStage, remove top and bottom hairlines):
   - One centered row: `Works with Cloudflare R2, Discord, Airtable, Wise and Dots` (`14px`, `--text-muted`), paired cleanly with the 5 monochrome `IntegrationMark` SVGs (`20px`, 60% opacity, `gap: 24px`, wrapping cleanly on 390px).
2. Statement section (full-bleed `background: var(--bg-raised)` `#111418`, `padding-block: 200px` desktop / `120px` phone, centered):
   - Eyebrow: `Why agencies switch`
   - Statement headline (`--fs-statement`, 72px desktop / 40px phone): `Every line has a reason.`
   - Lead (`--fs-lead`, `max-width: 640px`, margin-inline auto): `Before anyone is paid, Cadence Ops checks the clip, the post and the paperwork. You see the result on every line.`
   - 3-column fact grid (`margin-top: 64px`, `max-width: var(--w-content)`, stacked on `< 768px`, no cards, no invented numbers):
     1. `Duplicate files blocked` / `Each upload gets a SHA-256 fingerprint. The same file under a new name is rejected.`
     2. `No W-9, no payout line` / `A creator without a verified W-9 stays out of the CSV for the whole batch.`
     3. `One file for Wise or Dots` / `One CSV row per eligible creator. Cadence never moves money.`

Acceptance
- [ ] Works-with line sits 48px below ProofStage with no hairline borders
- [ ] Statement section renders on `#111418` full-bleed band with 72px centered headline and 3 proof columns
- [ ] Exact copy, zero em dashes, zero invented stats
- [ ] Stacks cleanly at 768px and 390px with zero overflow

Commit: feat(landing): statement section and works-with line
```

---

## T33. Sticky Scroll `How it works` Story

```text
TICKET T33: Sticky scroll How it works story (Collect, Review, Close Friday)

Goal: upgrade `#how` from 3 static text columns into an Air/Linear-style sticky 2-column workflow story where the active step lights up and swaps a large product frame on scroll (Design Book Part 6.5).

Files: src/components/landing/HowItWorks.tsx, src/components/landing/HowItWorks.module.css, src/app/page.tsx.

1. Section header (`id="how"`, `scroll-margin-top: 88px`):
   - Eyebrow: `How it works`
   - H2 (`--fs-h2`): `From upload to payout file in three steps`
   - Lead: `Follow one clip from the creator's phone to Friday's CSV.`
2. Desktop layout (`>= 1024px`, `prefers-reduced-motion: no-preference`):
   - 2 columns: Left (`5/12`) sticky at `top: 120px` with 3 stacked steps (`01 Collect`, `02 Review`, `03 Close Friday`) and a vertical `2px` progress rail on the left edge filling smoothly with scroll. Active step text is `--text`; inactive steps are `--text-muted` at `0.5` opacity. Clicking any step also jumps/selects cleanly.
   - Right (`7/12`): one large product frame (`background: var(--bg-raised)`, `border: 1px solid var(--border)`, `border-radius: 16px`, extending cleanly toward the right edge without causing horizontal page overflow via `overflow-x: clip` on the section) that crossfades (`240ms`, `EASE_IN_OUT`) across 3 step visuals:
     - **Step 01 Collect:** Agency intake link bar + compact filmstrip of 4 sample clip thumbnails arriving, with one badged `Duplicate blocked` (`SHA-256`).
     - **Step 02 Review:** Interactive clip review frame (reusing `SamplePlayer` / `0:01 Hook` cue + `Approve` / `Request fix` controls in context) showing a `"Posted to Discord"` green check on approval.
     - **Step 03 Close Friday:** Batch summary (`Ready` / `Held`) + `Wise.csv` and `Dots.csv` export chips.
   - Keep scroll length crisp (~`240vh`–`280vh` total so each step feels responsive without excessive dead scrolling).
   - Closing note below steps: `Cadence never moves money. You send payments in Wise or Dots.`
3. Tablet/phone (`< 1024px`) and `prefers-reduced-motion: reduce`:
   - No sticky pinning. Stack the 3 steps vertically, each paired directly with its own crisp visual frame.

Acceptance
- [ ] Desktop scroll smoothly highlights steps 01 -> 02 -> 03 and swaps the right-hand product visual (`240ms`)
- [ ] Zero horizontal page scroll at 1440, 1024, 768, 390, 320 (even with bleeding right frame)
- [ ] Step 02 preserves interactive Approve / Request fix preview cleanly
- [ ] Phone and reduced-motion stack cleanly with zero sticky trap

Commit: feat(landing): sticky how it works story
```

---

## T34. Tiered Feature Hierarchy & Mobile "Get to know" Scroller

```text
TICKET T34: Feature hierarchy (1 flagship + 2 core + 5 compact) and mobile card gallery

Goal: replace the 8 near-equal bento cards with clear visual importance so Friday Payout Close leads, W-9 & Duplicate Guard follow, and the remaining 5 capabilities read cleanly without visual fatigue (Design Book Part 6.6).

Files: src/components/landing/Features.tsx, src/components/landing/Features.module.css, src/components/landing/diagrams/*.tsx, src/app/page.tsx.

1. Header (`id="features"`, `scroll-margin-top: 88px`):
   - Eyebrow: `What's built`
   - H2 (`--fs-h2`): `Everything between the upload and the payout`
2. Tiered layout (`max-width: var(--w-wide)` 1200px):
   - **Row 1 (Full width, 2-column flagship card):** **Friday Payout Close** — left column: H3 (`24px`), benefit (`17px`), proof line (`15px`); right column: large, readable `BatchToCsv` visual (`~360px–420px` tall on desktop, crisp mono lines).
   - **Row 2 (2 equal cards, 50% / 50% on `>= 768px`, `~320px–360px` visual):**
     - **Private archive and duplicate block** (`DuplicateBlock` diagram)
     - **W-9 gate** (`W9Hold` diagram)
   - **Row 3 (The other 5 built capabilities):**
     - `Daily QA with Discord and Airtable sync`
     - `Spark code expiry radar`
     - `Watchlist and view milestone holds`
     - `Client retainer margin`
     - `Realtime creator portal`
     - **Desktop (`>= 1024px`):** Clean 5-column (or 3+2 balanced) hairline-divided strip with 20px `lucide-react` icon, 17px title, and one 15px description line (no heavy card boxes, no tiny unreadable diagrams).
     - **Phone (`< 768px`):** Apple-style horizontal scroll-snap `"Get to know"` gallery (`85%` card width, `scroll-snap-type: x mandatory`, crisp dot pagination indicators with `44px` tap area / accessible labels).
3. Remove ALL per-card `"Sample"` corner chips; add ONE quiet centered line beneath the section (`14px`, `--text-muted`): `Product visuals use sample data.`
4. Keep the trust line: `Each agency's data is separated with row level security. Accounts need a confirmed email.`
5. Card hover (`hover: hover` devices only): border transitions `--border` -> `--border-strong` and inner diagram shifts `translateY(-2px)` (`240ms`), no scale on whole cards.

Acceptance
- [ ] All 8 real built features remain present with accurate, launch-safe copy
- [ ] Clear 3-tier hierarchy (1 flagship + 2 core + 5 compact) with zero per-card "Sample" chip clutter
- [ ] Mobile `< 768px` horizontal scroll-snap gallery works smoothly with dot indicators and zero page-level horizontal overflow
- [ ] Lighthouse remains 100/100/100/100

Commit: feat(landing): feature hierarchy and mobile gallery
```

---

## T35. Visual Before vs. After (Chaos Cluster vs. Clean Ledger)

```text
TICKET T35: Visual Before vs. After moved after Features

Goal: move Before/After below Features and turn the plain 5x2 text table into immediate visual contrast: messy rotated "Today" chips on the left vs. an aligned green-ticked "With Cadence Ops" panel on the right, with a mobile toggle using `Swap.tsx` (Design Book Part 6.7).

Files: src/components/landing/BeforeAfter.tsx, src/components/landing/BeforeAfter.module.css, src/app/page.tsx.

1. Placement: directly after `#features`, before `#faq`.
2. Header: Eyebrow `Why agencies switch`, H2 `Friday should not depend on a spreadsheet`.
3. Desktop (`>= 768px`, `max-width: var(--w-wide)` 1200px, 2 side-by-side panels, 24px gap):
   - **Left panel (`Today`):** on `--bg` (`#0B0D10`) with subtle dashed or muted container edge; the 5 existing `Today` pains styled as slightly scattered, subtly rotated (`-2deg` to `2deg`, 0deg under `prefers-reduced-motion`) chips in `--surface` with `--text-2` copy.
   - **Right panel (`With Cadence Ops`):** clean `--surface` (`#161B22`) card with `1px solid var(--border)` and the 5 corresponding `With Cadence Ops` lines cleanly aligned vertically with `--success` check icons and `--text` copy.
4. Phone (`< 768px`):
   - Render a clean 2-option segmented toggle (`Today` | `With Cadence Ops`, 44px tall) that crossfades (`240ms` via `Swap.tsx`) between the two panels so mobile visitors don't scroll through 10 repetitive blocks.

Acceptance
- [ ] Moved cleanly after Features
- [ ] Desktop shows obvious visual contrast (scattered Today chips vs aligned Cadence Ops panel) with zero overlapping or unreadable text
- [ ] Phone segmented toggle switches cleanly with `Swap.tsx` and honors reduced motion
- [ ] Zero em dashes; all 5 real pain/solution pairs intact

Commit: feat(landing): visual before and after
```

---

## T36. Two-Column Sticky FAQ & Centered Final CTA with Proof Stage Reprise

```text
TICKET T36: Two-column sticky FAQ and centered Final CTA with masked ProofStage reprise

Goal: upgrade the FAQ to a balanced 2-column desktop layout and elevate the Final CTA into a centered Apple-style statement moment with the top edge of ProofStage fading cleanly below the buttons (Design Book Part 6.8 & 6.9).

Files: src/components/landing/Faq.tsx, src/components/landing/Faq.module.css, src/app/page.tsx, src/app/landing.module.css.

1. FAQ (`id="faq"`, `scroll-margin-top: 88px`):
   - Desktop (`>= 1024px`): 2 columns — left `4/12` sticky (`top: 120px`) eyebrow `FAQ` + H2 `Questions agency founders ask`; right `8/12` accordion.
   - Keep native `<details>/<summary>` and single-source-of-truth `FAQPage` JSON-LD! Question text `19px` weight 500 `--text`, answer `17px` `--text-2`, row padding `24px 0`, chevron rotates `180deg` in `240ms`.
   - Phone (`< 1024px`): single column.
2. Final CTA:
   - Centered, `padding-top: 200px` (`120px` phone), `padding-bottom: 160px` (`96px` phone), `border-top: 1px solid var(--border)`.
   - Statement H2 (`--fs-statement`, 72px desktop / 40px phone): `Run your next Friday close in Cadence Ops`
   - Lead (`--fs-lead`, `max-width: 600px`): `Set up your workspace, load the sample data and walk one clip from upload to CSV.`
   - Same 2 pill CTAs as the hero (`Create agency workspace` + `Book a 15-min walkthrough`).
   - Below the buttons (`margin-top: 64px`, `aria-hidden="true"`): a non-interactive top `160px` crop reprise of the `ProofStage` header & first two rows, fading smoothly into `--bg` via `mask-image: linear-gradient(to bottom, #000 15%, transparent 100%)` (and `-webkit-mask-image`).

Acceptance
- [ ] FAQ renders 2-column sticky on desktop and single-column on phone, with `FAQPage` JSON-LD still matching visible answers 100%
- [ ] Final CTA uses 72px centered statement typography and masks the ProofStage reprise cleanly with zero clipping or overflow
- [ ] Keyboard navigation and 44px tap targets pass across FAQ summaries and CTAs

Commit: feat(landing): faq layout and final cta
```

---

## T37. Grouped Footer

```text
TICKET T37: Grouped footer links (Product, Creators, Account)

Goal: organize the footer cleanly into scannable link groups per Design Book Part 6.10, omitting Privacy/Terms links until Pack 2 T24 creates those routes.

Files: src/app/page.tsx, src/app/landing.module.css.

1. Two-row or clean multi-column footer (`border-top: 1px solid var(--border)`, `padding-block: 64px` desktop / `48px` phone):
   - Brand column: Cadence Ops logo + wordmark. Omit the "Built by" line unless Jay explicitly confirms the name.
   - Link groups (`14px`, `--text-muted`, hover `--text` `140ms`, 44px touch height on mobile):
     - **Product:** `How it works` (`#how`), `Features` (`#features`), `FAQ` (`#faq`)
     - **Creators:** `Submit a clip` (`/submit`), `Creator portal` (`/portal`)
     - **Account:** `Sign in` (`/login`), `Create workspace` (`/signup`)
   - Leave a clear comment noting `Legal: Privacy (/privacy), Terms (/terms)` will be added in Pack 2 `T24` once those pages exist (never ship dead 404 footer links).

Acceptance
- [ ] All footer links resolve (zero 404 links)
- [ ] Clean alignment at 1440, 1024, 768, and 390px with >= 44px touch targets on mobile
- [ ] Footer links use exact hover contrast and zero em dashes

Commit: feat(landing): footer link groups
```

---

## T38. Mobile, WebKit Safari & Real-Video Final QA Pass

```text
TICKET T38: Mobile (320px–430px), WebKit Safari and video playback polish pass

Goal: verify and harden every landing detail across real narrow widths (`320px`, `375px`, `390px`, `430px`), iPhone Safari safe areas, reduced motion, and video codec compatibility (Design Book Part 6.11 & Part 10).

Files: only landing CSS/component files needed to fix discovered issues.

1. Test all widths (`320px`, `375px`, `390px` WebKit iPhone 15 Pro, `430px`, `768px`, `1024px`, `1440px`):
   - Zero horizontal scroll (`scrollWidth === innerWidth`) at every width including `320px`.
   - Hero left-aligned on `< 640px`, 52px full-width pill CTAs, ProofStage payout pane starts within the first 1.2 screens on `390x844`.
   - Header and full-height menu sheet respect `env(safe-area-inset-*)`.
   - All tap targets >= 44x44px.
2. Video codec & Safari fallback check:
   - Inspect `/demo/sample.mp4` (`ffprobe`) to verify H.264 baseline/main/high `yuv420p` + `+faststart` so iOS Safari plays smoothly without showing "Playback unavailable".
   - If the video fails to decode in any browser or headless WebKit, fall back silently to `/demo/sample.jpg` poster instead of displaying an alarming `"Playback unavailable. Try again."` error banner inside the ProofStage!
3. Run final Lighthouse mobile + desktop checks (`100/100/100/100`, CLS `0`, mobile LCP `< 1.5s`), `npm test` (78+), and `npm run build`.
4. Update `HANDOFF-OPTION-1-LIVE.md` with final T26–T38 summary and verified scores.

Acceptance
- [ ] Zero horizontal overflow from 320px through 1440px
- [ ] Poster fallback never displays an error text banner in headless WebKit or Safari
- [ ] H.264 `yuv420p` + `faststart` verified on `public/demo/sample.mp4`
- [ ] Lighthouse 100/100/100/100 on desktop and mobile, CLS 0, 78/78 tests passing

Commit: fix(landing): mobile and safari polish
```

---

## AFTER BUILD (Do NOT Add to Landing Copy Until Shipped)
- **`A1` Bring your own intake:** CSV import, Drive folder import, or TikTok link intake -> unlocks `"Keep the upload tool you have."`
- **`A2` Client workspaces & read-only client proof link:** Brand-scoped client portal -> unlocks `"keeps every client separate"` and `"read-only proof link"`.
