# Cadence Ops landing page: Codex ticket pack

Repo: jayy8800/creator-ops-control-plane, branch main, starting commit 9c49660
Live: https://creator-ops-control-plane.vercel.app/
Audit date: Dec 14, 2026 (Toronto time). Written by Finley for Jay.

---

## How to work with Codex like a dev team (read this first, Jay)

The page looks "vibe coded" because Codex got one big "make it premium" ask and had to guess. Real teams never do that. They do this:

1. **Spec first.** Every ticket says exactly what to build: colors as hex codes, sizes in px, copy word for word, motion in milliseconds. Codex doesn't guess, so the result doesn't look generic.
2. **One ticket = one commit.** Small changes are easy to check and easy to undo. Never paste two tickets at once.
3. **Acceptance criteria.** Each ticket ends with a checklist. The ticket is done only when every box is true.
4. **Screenshots at 4 widths.** 1440 (laptop), 1024 (small laptop), 768 (tablet) and 390 (phone). You look at them before saying "go" to the next ticket.
5. **Tests and build stay green.** \`npm test && npm run build\` must pass every time. Lighthouse scores are 100 today and must stay 100.
6. **No new packages without asking.** \`motion\`, \`lucide-react\` and \`sonner\` are already installed. Anything else, Codex has to ask you first.
7. **Stop after each ticket.** Codex reports what changed, shows screenshots, and waits for you to say "go".

**How to paste a ticket:** copy the TICKET HEADER below, then paste ONE ticket under it, then send. Start with T0, then T1, and keep going in order.

**The order matters:** tokens and type come first (T1, T2), because every later section is built from them. If you change colors after building sections, everything has to be redone.

---

## TICKET HEADER (paste this above every ticket)

\`\`\`text
You are working in jayy8800/creator-ops-control-plane on main. Work like a senior product engineer on a design-led team.

BEFORE YOU START
1. Read AGENTS.md, HANDOFF-OPTION-1-LIVE.md and STACK_DECISIONS.md. Run git log --oneline -5.
2. Read the landing files: src/app/page.tsx, src/app/landing.module.css, src/components/LandingHeroShowcase.tsx (+ .module.css), src/components/SamplePlayer.tsx (+ .module.css), src/components/LandingMenu.tsx, src/components/Ui.tsx, src/components/ui.module.css, src/app/layout.tsx, src/app/globals.css.
3. If a ticket says "tokens", use the CSS variables defined in T1 inside .page in src/app/landing.module.css. Never hardcode a hex value in a component.

GUARDRAILS (hard rules)
- UI layer only: the landing page (/) and its components. Do not edit src/app/api/**, src/app/app/actions.ts, src/app/app/roster-actions.ts, src/lib/** (except reading src/lib/demo-data.ts), src/middleware.ts, supabase/**, auth code, RLS, R2 presign or video auth (/api/videos/[id]), the SHA-256 duplicate logic, the 004/005 payout logic or the CSV export.
- Do not change /app, /portal, /submit, /login or /signup unless the ticket says so.
- Do not add npm packages. motion, lucide-react and sonner are installed. If you think you need something else, stop and ask.
- Copy rules: use the exact copy in the ticket. No em dashes. No fake stats, testimonials, logos of customers or pricing. No words like unlock, supercharge, seamless, game-changer, revolutionize, effortless, elevate, empower, cutting-edge, next-level.
- Motion: import from "motion/react". Animate transform and opacity only. Respect prefers-reduced-motion (MotionConfig reducedMotion="user" plus useReducedMotion for custom logic).
- Accessibility: keyboard reachable, visible focus ring, tap targets at least 44x44 px, text contrast AA or better.
- Keep Lighthouse at 100 for performance, accessibility, best practices and SEO.

DEFINITION OF DONE (every ticket)
1. npm test && npm run build both pass (all existing tests, currently 78+).
2. Screenshots of / at 1440x900, 1024x768, 768x1024 and 390x844, above the fold and full page, using the screenshot steps in T0. Save to screenshots-landing/<ticket>/ (do not commit them).
3. Every acceptance checkbox in the ticket is true. List them back with a yes or no.
4. Add a short entry to HANDOFF-OPTION-1-LIVE.md: what changed, files touched, verification results.
5. Commit to main with the ticket's commit message. Do not push to other branches.
6. STOP. Show me the screenshots and the checklist and wait for me to say "go".
\`\`\`

---

## T0. Screenshot setup (no code changes to the app)

**Goal:** a repeatable way to take the 4-width screenshots without adding packages.

\`\`\`text
TICKET T0: Screenshot workflow

Goal: be able to screenshot the landing page at 4 widths on every ticket, without adding any npm package to the repo.

Steps
1. Run once: npx -y playwright@latest install chromium
2. Build and start locally: npm run build && npm run start (port 3000).
3. For each width, run:
   npx -y playwright@latest screenshot --viewport-size=1440,900 http://localhost:3000/ screenshots-landing/T0/fold-1440.png
   npx -y playwright@latest screenshot --viewport-size=1440,900 --full-page http://localhost:3000/ screenshots-landing/T0/full-1440.png
   Repeat for 1024,768 / 768,1024 / 390,844.
4. Add screenshots-landing/ to .gitignore.
5. Write these exact commands into a new section "Landing screenshots" in AGENTS.md so every future session uses them.

Acceptance
- [ ] 8 PNGs exist in screenshots-landing/T0/
- [ ] package.json and package-lock.json are unchanged
- [ ] .gitignore has screenshots-landing/
- [ ] AGENTS.md has the "Landing screenshots" section

Commit: chore(landing): add screenshot workflow for landing tickets
\`\`\`

---

## T1. Design tokens and color direction

**Goal:** one clean set of colors on the dark base. Jay picks (a), (b) or (c). Default is (a).

\`\`\`text
TICKET T1: Landing design tokens and color swap

COLOR_DIRECTION = a     <- Jay: change to b or c if you prefer. Default a.

Goal: replace the neon mint accent with a calmer, high-trust system. Mint stops being "the brand color" and green only means a good status (approved, eligible, paid).

Files: src/app/landing.module.css (.page block), src/components/ui.module.css (button + pill variants used on the landing), src/components/LandingHeroShowcase.module.css, src/components/SamplePlayer.module.css.

Replace the variables in .page with the set for COLOR_DIRECTION. Keep the variable names below; rename old ones (--accent, --accent-hover, --on-accent, --ok-soft, --warn-soft, --success-label, --warning-label) to the new names everywhere in the landing CSS modules.

Shared base (all directions)
  --bg: #0B0D10;  --surface: #161B22;  --surface-2: #1C222B;

Direction a: crisp white primary (Linear / Vercel feel)  [DEFAULT]
  --border: #262D37;  --border-control: #5E6875;
  --text: #EDEFF2;  --text-2: #A8B1BD;  --text-muted: #808A97;
  --btn-bg: #F2F4F7;  --btn-text: #0B0D10;  --btn-hover: #FFFFFF;
  --focus: #9CC2FF;
  --success: #4CC38A;  --warning: #E5A93B;  --danger: #F07171;

Direction b: luminous indigo (Mercury / Stripe feel)
  --border: #272E3D;  --border-control: #5F6884;
  --text: #ECEEF5;  --text-2: #AAB1C4;  --text-muted: #808AA0;
  --btn-bg: #8E95FF;  --btn-text: #0B0D10;  --btn-hover: #A8AEFF;
  --focus: #A8AEFF;
  --success: #4CC38A;  --warning: #E8B04A;  --danger: #F27C7C;

Direction c: warm champagne (fintech)
  --border: #2B2924;  --border-control: #6E675C;
  --text: #F2EEE6;  --text-2: #B5AEA2;  --text-muted: #8C857A;
  --btn-bg: #E6C88A;  --btn-text: #14110A;  --btn-hover: #F0D7A3;
  --focus: #E6C88A;
  --success: #5BC08F;  --warning: #F29B5C;  --danger: #F07A6E;

Soft status fills (all directions): use color-mix, e.g.
  --success-soft: color-mix(in srgb, var(--success) 14%, var(--surface));
  --warning-soft: color-mix(in srgb, var(--warning) 14%, var(--surface));

Rules
- Primary button: background var(--btn-bg), text var(--btn-text), hover var(--btn-hover), radius 10px, height 44px (48px in hero), font 15px/600.
- Secondary button: transparent background, 1px var(--border-control) border, text var(--text). Hover: background var(--surface-2).
- Focus ring everywhere on the landing: outline 2px solid var(--focus), offset 3px.
- --success is ONLY for status (Approved, Eligible, check icons). Never for headline words, decoration, tabs or the logo.
- Remove the green colored span in the h1 (it becomes plain text in T3, but drop its color now).
- --text-muted only on text 14px and larger.
- Selection color: background var(--btn-bg), text var(--btn-text).
- Stop the white flash on overscroll: add to landing.module.css
    :global(html):has(.page), :global(body):has(.page) { background: var(--bg, #0B0D10); }
  (the root layout body is white for the app; the landing must stay dark).

Contrast (computed with the WCAG 2.x formula, for reference)
  a: text on bg 16.89, text-2 on surface 7.98, muted on surface 4.94, button label 17.66, focus ring vs bg 10.72
  b: text on bg 16.78, text-2 on surface 8.07, muted on surface 4.99, button label 7.31, focus ring vs bg 9.42
  c: text on bg 16.81, text-2 on surface 7.86, muted on surface 4.74, button label 11.66, focus ring vs bg 12.04
  Input borders (--border-control) on surface: a 3.06, b 3.13, c 3.10 (all pass 3:1 for controls).
  Decorative --border is about 1.2 to 1.3:1 on purpose. Never use it as the only edge of an input or button.

Acceptance
- [ ] No hex color literals left in the landing CSS modules except inside the .page token block
- [ ] grep -rn "3ddc97\|3DDC97\|64e5ad" src/app/landing.module.css src/components/Landing* src/components/SamplePlayer* returns nothing
- [ ] Green appears only on status chips and check icons in the screenshots
- [ ] Primary buttons use --btn-bg and pass contrast
- [ ] No white band when overscrolling at the top or bottom on mobile Safari (check the 390 full-page screenshot edges)
- [ ] /app, /portal, /submit, /login, /signup look exactly the same as before (spot-check screenshots)

Commit: style(landing): adopt <a|b|c> color tokens and limit green to status
\`\`\`

---

## T2. Type scale and spacing rhythm

**Goal:** fewer font sizes, a steady 8 px rhythm, more air between sections. Today the page uses 12 different font sizes at 1440.

\`\`\`text
TICKET T2: Type scale and spacing rhythm

Goal: replace ad-hoc sizes with a fixed scale so the page reads like one system.

Files: src/app/landing.module.css, src/components/LandingHeroShowcase.module.css, src/components/SamplePlayer.module.css, src/app/page.tsx (font import only).

Fonts
- Use Geist (already loaded in src/app/layout.tsx as --font-geist-sans) for everything.
- Use ONE mono font. Remove the Geist_Mono import in src/app/page.tsx and use the existing JetBrains Mono variable (--font-jetbrains-mono) for --mono. Mono is only for timecodes, file names, hashes and money in tables.

Add these tokens to .page and use only them:
  --fs-display: clamp(40px, 5.2vw, 72px);  line-height 1.02; letter-spacing -0.035em; weight 600
  --fs-h2: clamp(30px, 3.4vw, 44px);       line-height 1.1;  letter-spacing -0.03em;  weight 600
  --fs-h3: 20px;                           line-height 1.3;  letter-spacing -0.015em; weight 600
  --fs-lead: clamp(17px, 1.3vw, 19px);     line-height 1.55; weight 400; color var(--text-2)
  --fs-body: 15px;                         line-height 1.6
  --fs-small: 13px;                        line-height 1.5
  --fs-mono: 12.5px;                       line-height 1.4; font-feature-settings "tnum"
  (7 sizes total. No other font-size values in landing CSS.)

Spacing (8 px grid only: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128)
  --section-y: clamp(72px, 9vw, 128px);  section top and bottom padding
  --stack-sm: 8px; --stack-md: 16px; --stack-lg: 32px; --stack-xl: 48px
  Container: width min(1120px, 100% - 48px); at <=630px: 100% - 32px.
  Max text width: headings 20ch, lead paragraphs 56ch, body 64ch.

Section header pattern (use for every section from now on)
  small eyebrow (--fs-small, --text-muted, weight 500, no lines or dashes around it)
  h2 (--fs-h2, --text)
  optional lead (--fs-lead), 16px below the h2
  content starts 48px below the header

Remove decoration
- Remove the ::before/::after dash lines around .audience.
- Remove the dotted radial-gradient background in .visual.
- Max 2 border radii on the page: 10px (controls, chips) and 16px (cards). Remove 12px and 18px.
- Remove box-shadows on small chips (.file, .checks, .exports span). Keep one shadow only, on the hero video card (T4).

Acceptance
- [ ] Only the 7 font sizes above appear in landing CSS (grep font-size)
- [ ] Only one mono font is loaded on / (check the network tab or build output)
- [ ] No dotted grid backgrounds, no dash lines around the eyebrow
- [ ] All paddings and gaps are values from the 8 px list
- [ ] Screenshots at 4 widths show consistent gaps between sections

Commit: style(landing): introduce type scale, single mono font and 8px spacing rhythm
\`\`\`

---

## T3. Nav and hero layout

**Goal:** a left-aligned, two-column hero that says the outcome, with one clear primary action. Replaces the centered template look.

\`\`\`text
TICKET T3: Nav and hero layout

Files: src/app/page.tsx, src/app/landing.module.css, src/components/LandingMenu.tsx.

Nav (height 64px, background var(--bg) at 85% with backdrop-filter: blur(12px), 1px var(--border) bottom border that appears only after scrolling 8px; use a tiny client component or CSS scroll-driven animation if supported, otherwise always show the border)
- Left: logo + "Cadence Ops".
- Center (>=1024px): links "How it works" (#how), "Features" (#features), "FAQ" (#faq).
- Right: "Sign in" (text link) and a primary button "Create workspace" linking to /signup.
- Remove the "Open workspace" header button (a visitor without an account gets bounced to login).
- Mobile menu (LandingMenu.tsx): same links + "Create workspace", "Submit a clip", "Creator portal". Keep the Escape and blur behavior.

Hero (>=1024px: two columns, 1fr text / auto card, gap 64px, align center, padding-top 96px, padding-bottom 96px; <1024px: one column, card below text)
- Eyebrow: For UGC, creator and TikTok Shop agencies
- H1 (plain text, no colored word): Review every clip. Pay the right creators on Friday.
- Lead: One private place for creator uploads, clip review and the Friday payout close. Keep Discord and Airtable. Export a Wise or Dots CSV when you are ready to pay.
- Primary CTA: Create agency workspace  (/signup, with ArrowRight icon)
- Secondary CTA: Book a 15-min walkthrough  (keep the current mailto link for now; a TODO comment: replace with scheduling URL when Jay has one)
- Under the CTAs, one line in --fs-small --text-muted: Free to set up. Sample data loads in one click.
  (Confirmed by Jay: agency signup is free right now, and loadSampleData exists in src/app/app/actions.ts.)
- Remove: "Try the demo" link, "Built by Jay Singh" byline (it moves to the footer as "Built by Jay Singh").
- Right column: placeholder slot for the 9:16 card (T4). For now render the existing SamplePlayer only (not the whole LandingHeroShowcase box), max width 320px.
- Text is left aligned at all widths.

Acceptance
- [ ] H1 has no colored word and wraps to 2 lines at 1440 and 3 to 4 lines at 390
- [ ] At 1440x900 the H1, lead, both CTAs and the top of the video card are visible without scrolling
- [ ] At 390x844 the H1, lead and primary CTA are visible without scrolling
- [ ] Header has exactly one filled button
- [ ] Nav links scroll to #how, #features, #faq (sections come in later tickets; anchors may point at placeholders until then)

Commit: feat(landing): left-aligned outcome hero and simplified nav
\`\`\`

---

## T4. 9:16 review card hero player

**Goal:** replace the box-in-a-box "Interactive sample" panel with one self-contained 9:16 review card (Frame.io-style review chrome, made vertical). See the design board's "How to show a creator video in the hero".

\`\`\`text
TICKET T4: 9:16 review card in the hero

Files: src/components/SamplePlayer.tsx, src/components/SamplePlayer.module.css, src/components/LandingHeroShowcase.tsx (+ .module.css), src/app/page.tsx, public/demo/ (new clip files Jay provides).

Video asset
- Replace the coffee stock clip (/demo/morning.mp4) with a real, authentic vertical 9:16 UGC / skincare / app-creator clip at public/demo/sample.mp4, public/demo/sample.webm and public/demo/sample.jpg (poster). Use your own tools/skills to source or craft the sharpest commercial-safe vertical UGC clip (or download and optimize Mixkit's skincare clip 51185-720.mp4 from Appendix A using the ffmpeg commands there, keeping MP4 under 2 MB).
- <video muted playsInline loop preload="none" poster="/demo/sample.jpg"> with <source type="video/webm"> first, then mp4.
- Autoplay only when 50% of the card is visible and reduced motion is off (IntersectionObserver, pause when it leaves view). With reduced motion: show the poster and a play button, no autoplay.

Card layout (desktop width 300px, tablet 280px, phone min(78vw, 300px); aspect-ratio 9 / 16)
- Outer radius 28px, 6px bezel in var(--surface-2), video area radius 22px, 1px var(--border) outline.
- One shadow: 0 40px 80px -32px rgb(0 0 0 / 0.7). No glow, no colored ring.
- Overlays inside the card (all 12px from the edges):
  top left: status chip "Needs review" / "Approved" / "Fix requested" (neutral / --success / --warning tones, --fs-small, radius 10px)
  top right: chip "Sample" (always visible)
  bottom: timestamped comment (above scrub bar), scrub bar 4px high with 2 flag markers (10px dots in --warning at the cue times), then a row with play/pause and timecode in mono
- Below the card (outside, 16px gap): two buttons side by side, same width: "Approve" (primary) and "Request fix" (secondary), plus a tiny "Reset" text button under them.
- Card border turns var(--success) on Approved and var(--warning) on Fix requested.

Sample copy (labelled as sample, matches the new clip)
- Title above buttons: Serum hook, take 2   Meta line: Sample skincare campaign
- Cues: 0:01 Hook  ("Check the first second" / "Hook cleared" / "Show the product sooner")
        0:06 Disclosure ("Check the #ad timing" / "Disclosure reviewed" / "Add a clear #ad disclosure")
  If the clip is still morning.mp4, keep the current cue times (2 and 14) and current comments.
- aria-label on video: Silent sample clip of a creator showing a skincare product

Remove
- The "Interactive sample" header bar, the 3 tabs (Review / Friday payouts / Creator portal) and the hint footer. The payout and portal states move into the Features section (T7) as small static diagrams.
- Keep the existing state logic and keyboard support for the cue buttons.

Acceptance
- [ ] Only one framed object in the hero (the 9:16 card). No nested panels.
- [ ] Video does not download until the card is near the viewport (check network: preload none)
- [ ] With prefers-reduced-motion: reduce emulated, the video does not autoplay
- [ ] Approve / Request fix change the chip, border and comment
- [ ] "Sample" chip is visible in every state
- [ ] Lighthouse performance stays 100 on mobile

Commit: feat(landing): self-contained 9:16 review card in hero
\`\`\`

---

## T5. Before vs After section

\`\`\`text
TICKET T5: Before vs After section

Files: new src/components/landing/BeforeAfter.tsx + BeforeAfter.module.css, src/app/page.tsx.
Place it right after the hero (and after the quiet "Works with" strip, see below).

"Works with" strip (replace the current Integrations section)
- One line, centered, --fs-small --text-muted: Works with the tools you already use
- Then marks in one row: Cloudflare R2, Discord, Airtable, Wise, Dots (use IntegrationMark, monochrome, 20px, color var(--text-2), names in --fs-small next to them). No boxes around icons. No per-item captions.

Before vs After (id="before-after")
- Eyebrow: Why agencies switch
- H2: Friday should not depend on a spreadsheet
- Layout: a 2-column table-like grid (>=768px), label column on the left in each row is not needed; each row = Before cell | After cell. On <768px each row stacks: Before above After.
- Column headers: "Today" (--text-muted) and "With Cadence Ops" (--text).
- Rows (exact copy):
  1. Today: Creators send clips through Google Forms or Typeform, and someone matches files to names by hand.
     With Cadence Ops: Creators upload to one link. Each clip lands in your workspace tied to the creator and campaign.
  2. Today: Drive links expire or lose access, so the clip is gone when the client asks for it.
     With Cadence Ops: Clips go straight to private Cloudflare R2 storage, up to 250 MB each, with a Drive or URL fallback.
  3. Today: The same clip comes back under a new name and gets paid twice.
     With Cadence Ops: Every file gets a SHA-256 fingerprint. The same file under a new name is blocked.
  4. Today: Feedback is buried in Discord threads and nobody is sure which version was approved.
     With Cadence Ops: Approve or request a fix next to the video. The result posts to Discord and updates Airtable.
  5. Today: Friday means a spreadsheet, a calculator and hoping nobody is missing a W-9.
     With Cadence Ops: Friday Payout Close holds anyone without a verified W-9 and exports a Wise or Dots CSV.
- Styling: rows separated by 1px var(--border) lines, no cards. Today text in --text-2 with a small "x" or minus icon in --text-muted; With Cadence Ops text in --text with a check icon in --success. 24px vertical padding per row.

Acceptance
- [ ] Exactly 5 rows with the copy above, no em dashes
- [ ] No card backgrounds; only divider lines
- [ ] Stacks cleanly at 390 (Before above After, clear labels)
- [ ] Integrations strip has no icon boxes and no captions

Commit: feat(landing): add works-with strip and before vs after section
\`\`\`

---

## T6. How it works (3 steps)

\`\`\`text
TICKET T6: How it works

Files: new src/components/landing/HowItWorks.tsx + .module.css, src/app/page.tsx. id="how".
Replace the current #chapters section ("Which payouts make Friday's CSV?") with this. The two cards and the "You decide when to send money" block move into Features (T7).

- Eyebrow: How it works
- H2: From upload to payout file in three steps
- Lead: Follow one clip from the creator's phone to Friday's CSV.
- 3 columns (>=1024px), stacked on smaller screens. Each step: mono step number "01", h3, body.
  01 Collect
     Share one intake link. Creators upload the video file or paste a Drive link. Repeat files are blocked before anyone reviews them.
  02 Review
     Watch the clip in Daily QA, jump to flagged moments, then approve or request a fix. Discord and Airtable update on their own.
  03 Close Friday
     Approve the batch. Earnings post to each creator's portal, held creators stay out, and you download the Wise or Dots CSV.
- Under the steps, one small line --fs-small --text-muted: Cadence never moves money. You send payments in Wise or Dots.
- A thin 1px var(--border) line connects the three step numbers on desktop (decorative, aria-hidden).

Acceptance
- [ ] Exact copy, 3 steps, no cards
- [ ] Connector line hidden below 1024px
- [ ] Nav "How it works" scrolls here with the header not covering the heading (scroll-margin-top 88px)

Commit: feat(landing): add three-step how it works section
\`\`\`

---

## T7. Capability showcase (bento) with static diagrams

\`\`\`text
TICKET T7: Features bento with diagrams (static first, motion comes in T8)

Files: new src/components/landing/Features.tsx + Features.module.css, new src/components/landing/diagrams/{DuplicateBlock,W9Hold,BatchToCsv,SyncTick,SparkRadar,PortalStreak}.tsx, src/app/page.tsx. id="features".

- Eyebrow: What's built
- H2: Everything between the upload and the payout
- Grid: 6 columns at >=1024px; 2 columns at 768; 1 column at 390. Gap 16px. Cards: var(--surface), 1px var(--border), radius 16px, padding 32px (24px on phone). Each card: diagram on top (height 180px), then h3, one-line benefit, then a "How it works" proof line in --fs-small --text-muted.
- Card sizes on desktop: first two cards span 3 columns each; next three span 2 each; last three span 2 each (8 cards, 2 + 3 + 3).

Cards (exact copy; title / benefit / proof):
1. Private archive and duplicate block (diagram: DuplicateBlock)
   Clips never expire, and repeats never get paid twice.
   Uploads go straight to a private Cloudflare R2 bucket, up to 250 MB. A file with the same SHA-256 fingerprint is rejected, even renamed.
2. Friday Payout Close (diagram: BatchToCsv)
   Know exactly who gets paid before you open Wise.
   Approving a batch posts every line to the ledger in one step. Export one CSV row per eligible creator for Wise or Dots.
3. W-9 gate (diagram: W9Hold)
   No W-9, no payout line.
   A creator without a verified W-9 stays out of the CSV for the whole batch, even with approved clips.
4. Daily QA with Discord and Airtable sync (diagram: SyncTick)
   Review where the video is, not in a chat thread.
   Approve or request a fix beside the player. Each decision posts to Discord and updates Airtable, and a failed send can be retried.
5. Spark code expiry radar (diagram: SparkRadar)
   See Spark Ads codes before they expire.
   Codes are listed by expiry date, with anything due in the next 7 days counted on your dashboard.
6. Watchlist and view milestone holds (diagram: none, use a 3-row list: "Awaiting publication", "Missing proof link", "View milestone on hold")
   Bonuses wait until the proof is in.
   Posts missing a live link or proof stay on the watchlist, and view milestone payouts hold until they are checked.
7. Client retainer margin (diagram: a simple horizontal bar, retainer vs creator cost, labelled "Sample")
   See what each client retainer leaves after creator costs.
   Each campaign compares its monthly retainer with the creator ledger costs recorded this month.
8. Realtime creator portal (diagram: PortalStreak, 21 small squares, some filled)
   Creators check their own status instead of messaging you.
   Creators sign in with a confirmed email to see clips, posted earnings, proof links and a 21-day posting streak. Earnings refresh live after a batch posts.

Diagram rules (static in this ticket)
- Built from divs/SVG with tokens only. Mono for file names, hashes and money. Every number is clearly sample data (e.g. "$120.00", "a3f9 1c07 ..."), and each diagram has a "Sample" micro-label in --text-muted.
- No icon soup: at most one lucide icon per row.
- Reuse the existing two "file" chips and "checks" rows from page.tsx for cards 1 and 3.

Below the grid, one trust line (--fs-small --text-2, centered):
Each agency's data is separated with row level security. Accounts need a confirmed email.

Acceptance
- [ ] 8 cards with exact copy, grid sizes as specified
- [ ] No feature is mentioned that is not in the list above
- [ ] All sample numbers carry a "Sample" label
- [ ] Looks balanced at 1440 and 1024; single column at 390 with no horizontal scroll

Commit: feat(landing): add capability bento with static diagrams
\`\`\`

---

## T8. Motion pass

\`\`\`text
TICKET T8: Motion pass with motion/react

Files: new src/components/landing/Reveal.tsx, src/components/landing/diagrams/*.tsx, src/components/SamplePlayer.tsx, src/app/page.tsx (wrap landing content in <MotionConfig reducedMotion="user"> inside a small client component).

Shared values
  EASE_OUT = [0.22, 1, 0.36, 1]
  EASE_IN_OUT = [0.65, 0, 0.35, 1]
  EASE_EXIT = [0.4, 0, 1, 1]
Put them in src/components/landing/motion.ts and import them.

1. Scroll reveal (Reveal.tsx), sections after the hero only
   initial {opacity: 0, y: 12}; whileInView {opacity: 1, y: 0}; viewport {once: true, amount: 0.3}
   transition {duration: 0.45, ease: EASE_OUT}; children stagger 0.06s, max 5 staggered children.
   Never wrap the hero H1, lead or CTAs (they must render visible on first paint for LCP).
   Reduced motion: render children with no animation (initial={false}).

2. Hero card (SamplePlayer)
   a. Scrub bar progress: one motion value updated from video.currentTime inside requestAnimationFrame while playing; render as a 4px bar with transform: scaleX(progress), transform-origin left, no transition. Do not call setState every frame.
   b. Flag markers: when the card first enters view: scale 0.6 to 1 and opacity 0 to 1, 180ms, EASE_OUT, stagger 60ms, delay 300ms. Reduced: opacity only, 120ms.
   c. Comment pop (AnimatePresence, key = active cue + decision): initial {opacity: 0, y: 6, scale: 0.98}, animate {opacity: 1, y: 0, scale: 1} 200ms EASE_OUT; exit {opacity: 0, y: -4} 140ms EASE_EXIT. Reduced: opacity only, 120ms.
   d. Status chip text swap: AnimatePresence mode="popLayout", crossfade 160ms.
   e. Approve: button whileTap scale 0.97 (90ms). Card outline color transition 240ms ease-out (CSS transition on border-color is fine). One soft ring pulse via a ::after pseudo element: opacity 0 to 0.5 to 0 over 600ms, once. Reduced: no pulse, instant color.

3. Diagrams (trigger: whileInView, once, amount 0.6; total time per diagram under 1.4s)
   DuplicateBlock: row 1 visible; row 2 slides x 16 to 0 + opacity, 280ms EASE_OUT; then the hash text fades in 4 groups, 40ms apart; then chip "Duplicate blocked" scales 0.96 to 1 + opacity, 180ms; row 2 dims to opacity 0.55. Reduced: final state, static.
   W9Hold: 3 rows enter top to bottom, y 6 to 0 + opacity, 220ms each, stagger 120ms; a 2px --warning rule on row 2 draws scaleY 0 to 1 (origin top) 300ms after rows land. Reduced: static.
   BatchToCsv: SVG path from "Friday batch" to two CSV chips. A short highlight segment travels along it: motion.path with pathLength 0.18 and pathOffset 0 to 1, 1.2s EASE_IN_OUT. Run 2 times, then stop. On arrival each CSV chip does scale 1 to 1.03 to 1 over 200ms. Reduced: static path, no pulse.
   SyncTick: rows "Discord #submissions" and "Airtable row": a 12px circle stroke draws pathLength 0 to 1 (260ms) then a check draws pathLength 0 to 1 (200ms), stagger 150ms between rows. Reduced: static checks.
   SparkRadar: 3 code rows; the "Expires in 3 days" chip fades in last (200ms). Reduced: static.
   PortalStreak: 21 squares fill left to right, 20ms stagger, 160ms each, stop at the sample value. Reduced: static.
   Margin bar: bar grows scaleX 0 to value, 600ms EASE_OUT, origin left; the number counts up with animate() over 700ms with tabular nums. Reduced: final values.

4. Hover and press
   Primary and secondary buttons: background-color and border-color transition 140ms ease-out; whileTap scale 0.97, 90ms.
   Feature cards: border-color to var(--border-control) 150ms; no lift, no glow, no tilt.
   Nav links: color to var(--text) 120ms.
   Mobile (hover: none): no hover styles, press feedback only.

Performance rules
- Animate transform and opacity only (border-color via CSS on a few elements is allowed). No width/height/top/left animation.
- Pause the hero video and any repeating animation when off screen (IntersectionObserver).
- Video preload="none"; poster image sized to the card; no autoplay until visible.
- No animation runs on page load above the fold except the hero card markers.
- Check that total JS on / does not grow by more than 15 KB gzip compared with before this ticket (compare next build output).

Acceptance
- [ ] Emulate prefers-reduced-motion: reduce in Chrome DevTools: nothing slides, scales or pulses; content is fully visible
- [ ] Every animation finishes in under 1.4s and does not loop forever
- [ ] Lighthouse performance 100, CLS 0, on mobile and desktop
- [ ] Hero text is visible in the very first screenshot (no fade-in on load)

Commit: feat(landing): add motion pass with reduced-motion fallbacks
\`\`\`

---

## T9. FAQ, JSON-LD and metadata

\`\`\`text
TICKET T9: Founder FAQ, FAQPage JSON-LD, social metadata

Files: new src/components/landing/Faq.tsx + .module.css, src/app/page.tsx, new src/app/opengraph-image.tsx (uses next/og, built into Next, no new package), src/app/layout.tsx (metadata text only).

FAQ (id="faq")
- Eyebrow: FAQ   H2: Questions agency founders ask
- Use native <details>/<summary> (keyboard friendly, no JS). One open at a time is not required.
- Questions and answers (exact copy):
  Q1 What is Cadence Ops?
  A: Cadence Ops is an intake, review and payout tool for UGC, creator and TikTok Shop agencies. Creators upload clips to one link, your team approves them or asks for fixes, and on Friday you export a payout file for Wise or Dots.
  Q2 Do I have to stop using Discord and Airtable?
  A: No. When you approve a clip or request a fix, Cadence posts the result to your Discord channel and updates your Airtable table. If a send fails, you can retry it from Connections.
  Q3 Where are creator videos stored, and who can see them?
  A: Videos upload from the creator's browser straight to a private Cloudflare R2 bucket and play only for signed-in members of your agency workspace. Each agency's data is kept separate with row level security, and every account needs a confirmed email.
  Q4 Does Cadence send creator payments?
  A: No. Cadence works out who is eligible and exports a CSV, and you send the money in Wise or Dots. Approving a batch posts earnings to each creator's portal, and anyone without a verified W-9 is held out of the file.
  Q5 How does Cadence stop duplicate clips?
  A: Every uploaded file gets a SHA-256 fingerprint. If the same file comes in again, even under a new name, Cadence blocks it so it cannot be approved and paid twice.

JSON-LD (in page.tsx, rendered server side)
<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
where faqJsonLd = { "@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [ { "@type": "Question", "name": Q, "acceptedAnswer": { "@type": "Answer", "text": A } }, ... ] } built from the SAME array the FAQ component renders (single source of truth).

Metadata (src/app/page.tsx)
- Keep title: Cadence Ops | Creator review and Friday payouts
- description: Creator intake, clip review and Friday payout close for UGC and TikTok Shop agencies. Private video storage, duplicate blocking, W-9 holds and Wise or Dots CSV export.
- Add metadataBase: new URL("https://creator-ops-control-plane.vercel.app"), alternates.canonical "/", openGraph {title, description, url "/", siteName "Cadence Ops", type "website"}, twitter {card "summary_large_image"}.
- opengraph-image.tsx: 1200x630, background #0B0D10, the H1 text in white Geist-like sans 64px, small "Cadence Ops" wordmark, no fake stats.
Root layout (src/app/layout.tsx): replace the description that mentions viral.app and "Custom internal QA ... systems" with the description above. Do not change the root body classes (the app uses them).

Acceptance
- [ ] 5 FAQ items render, keyboard operable
- [ ] View source shows one application/ld+json FAQPage block whose text matches the visible answers exactly
- [ ] Validate the JSON-LD at https://validator.schema.org (paste the page source) and report the result
- [ ] /opengraph-image returns a 1200x630 PNG
- [ ] Lighthouse SEO still 100

Commit: feat(landing): add founder FAQ with FAQPage JSON-LD and social metadata
\`\`\`

---

## T10. Final CTA, footer and mobile pass

\`\`\`text
TICKET T10: Final CTA, footer and mobile pass (390 and 768)

Files: src/app/page.tsx, src/app/landing.module.css, the landing component CSS modules.

Final CTA (replace "Review your next clip in Cadence Ops")
- H2: Run your next Friday close in Cadence Ops
- Lead: Set up your workspace, load the sample data and walk one clip from upload to CSV.
- Buttons: Create agency workspace (primary), Book a 15-min walkthrough (secondary)
- Left aligned on desktop, inside the container, no full-width colored band, top border 1px var(--border).

Footer
- Left: "Cadence Ops", then "Built by Jay Singh" in --text-muted.
- Right links: How it works, Features, FAQ, Submit a clip, Creator portal, Sign in.

Final section order on /:
  Nav, Hero (text + 9:16 card), Works with strip, Before vs After, How it works, Features bento + trust line, FAQ, Final CTA, Footer.

Mobile pass (check at 390x844 and 768x1024)
- Hero: CTAs full width stacked at <=630px, 12px gap; card centered under the text, 24px top gap.
- No horizontal scroll at any width (document.documentElement.scrollWidth equals innerWidth).
- All tap targets at least 44x44 px (nav links, FAQ summaries, cue buttons, footer links).
- Bento: 1 column at 390, 2 at 768; diagrams scale down without clipping text.
- Before vs After rows stack with clear "Today" and "With Cadence Ops" labels.
- Body text never below 15px; mono labels never below 12px.

Acceptance
- [ ] Section order matches the list above
- [ ] 390 and 768 full-page screenshots show no clipped text, no overflow, no orphaned single words in headings (use text-wrap: balance)
- [ ] Tap targets 44px or more (spot check with DevTools)

Commit: feat(landing): final CTA, footer links and mobile layout pass
\`\`\`

---

## T11. Lighthouse and accessibility regression pass

\`\`\`text
TICKET T11: Lighthouse and accessibility pass

Files: only what the checks require.

1. Build and start locally. Run (no package install, npx only):
   npx -y lighthouse http://localhost:3000/ --quiet --chrome-flags="--headless=new" --output=json --output-path=./screenshots-landing/T11/lh-mobile.json
   npx -y lighthouse http://localhost:3000/ --quiet --preset=desktop --chrome-flags="--headless=new" --output=json --output-path=./screenshots-landing/T11/lh-desktop.json
   Report performance, accessibility, best practices and SEO for both. Target: 100 each (they were 100 on Dec 14, 2026 before the redesign).
2. Fix anything under 100 that is in the landing layer. If a fix needs changes outside the guardrails, stop and tell me.
3. Manual checks: tab through the whole page (visible focus on every control, logical order); VoiceOver or a screen reader reads the 9:16 card status changes (role="status"); headings go h1 > h2 > h3 without skips; every image or video has alt text or aria-label.
4. Check reduced motion again (DevTools > Rendering > prefers-reduced-motion: reduce).

Acceptance
- [ ] Lighthouse 100/100/100/100 on mobile and desktop, or a written reason for any lower score
- [ ] Keyboard pass and heading order confirmed
- [ ] LCP under 1.5s on mobile in the Lighthouse run

Commit: chore(landing): lighthouse and accessibility pass
\`\`\`

---

## T12. Recording mode for the launch video

\`\`\`text
TICKET T12: Recording mode (?record=1)

Goal: make the landing page and the hero card record cleanly for a future launch video, with the same result on every take.

Files: src/components/SamplePlayer.tsx, src/components/LandingHeroShowcase.tsx, a small new src/components/landing/useRecordingMode.ts, src/app/landing.module.css.

When the URL has ?record=1:
1. Deterministic script for the hero card (no randomness, no user input needed):
   0.0s poster shown; 0.8s video plays; 1.0s Hook marker highlights and comment pops; 3.0s second marker; 4.5s Disclosure comment; 6.0s "Approve" button shows a press state, chip switches to Approved, border turns success; hold that state 2.0s; 8.0s reset and repeat.
   Use setTimeout from a single start time, cleared on unmount.
2. Hide scrollbars (scrollbar-width: none; ::-webkit-scrollbar { display: none }), hide the sticky header border shadow, disable any toast (sonner) on the landing.
3. Sample data is fixed and labelled: the "Sample" chip stays visible.
4. ?record=1&safe=1 draws non-interactive guides (aria-hidden, pointer-events none): a 16:9 frame and a centered 9:16 frame (for a 1920x1080 capture, the 9:16 crop is the center 608 px), so we can check the hero card sits inside both.
5. Respect reduced motion even in record mode (if reduce is on, show the final Approved state, no script).
6. Without ?record=1, nothing changes.

Acceptance
- [ ] Two screen recordings 10 seconds apart look frame-identical in timing
- [ ] No scrollbars or toasts in record mode
- [ ] Safe-area guides show only with safe=1
- [ ] Normal visitors see no difference (screenshots match T11)

Commit: feat(landing): add deterministic recording mode for launch video
\`\`\`

---

## Appendix A. New hero clip: what Jay does (no code)

Option 1 (fastest, free): download one of these Mixkit clips (Mixkit Stock Video Free License: commercial use allowed, no attribution required, subject to Mixkit's User Terms). Download the 720p MP4, then run the ffmpeg commands below.
- Best fit: "A young woman delicately applies a beauty face cream to her face" https://mixkit.co/free-stock-video/a-young-woman-delicately-applies-a-beauty-face-cream-to-51185/  (MP4: https://assets.mixkit.co/videos/51185/51185-720.mp4, 720x1280, 23.6s)
- Hook to camera: "Portrait of an influencer talking to the camera" https://mixkit.co/free-stock-video/portrait-of-an-influencer-talking-to-the-camera-42323/  (MP4: https://assets.mixkit.co/videos/42323/42323-720.mp4, 720x1280, 16.9s)
- Hook to camera: "Face of a vlogger speaking to the camera" https://mixkit.co/free-stock-video/face-of-a-vlogger-speaking-to-the-camera-41290/  (MP4: https://assets.mixkit.co/videos/41290/41290-720.mp4, 720x1280, 13.1s)
- Phone filming a creator: "A young woman playfuly poses to the mobile camera eating a delicious Ramen" https://mixkit.co/free-stock-video/a-young-woman-playfuly-poses-to-the-mobile-camera-eating-51252/  (MP4: https://assets.mixkit.co/videos/51252/51252-720.mp4, 720x1280, 10.8s)
- Avoid for a commercial page: "Girl recording a video on a background of cereal boxes" (42316) shows branded cereal boxes; "Girl promoting social media apps" (42310) holds a YouTube logo sign.

Option 2 (best, real UGC look): shoot your own 10-second clip with the spec below.

Self-shot 10-second clip spec
- Phone vertical, 1080x1920, 30 fps, rear camera, exposure locked.
- Light: window light from the side at about 45 degrees, or a ring light at eye level. No overhead light only.
- Framing: eyes on the upper third line. Product stays inside the middle 60 percent. Keep the bottom 30 percent simple, because the comment and scrub bar sit there. Keep the top 12 percent clear for chips.
- Beats: 0 to 1.5s hook to camera holding the product near the face; 1.5 to 4s product close-up (label turned away or a plain unbranded product); 4 to 7s using it (apply, pour, unbox); about 6s a clear "#ad" text or gesture, so the Disclosure marker means something; 7 to 10s result and a look back to camera. Last frame close to the first frame so the loop is smooth.
- Captions: none burned in. The card overlays carry the text.
- Export (ffmpeg):
  ffmpeg -i raw.mov -t 10 -vf "scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,fps=30" -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 27 -preset slow -an -movflags +faststart public/demo/sample.mp4
  ffmpeg -i public/demo/sample.mp4 -c:v libvpx-vp9 -b:v 0 -crf 38 -row-mt 1 -an public/demo/sample.webm
  ffmpeg -ss 0.5 -i public/demo/sample.mp4 -frames:v 1 -q:v 3 public/demo/sample.jpg
  ffmpeg -ss 0.5 -i public/demo/sample.mp4 -frames:v 1 -c:v libaom-av1 -still-picture 1 -crf 32 public/demo/sample.avif
  Target: MP4 under 2 MB (raise -crf to 29 if it is bigger), no audio track, muted loop.

## Appendix B. Things this audit could not verify
- Pexels and Pixabay search pages returned HTTP 403 to the audit's fetch, so no clips from those sites are included.
- Whether signup is free for agencies (T3 line is conditional).
- The walkthrough link is a mailto today; a scheduling URL is needed from Jay.
- The /app workspace still uses the light white and cobalt theme, so after this redesign the landing and app will look like two products. A separate app-theme ticket is recommended later.
