# Ticket B5-5 (overhaul): Landing anti-slop cleanup, copy pass and Hero preview proof

**Replaces:** \`docs/tickets/B5-5.md\` on \`main\`. Keep every copy, jargon and contrast item from that ticket, and add the visual cleanup below.
**Base:** \`main\` after B5-FIX-UI, B5-3 and B5-4 are merged. **Branch:** \`b5-5-landing-overhaul\`. **Commit:** exactly 1. **Cost:** $0.
**Rules:** follow \`docs/design/ANTI-SLOP-UI-RULES.md\`, especially section 8 (landing restraint).

## Goal
Make the landing page look deliberately designed instead of AI-generated, remove all 13 Impeccable detector findings (or record the one accepted exception), and keep the B5-5 copy goals: no "Friday" script, no "SHA-256" jargon, faint text at WCAG AA, and a Hero preview with real agency-scale sample numbers.

## Verified on \`main\` \`c45578e\`
- \`git diff 1258dba main -- src/app/page.tsx src/components/landing src/app/landing.module.css\` is empty, so the landing is still L6.
- The rendered Impeccable scan of https://creator-ops-control-plane.vercel.app/ (\`/workspace/anti-slop-audit/scan/url-home.json\`) reported 13 findings.

| # | Finding | Exact source on \`main\` | Fix |
| --- | --- | --- | --- |
| 1 to 6 | Gradient text on \`h1\`, MotionStory \`h2\`, \`#comparison-title\`, \`#features-title\`, \`#faq-heading\`, \`#closing-title\` | \`src/app/landing.module.css\` lines 100 to 107: \`.page :is(h1, h2)\` sets \`background: linear-gradient(180deg, #ffffff 0%, #a9b1bc 100%)\`, \`background-clip: text\` and \`-webkit-text-fill-color: transparent\`. The forced-colors fallback is lines 108 to 110. | Remove the gradient, clip and transparent fill. Use solid \`color: var(--text)\` (\`#f7f8f8\`). |
| 7 | Hero eyebrow chip "For UGC, creator and TikTok Shop agencies" | \`src/app/page.tsx\` line 86: \`<p className={s.audience}>\`; styles \`src/app/landing.module.css\` lines 151 to 158 (12px mono, uppercase, 0.08em tracking) and line 232. | Remove the element. If the audience must stay, fold it into the intro sentence under the h1 as normal sentence-case body text. |
| 8 | Overused font (Geist, 96% of text) | Font setup in \`src/app/globals.css\` lines 3 to 6 and \`src/app/layout.tsx\`. | Taste warning, not a defect. Geist is clean and readable, which matches Jay's playbook. Keep Geist unless Jay picks another font. Record it in the PR as the one accepted exception, so the target is 0 findings other than this one. |
| 9 | Skipped heading: h1 "Every Friday payout, backed by proof." followed by h3 "Creator hook, take 2" | \`src/app/page.tsx\` line 87 (h1). \`src/components/landing/ProofStage.tsx\` line 122 \`<h3>{clip.title}</h3>\` and line 164 \`<h3>\` in the tab panels. | Change the headings inside the product preview to non-heading elements (for example \`<p>\` or \`<span>\` with the same class), or give the preview a real h2. Keep the visual style identical. After the fix, heading levels must not skip anywhere on \`/\`. |
| 10 | Decorative grid-line background | \`src/app/landing.module.css\` lines 137 to 148: \`.hero::before\` draws two hairline linear-gradients at \`background-size: 64px 64px\` with a radial mask. | Remove \`.hero::before\`. Optional replacement: one quiet, flat ambient glow image (a single soft \`.webp\` behind the hero, very low opacity, no grid lines), or nothing. |
| 11 | Kicker "Why agencies switch" above h2 | \`src/components/landing/BeforeAfter.tsx\` line 43; styles \`src/components/landing/BeforeAfter.module.css\` lines 1 to 6. | Delete the kicker. |
| 12 | Kicker "What's built" above h2 | \`src/components/landing/Features.tsx\` line 11; styles \`src/components/landing/Features.module.css\` lines 2 onward. | Delete the kicker text. Keep the "Sample data" tag, but move it next to the sample content it labels, not above the heading. |
| 13 | "Skip to content" grows by 133px on focus | \`src/app/page.tsx\` line 70: \`<a className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-black focus:p-4" href="#main">\`. | Keep the padding the same at rest and on focus. For example, give the link its padding always and hide it off screen with \`transform: translateY(-200%)\`, then show it on focus with \`transform: none\`. It must stay keyboard reachable and visible when focused. |

Also present but not flagged: \`src/components/landing/Faq.tsx\` line 32 \`<p className={s.eyebrow}>FAQ</p>\`. Remove it too for consistency, since eyebrows above headings are banned by the rules file.

## Visual craft for the landing (restraint first)
Borrow the craft, not the look, from the teardowns Jay liked (Aspen Browser: extreme restraint, two text colors, one dark button, one pinned story; Sume Infinity: near-black base, one accent, a flat ambient image, product demos inside dark frames) and from Taste Skill's landing guidance.
1. **Restraint:** near-black base \`#08090a\` (already set in \`landing.module.css\` lines 1 to 3), solid heading color, at most 2 text greys for body and muted text, one accent. No new gradients.
2. **Hero:** h1, one intro sentence, one solid high-contrast primary CTA ("Create agency workspace") and one secondary link. The product preview (\`ProofStage\`) stays the hero visual, inside its existing dark frame.
3. **Ambient depth:** if a glow is used, it is one flat image or a very soft single radial fade, never a grid, never animated, and it must not lower text contrast below 4.5:1.
4. **Scroll reveals:** keep the existing \`Reveal\` behavior. Reveals are short (under 500ms), subtle, and off under \`prefers-reduced-motion\`. Do not add new scroll effects.
5. **Section rhythm:** more space above each h2 than below it; consistent section spacing from the existing scale.
6. **CTA:** solid, high contrast, at least 44px tall. No ghost primary buttons.

## Keep from the original B5-5
- All 22 "Friday" replacements listed in the original \`docs/tickets/B5-5.md\` (for example h1 "Every creator payout, backed by proof."). Target 0 "Friday" mentions on \`/\`, at most 1 if explained.
- Remove "SHA-256" from visible and accessible strings (\`MotionStory.tsx\` line 30, \`ProofStage.tsx\` line 127, \`Features.tsx\` line 31).
- \`src/app/landing.module.css\` line 24: \`--text-faint: #62666d;\` to \`#8a8f98;\`.
- Hero preview tab content upgrades for Roster, Clients and Connections in \`ProofStage.tsx\`, with "Sample data" tags and \`tabular-nums\`.
- Keep section order, demo videos, players, and the Approve/Hold/Undo and Before/After interaction logic. The original "L6 freeze" on CSS is lifted only for the fixes in the table above and the craft items in this ticket.

## Guardrails (every Batch 5 ticket)
- Work on the branch named above, one branch and one single-commit PR against \`main\`. Never merge to \`main\`, never deploy, never push to another agent's branch.
- **Zero database migrations.** Do not add or edit files in \`supabase/migrations/\`. Do not change \`cadence_post_batch\`, payout math, flat-rate math, performance payout math (\`src/lib/performance-payout.ts\`, \`src/lib/payout-lock.ts\`), auth, RLS, or any Server Action payload contract.
- Never write to hosted Supabase (\`orrxjjzihcbwzubhccvc\`), and never touch \`wcifuownrcfvxpnrjvwa\`.
- Never read, print, copy or commit \`.env\` files, API keys, service role keys or webhook secrets.
- Workspace screens are not changed in this ticket.
- No em dashes (U+2014) in new copy or code comments.

## Verify
- [ ] \`npm test\`, \`npm run typecheck\`, \`npm run build\` pass.
- [ ] Production build on localhost:3000. Run \`npx impeccable detect http://localhost:3000/\`. Result: 0 findings, except optionally "overused-font" for Geist, which must be listed as the accepted exception in the PR.
- [ ] \`rg -n 'background-clip: text' src/app src/components\` returns 0 matches.
- [ ] \`rg -n 'eyebrow|audience' src/app/page.tsx src/components/landing\` returns 0 matches in rendered markup.
- [ ] \`rg -n -i 'sha-?256' src/app/page.tsx src/components/landing --glob '!*.test.ts'\` returns 0 matches.
- [ ] \`rg -n -i friday src/app/page.tsx src/components/landing\` returns 0 matches (or at most 1, explained).
- [ ] Heading order on \`/\` has no skipped levels.
- [ ] Tab to the "Skip to content" link: it appears without moving other content, and its size does not jump.
- [ ] Screenshots at 1440x900, 1280x800 and 390x844, fold and full page, kept local in \`screenshots-app/B5-5/\` and out of Git. Also capture the four sizes in \`AGENTS.md\` "Landing screenshots".
- [ ] All Hero tabs, Approve/Hold/Undo and Before/After controls still work.
- [ ] Rendered landing text >= 4.5:1; zero horizontal overflow at 390px; zero console errors.
- [ ] \`git diff --stat\` shows no files under \`supabase/migrations/\` and no changes to payout, auth or Server Action files.

## Out of scope
Workspace screens, login, changelog, guides, legal pages, font changes, new 3D or video assets Jay has not approved.
