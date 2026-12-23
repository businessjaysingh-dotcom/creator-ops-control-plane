# Cadence Ops (`creator-ops-control-plane`) — Agent Operating Rules

## Session Start (Mandatory)
1. Read `HANDOFF-OPTION-1-LIVE.md` first (plus `STACK_DECISIONS.md` and `PROJECT_BRIEF.md` if present).
2. Run `git log -n 5 --stat` to inspect recent commits and working-tree state.

## Scope & Guardrails
- For any UI change, follow `docs/design/ANTI-SLOP-UI-RULES.md` (layout, overflow, states, motion, contrast, slop check and finish gate).
- Stay strictly inside the active milestone described in `HANDOFF-OPTION-1-LIVE.md`.
- Do NOT install Phase 2 tools from `STACK_DECISIONS.md` or add unrequested features.
- Never read, print, copy, or commit `.env` files, API keys, service role keys, or webhook secrets.
- Use the dark design direction with a `#0B0D10` base, `#161B22` surfaces, `#F5F5F7` primary text, `#8E98A6` muted text and white primary buttons. Reserve green for Approved and Eligible, and amber for Held. Keep WCAG AA contrast and a clear sans-serif heading hierarchy across `/`, `/submit`, `/app` and `/portal`.
- Never send external outreach, emails, or DMs automatically.

## Routing, Handoffs & Guardrails
- **Minimum pipeline:** Classify every request into only the stages needed: `Research -> Spec -> Build -> Verify -> Log`.
- **Owners:** Scout = research (competitors, pricing, workflow gaps) | Relay = client automation (GHL, Make, n8n, Zapier) | Finley = orchestration, GitHub specs, CI/QA, status log | Codex = heavy multi-file builds and full test runs | Antigravity = visual review, diffs, surgical edits, git commands | Gemini = cross-tool strategy and drift audits.
- **Auto-chain internally:** When the next step belongs to another Grok Bot agent, message them directly with context instead of asking Jay to relay prompts.
- **Repo-first handoffs:** Commit Codex and Antigravity specs to `docs/tickets/<TICKET_ID>.md` on GitHub and return a 1-line trigger prompt.
- **Status sync:** Keep the shared Google Doc "Grok Bot Status Log" updated after every major milestone, branch push, or blocker change.
- **Branch & production guardrails:** Never overwrite another agent's active branch. Always ask Jay before merging to `main`, deploying, running production migrations (live Supabase project: `orrxjjzihcbwzubhccvc`; never touch `wcifuownrcfvxpnrjvwa`), or sending external messages. Flag missing or stale info instead of guessing.

## Landing screenshots

For each landing ticket, capture the fold and full page at all four sizes. Replace `T0` in the paths below with the current ticket ID. Keep the PNGs local and out of Git.

Install Chromium once from the repo root.

```sh
npx -y playwright@latest install chromium
```

Build and start the production server on port 3000.

```sh
npm run build && npm run start
```

Once the server is ready, run these commands from the repo root in a second terminal.

```sh
mkdir -p screenshots-landing/T0
npx -y playwright@latest screenshot --viewport-size=1440,900 http://localhost:3000/ screenshots-landing/T0/fold-1440.png
npx -y playwright@latest screenshot --viewport-size=1440,900 --full-page http://localhost:3000/ screenshots-landing/T0/full-1440.png
npx -y playwright@latest screenshot --viewport-size=1024,768 http://localhost:3000/ screenshots-landing/T0/fold-1024.png
npx -y playwright@latest screenshot --viewport-size=1024,768 --full-page http://localhost:3000/ screenshots-landing/T0/full-1024.png
npx -y playwright@latest screenshot --viewport-size=768,1024 http://localhost:3000/ screenshots-landing/T0/fold-768.png
npx -y playwright@latest screenshot --viewport-size=768,1024 --full-page http://localhost:3000/ screenshots-landing/T0/full-768.png
npx -y playwright@latest screenshot --viewport-size=390,844 http://localhost:3000/ screenshots-landing/T0/fold-390.png
npx -y playwright@latest screenshot --viewport-size=390,844 --full-page http://localhost:3000/ screenshots-landing/T0/full-390.png
```

Inspect all eight PNGs. If the player is blank, rerun the affected command with `--wait-for-timeout=1000` before the URL so the video frame has time to load. Stop the server with Ctrl+C in the first terminal.

## Session End (Mandatory)
1. Run `npm test` and `npm run build` and confirm both pass cleanly.
2. Update `HANDOFF-OPTION-1-LIVE.md` with what changed, current test/build status, and the exact next milestone step.
3. Commit and push cleanly to `main` (unless instructed otherwise).

## App screenshots

Run a production build on localhost port 3000. From the repository root, run the first command once and replace T13 in the second command with the ticket ID.

```sh
npx -y playwright@latest install webkit chromium
npx -y -p playwright@latest node scripts/shoot-routes.mjs T13
```

Optionally append routes separated by spaces. Keep screenshots-app/ local. Set SHOOT_STORAGE_STATE only for a test account on a local or preview project. Never use production accounts. Without it, private routes are skipped.
