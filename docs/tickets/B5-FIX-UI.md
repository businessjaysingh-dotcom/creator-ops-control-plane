# Ticket B5-FIX-UI: Workspace full width, Roster email, Campaign Editor drawer check, surface depth and interaction polish

**Base:** \`main\` at \`c45578e\` (PR #12, B5-2 merged). **Branch:** \`b5-fix-ui-workspace-layout\`. **Commit:** exactly 1. **Cost:** $0. Display only.
**Run before:** B5-3, B5-4 and B5-5, so those tickets build on the fixed layout.
**Also add in this PR:** \`docs/design/ANTI-SLOP-UI-RULES.md\` and one pointer line in \`AGENTS.md\` (see section 7).

## Goal
Fix the layout defects Jay saw in the live B5-2 screenshots (narrow centered workspace with large empty gutters, Roster "Portal email" breaking ".com" onto a second line), confirm and harden the Campaign Editor drawer, and give Dark and Light real surface depth and one brand accent, without changing any data, math or behavior.

## Verified on \`main\` \`c45578e\` (read from GitHub \`main\`)

### A. Narrow centered workspace
- \`src/app/app/layout.tsx\` line 76: \`<div className="cr-safe-x mx-auto max-w-[1120px] py-3 sm:p-6">\` wraps every workspace view (Roster, Creator Detail, Daily QA, Clients, Payouts, Posts & Views, Connections).
- \`src/app/app/_views/WorkspaceNav.tsx\` line 86: the view header uses \`mx-auto flex max-w-[1120px]\`.
- \`src/app/workspace.css\` lines 650 to 654: on Connections, \`@media (min-width: 1024px) { .workspace-shell main:has(.agency-inline) { max-width: 1120px; margin-inline: auto; ... } }\`. The agency editor is rendered by \`src/app/app/_views/ConnectionsView.tsx\` line 17.
- Measured on \`/workspace/b5-2-live-check/roster-dark.png\` (1920px wide): sidebar ends at x=240, the KPI cards run from x=544 to x=1616. That is about 304px of empty space on the left of the content and about 304px on the right.
- Daily QA is already exempt on desktop: \`src/app/workspace.css\` line 331 sets \`.workspace-shell main:has(.qa-desk) > .cr-safe-x { max-width: none; padding: 0; }\`. Keep that.

### B. Roster "Portal email" wraps mid-word
- \`src/app/app/_views/RosterWorkspace.tsx\` line 84: column \`{ header: "Portal email", accessorKey: "email" }\`.
- \`src/app/app/_views/RosterWorkspace.tsx\` lines 274 to 277: the cell \`<td className="roster-portal">\` renders \`<span title={row.email}>{row.email}</span>\`. The \`title\` already exists, but the span is not truncated.
- \`src/app/workspace.css\` line 446: \`.roster-portal { overflow-wrap: anywhere; }\` lets the email break at any character.
- \`src/app/workspace.css\` line 3: \`.ops, .workspace-shell { ... overflow-wrap: anywhere; ... }\` is inherited by the whole workspace.
- \`src/app/workspace.css\` line 414: desktop columns \`grid-template-columns: minmax(0, 1.55fr) 104px 74px 118px 108px 142px minmax(0, 1.45fr) 108px;\` (Portal email is the 7th). Lines 503 to 506 squeeze it further between 1024px and 1229px.
- In the screenshots, "businessjaysingh@gmail.c" / "om" and "maya.sample@example.co" / "m" show the break.

### C. Campaign Editor drawer
- \`src/components/RecordEditor.tsx\` line 151: \`<dialog ... className="cr-card cr-safe-bottom my-0 mr-0 ml-auto h-dvh max-h-dvh w-full max-w-[560px] overflow-y-auto ...">\`, opened with \`showModal()\` (line 50).
- \`src/app/workspace.css\` lines 546 to 584: campaign dialog layout, scrolling fieldset and sticky footer. Lines 586 to 595: slide-in from \`translateX(100%)\` over 220ms using \`@starting-style\`, only inside \`.roster\`.
- \`/workspace/b5-2-live-check/campaign-editor.png\` (1920px image) shows the drawer starting at x=1412 with its right side, the right column inputs and "Update campaign" cut off.
- Reproduction with the compiled CSS from \`main\`: at 1280, 1440 and 1920 the settled drawer is flush right and fully inside the viewport (at 1920 it spans x=1360 to 1920). During the 220ms slide-in the drawer is partly off screen; about 70ms in, its left edge is near x=1412, which matches the screenshot.
- Conclusion: the clip in the screenshot is the open animation caught mid-slide, not a settled layout bug. Still, harden the drawer so it can never sit off screen, and make the verification wait for the animation.

### D. Flat surfaces and monochrome Dark
- \`src/app/globals.css\` lines 239 to 253 (Dark workspace): \`--bg: #0F0F12\`, \`--rail: #0F0F12\` (same as the canvas), \`--surface: #16181D\`, \`--surface-2: #1E1F26\`, \`--border: #2C2F38\`, \`--btn-bg: #FFFFFF\`, \`--btn-text: #0F0F12\`, \`--accent: #7B8CFF\`.
- \`src/app/globals.css\` lines 255 to 270 (Light workspace): \`--bg: #FFFFFF\`, \`--rail: #FFFFFF\` (same as the canvas), \`--surface: #F8FAFC\`, \`--surface-2: #F1F5F9\`, \`--border: #DDE3EC\`, \`--btn-bg: #1D4ED8\`, \`--accent: #1D4ED8\`.
- In Dark the primary button is white, so the accent is almost absent outside focus rings and the active nav icon.

## Scope

### 1. Full-width fluid workspace
- \`src/app/app/layout.tsx\` line 76: remove \`mx-auto max-w-[1120px]\`. Keep \`cr-safe-x\`. Use padding of 16px on phones, 24px from \`sm\`, and 32px from \`xl\` (for example \`py-3 sm:p-6 xl:px-8\`).
- \`src/app/app/_views/WorkspaceNav.tsx\` line 86: remove \`mx-auto max-w-[1120px]\` and use the same horizontal padding so the title lines up with the content below.
- \`src/app/workspace.css\` lines 651 to 654: remove \`max-width: 1120px; margin-inline: auto;\` from the Connections agency-inline rule. Keep the grid that puts the agency editor beside the title.
- Do not change the Daily QA full-bleed rule at line 331.
- Long reading text (descriptions, notes) may keep its own \`max-w-[...ch]\`. Tables, KPI strips and lists use the full width.
- Acceptance: at 1440px and 1920px the gap between the sidebar and the content equals the right padding (24px or 32px), with no large empty gutters.

### 2. Roster "Portal email"
- In \`RosterWorkspace.tsx\` lines 274 to 277, make the email span \`block truncate\` (keep \`title={row.email}\`).
- In \`workspace.css\` line 446, replace \`overflow-wrap: anywhere\` on \`.roster-portal\` with \`overflow-wrap: normal\`, and make sure the email text uses \`overflow: hidden; text-overflow: ellipsis; white-space: nowrap;\` on desktop table rows.
- Give the Portal email column a sensible minimum on desktop, for example change the 7th track to \`minmax(140px, 1.45fr)\` at line 414, and check the 1024px to 1229px rule at lines 503 to 506. If the row cannot fit, the email truncates with an ellipsis; it never wraps mid-word and never causes horizontal scroll.
- On stacked mobile cards (max-width 1023px, lines 514 onward) the email may wrap, but only at natural points. Use \`overflow-wrap: break-word\` there instead of \`anywhere\`, or keep it on one line with truncation.
- Keep \`tabular-nums\` on the table (\`.roster-list\` line 408 already sets it).
- Do not change the global \`overflow-wrap: anywhere\` at line 3 unless needed; if you do, explain why in the PR.

### 3. Campaign Editor drawer hardening
- On \`dialog[data-editor]\` (campaign and creator editors), pin the drawer explicitly: \`position: fixed; inset: 0 0 0 auto; margin: 0; width: min(560px, 100vw); max-width: 100vw;\`. This keeps the right edge on the viewport edge even if a future style changes margins.
- Keep the sticky footer (\`workspace.css\` lines 576 to 583) and make sure both "Close" and "Update campaign" are fully visible with at least 16px from the right edge at 1280px, 1440px and 390px.
- Keep the 220ms slide-in (under 300ms is not required for drawers, but it must stay at or under 500ms and use ease-out). Keep the reduced-motion behavior.
- The two-column field grid (\`RecordEditor.tsx\` lines 210 and 307, \`sm:grid-cols-2\`) must not overflow the drawer at any width.

### 4. Surface depth and accent (Dark and Light)
Change only token values inside the \`.cr[data-theme="dark"]\` and \`.cr[data-theme="light"]\` blocks in \`src/app/globals.css\` (lines 239 to 270), plus small rules if needed. Do not touch the landing tokens (lines 1 to 43) or the public editorial overrides (lines 213 to 218).

Target 3 distinct neutral layers in each theme:
- Dark: canvas \`--bg\` stays \`#0F0F12\`; sidebar \`--rail\` moves one step up, for example \`#141519\`; cards \`--surface\` \`#16181D\` may move slightly lighter if needed so cards read above the canvas; inputs, hover and selected rows use \`--surface-2\` \`#1E1F26\`. Borders stay 1px and visible (\`--border: #2C2F38\`).
- Light: canvas \`--bg\` becomes a soft neutral, for example \`#F8FAFC\`; sidebar \`--rail\` \`#FFFFFF\` or a very light grey different from the canvas; cards \`--surface\` \`#FFFFFF\` with \`--border\` around \`#E2E8F0\`; hover and selected rows \`--surface-2\` \`#F1F5F9\`.
- These hex values are starting points. Codex must verify the rendered result and may adjust by a few steps, as long as the 3 layers are visibly distinct and all contrast checks pass.

Accent (60-30-10):
- Dark primary buttons: \`--btn-bg: #7B8CFF\` with \`--btn-text: #0F0F12\` (measured 6.41:1). Do not use white text on \`#7B8CFF\` (measured 2.98:1, fails). Set a hover value slightly lighter or darker that keeps text at 4.5:1 or more.
- Light primary buttons: keep \`#1D4ED8\` with white text (measured 6.7:1).
- Accent stays limited to primary actions, current selection and state. Status colors (green approved, amber held, red danger) stay as they are.
- Keep the existing rule in \`workspace.css\` lines 88 to 99 that turns extra row primaries into secondary buttons, so there is still one solid primary per view.

### 5. Motion and polish
- Buttons: keep the existing press feedback (\`globals.css\` lines 205 to 212, \`scale(0.97)\`, 140ms). Make sure every button has hover, focus, active, disabled and loading styles.
- Save buttons must not change width while saving. In \`RecordEditor.tsx\` lines 359 to 365 the label switches to "Saving…". Reserve the width (for example a fixed \`min-width\` based on the longest label, or stacked labels in one grid cell) so "Close" does not move.
- No \`transition: all\` anywhere (none found on \`main\`; keep it that way).
- Keep and respect \`prefers-reduced-motion\`.
- Nested radii: inner controls inside cards use a radius equal to or smaller than the card radius minus padding. Keep \`--radius-card: 12px\` and \`--radius-control: 10px\` unless a nested case looks wrong.
- Skeletons: \`src/app/app/loading.tsx\` already shows a pulsing skeleton. Keep it, and make sure it matches the new full-width layout.
- Touch targets stay at least 44px on touch devices (existing \`.cr button\` rule).

### 6. Do not change
- Any data loading, sorting logic, filters, Server Actions, forms payloads, payout math, auth, or RLS.
- Copy, labels and routes.
- Landing \`/\`, login, portal, submit, guides, changelog, legal pages.

### 7. Add the rules file
- Add \`docs/design/ANTI-SLOP-UI-RULES.md\` with the content of the supplied \`ANTI-SLOP-UI-RULES.md\`.
- Add this one line to \`AGENTS.md\` under "## Scope & Guardrails":
  \`- For any UI change, follow \\\`docs/design/ANTI-SLOP-UI-RULES.md\\\` (layout, overflow, states, motion, contrast, slop check and finish gate).\`

## Guardrails (every Batch 5 ticket)
- Work on the branch named above, one branch and one single-commit PR against \`main\`. Never merge to \`main\`, never deploy, never push to another agent's branch.
- **Zero database migrations.** Do not add or edit files in \`supabase/migrations/\`. Do not change \`cadence_post_batch\`, payout math, flat-rate math, performance payout math (\`src/lib/performance-payout.ts\`, \`src/lib/payout-lock.ts\`), auth, RLS, or any Server Action payload contract (\`roster-actions.ts\`, \`payout-rule-actions.ts\`, \`view-sync-actions.ts\`, \`social-account-actions.ts\`, \`chase-actions.ts\`, \`actions.ts\`).
- Never write to hosted Supabase (\`orrxjjzihcbwzubhccvc\`), and never touch \`wcifuownrcfvxpnrjvwa\`. Use a local or preview project with a test account only.
- Never read, print, copy or commit \`.env\` files, API keys, service role keys or webhook secrets.
- UI rules: one solid high-contrast primary CTA per view or drawer, zero ghost primary buttons; WCAG 2.1 AA minimum (>= 4.5:1 for text, >= 3.0:1 for control borders); \`tabular-nums\` on money, views and counts; crisp headings and readable body type.
- No em dashes (U+2014) in new copy or code comments.

## Verify
- [ ] \`npm test\`, \`npm run typecheck\`, \`npm run build\` pass.
- [ ] Production build on localhost:3000 with a local or preview test account. Screenshots in Dark and Light at **1280x800, 1440x900 and 390x844** of: Roster, Creator Detail, Daily QA, Clients, Payouts, Posts & Views, Connections, and Roster with the Campaign Editor open. Keep them local in \`screenshots-app/B5-FIX-UI/\` and out of Git.
- [ ] For the drawer screenshots, wait at least 600ms after clicking Edit so the 220ms slide-in has finished.
- [ ] Drawer check in the browser console or a Playwright script, at 1280, 1440 and 390: after 600ms, \`const r = document.querySelector('dialog[data-editor]').getBoundingClientRect(); r.right <= innerWidth && r.left >= 0\` is true, and the "Update campaign" button's right edge is at least 16px inside the viewport.
- [ ] Roster: no "Portal email" value wraps mid-word at 1280, 1440 or 1920; truncated emails show the full address on hover through \`title\`.
- [ ] Full width: at 1440 and 1920 the content starts 24px to 32px after the sidebar and ends 24px to 32px before the right edge.
- [ ] Contrast: body and secondary text >= 4.5:1, control borders >= 3.0:1, primary button text >= 4.5:1, in Dark and Light. Report the measured pairs in the PR.
- [ ] Zero horizontal overflow at 390px, zero console errors, zero CSP violations.
- [ ] \`rg -n 'transition: ?all|transition-all' src\` returns 0 matches.
- [ ] \`git diff --stat\` shows no files under \`supabase/migrations/\` and no changes to payout, auth, RLS or Server Action files.

## Acceptance
- [ ] Workspace is full width on all signed-in screens listed above.
- [ ] Campaign Editor drawer and its footer buttons are fully visible at 1280, 1440 and 390.
- [ ] Roster emails are on one line, truncated with ellipsis when needed.
- [ ] Dark and Light each show 3 distinct neutral layers, and Dark primary buttons use the accent with dark text.
- [ ] Save buttons keep their width while saving.
- [ ] \`docs/design/ANTI-SLOP-UI-RULES.md\` exists and \`AGENTS.md\` points to it.

## Out of scope
Payout Close tabs (B5-3), Posts & Views chart (B5-4), landing page (B5-5), any visual restyle based on new references Jay has not approved.
