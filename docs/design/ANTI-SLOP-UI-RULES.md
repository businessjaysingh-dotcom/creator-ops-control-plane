# Cadence Ops Anti-Slop UI Rules

Repo path: \`docs/design/ANTI-SLOP-UI-RULES.md\`
Applies to: every UI ticket in \`jayy8800/creator-ops-control-plane\` (workspace \`/app\`, landing \`/\`, and public pages).
Sources: Impeccable (dashboard "Operate" mode and slop detector), Vercel Web Design Guidelines, Emil Design Engineering, Make Interfaces Feel Better, Taste Skill, plus Jay's UI and Conversion Design Principles (WCAG AA, 60-30-10, solid primary buttons, crisp type).

These are checkable rules, not taste opinions. When a rule and a ticket disagree, the ticket wins only if it says so in writing.

## 1. Layout and overflow
1. The signed-in workspace fills the width next to the sidebar. Do not box app screens into a narrow centered column with empty gutters on both sides. Limit line length only for reading text (about 65 to 75 characters).
2. Nothing is clipped. Drawers, dialogs, menus and popovers must fit fully inside the viewport at 1280px, 1440px and 390px, including their footer buttons. Check the settled state after any open animation finishes, not during it.
3. Long values stay readable. Emails, URLs and long names must not break in the middle of a word (for example ".com" alone on a second line). Truncate with an ellipsis on one line and keep the full value in a \`title\` attribute, or wrap only at natural points. Give flex and grid children \`min-width: 0\` so truncation works.
4. Cards and panels keep equal padding on the left and right inside scroll areas and tab panels.
5. Hover, focus or active states must not move neighboring elements. Keep the same size in every state and change color, border color, shadow, outline or transform instead.
6. Text inside a bordered or filled box gets at least 8px padding, ideally 12 to 16px.
7. The space above a heading is larger than the space below it.
8. Spacing comes from one 4px-based scale. Related items sit close, sections sit further apart.
9. No horizontal page scroll at 390px.

## 2. Countable slop check (run before calling UI done)
10. Count, do not argue: 1 accent hue per theme; every corner radius from one stated scale; 0 emoji used as icons; 0 gradients without a brand reason; 0 different labels for the same action; 0 controls that do nothing.
11. Do not use these AI defaults unless a ticket asks for them: gradient text, purple or violet gradients, cyan-on-dark glows, colored glow shadows, a colored bar on one side of a rounded card, cards inside cards, grids of same-size icon tiles, a small uppercase "eyebrow" label above a heading, 01/02/03 section numbers, decorative pulsing dots, auto-scrolling marquees, glass blur as decoration, decorative grid-line backgrounds.

## 3. Dashboard discipline (Impeccable "Operate" mode)
12. The tool should disappear into the task. Use familiar controls, no display fonts in labels, no invented controls for standard jobs.
13. One sans-serif family, a fixed rem type scale, and a tight size ratio (about 1.125 to 1.2). Functional UI text (labels, cells, buttons, nav) is never below 11px, and 12px is the floor for table text.
14. Use 3 distinct neutral layers: canvas background, then sidebar and cards, then inputs, hover and selected rows. Separate them with crisp 1px borders.
15. Accent color is only for primary actions, current selection and state. Follow 60-30-10: about 60% neutral base, 30% structure (sidebar, cards, borders), 10% accent.
16. Every interactive component has default, hover, focus, active, disabled, loading and error states. Use skeletons that match the final layout instead of a spinner in the middle of content. Empty states say what to do next.
17. Use a modal or drawer only when inline editing does not work.
18. One solid high-contrast primary button per view or drawer. No ghost primary buttons.

## 4. States and real content
19. Design empty, loading, error and overflow states, not just the happy path. Overflow means a very long name, a big number, or many rows on a phone.
20. Test with real or realistic extreme content (long emails, 34-character names, large amounts), not "John Doe".
21. Numbers that change or line up in columns use \`tabular-nums\`: money, counts, views, dates in tables.
22. A button must not change width when its label changes (for example "Update campaign" to "Saving..."). Reserve the width so neighbors do not jump.

## 5. Interaction and motion (Emil Design Engineering)
23. Animate only for a reason, and less for frequent actions. Never animate keyboard-initiated actions.
24. UI motion stays under 300ms. Drawers and modals may take up to 500ms. Use ease-out, never ease-in.
25. Never use \`transition: all\`. List the properties that change.
26. Buttons give press feedback: \`transform: scale(0.97)\` on \`:active\`. Popovers scale from their trigger. Modals stay centered.
27. Respect \`prefers-reduced-motion: reduce\` by removing movement (keep opacity changes if needed).
28. Apply hover styles only inside \`@media (hover: hover) and (pointer: fine)\`.

## 6. Accessibility and QA (Vercel Web Design Guidelines)
29. Hit targets are at least 24px, and 44px on touch.
30. Every focusable element shows a visible focus ring. Never remove outlines without a replacement.
31. WCAG AA: text at least 4.5:1, control borders and focus rings at least 3:1, in both Dark and Light themes.
32. Heading levels never skip (no h1 followed by h3).
33. Skip links must not change size or move content when focused. Give them their padding at rest and reveal them with position or transform.
34. Inputs have visible labels, and errors are shown next to the field.
35. Icon-only buttons have an accessible name.

## 7. Polish details (Make Interfaces Feel Better)
36. Nested corners are concentric: inner radius = outer radius minus the padding between them.
37. Align icons optically with their text.
38. Keep tabular numbers in tables, KPI strips and money inputs.

## 8. Landing page restraint (Taste Skill, used carefully)
39. Taste Skill is for the landing page only, and only with references Jay approved. Do not bring marketing styling into the workspace.
40. Restraint wins: one near-black base, few text colors, one accent, generous whitespace, crisp product frames.
41. Atmosphere comes from the product itself (a real product frame or demo) or one quiet, flat ambient image. No decorative grids, gradient text or eyebrow labels.
42. Scroll reveals are short, subtle and purposeful, and are disabled under reduced motion.

## 9. Finish gate
43. Passing tests is not a looked-at page. Screenshot at 1440px, 1280px and 390px, in Dark and Light where the screen has themes, and look at the images.
44. Run the free Impeccable detector on the rendered page where it can reach it: \`npx impeccable detect http://localhost:3000/\`. Signed-in screens need screenshots.
45. Before calling UI done, answer: Which element wins the eye? Were empty, loading, error and overflow states seen with real content? Is any placeholder text left? What was not tested?
46. Visual direction comes from references Jay approved. References are evidence, not templates to copy.

## How to point AGENTS.md at this file
Add this line to \`AGENTS.md\` under "## Scope & Guardrails":

\`\`\`md
- For any UI change, follow \`docs/design/ANTI-SLOP-UI-RULES.md\` (layout, overflow, states, motion, contrast, slop check and finish gate).
\`\`\`

Do not change any other line in \`AGENTS.md\`.
