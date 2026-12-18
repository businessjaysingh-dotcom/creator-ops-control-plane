import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { toggleW9 } from "@/app/app/roster-actions";
import RosterWorkspace, { creatorSubmitPath } from "@/app/app/_views/RosterWorkspace";
import { RosterToast, saveW9 } from "@/app/app/_views/CreatorControls";
import { rosterRows } from "../roster";

vi.mock("@/app/app/roster-actions", () => ({
  importCreators: vi.fn(), saveRecord: vi.fn(), toggleW9: vi.fn(),
}));
beforeAll(() => vi.stubGlobal("React", React));
afterAll(() => vi.unstubAllGlobals());

const now = new Date();
const creators = rosterRows(
  (["verified", "missing", "pending"] as const).map((w9_status, i) => ({
    id: String(i), handle: "@kai" + i, display_name: "Kai Lee",
    email: i ? "" : "kai@example.org", w9_status, payout_rail: "wise" as const,
  })),
  [{ creator_id: "0", qa_status: "approved", submitted_at: now.toISOString(), reviewed_at: now.toISOString(),
    campaign_id: null, live_post_url: null }],
  [{ creator_id: "0", status: "hold_for_audit", amount_cents: 1200 },
    { creator_id: "0", status: "paid", amount_cents: 3000 }], [], now,
);

function render(rows = creators) {
  return renderToStaticMarkup(React.createElement(RosterWorkspace, { creators: rows, campaigns: [] }));
}

it("leads with the creator, labels balances and shows each W-9 state once per person", () => {
  const html = render();
  expect(html).toMatch(/<thead.*Creator.*Pays via.*Clips this week.*Unpaid.*Tax form.*Portal email.*<\/thead>/);
  expect(html.match(/scope="row"/g)).toHaveLength(3);
  expect(html.match(/class="cr-pill-(ok|held)">W-9 · /g)).toHaveLength(3);
  expect(html).not.toMatch(/<tbody>.*<select/);
  expect(html).toMatch(/@kai0.*Wise.*1 approved.*\$12\.00 held.*Verified.*kai@example.org.*Edit @kai0/);
  expect(html).toMatch(/@kai1.*Missing.*Verify W-9.*Email needed/);
  expect(html).toMatch(/@kai2.*Pending.*Verify W-9/);
  expect(html).not.toMatch(/Mark W-9 missing|Portal email saved/);
  expect(html).toContain("Targets count clips uploaded and approved since Monday. Unpaid totals include holds.");
  expect(html.match(/text-\[var\(--text-muted\)\]">\$0\.00/g)).toHaveLength(2);
  expect(html).not.toMatch(/Unpaid USD|Monday UTC|Email set|>Rail</);
});

it("keeps creator search, all filters and both creation paths available on an empty roster", () => {
  const html = render([]);
  for (const label of ["Search creators", "All creators", "Ready to pay", "Held", "Portal active", "Import CSV", "Add creator"]) {
    expect(html).toContain(label);
  }
  expect(html).toContain("Add a creator or import a CSV");
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

function undoButton(node: React.ReactNode): (() => void) | undefined {
  if (!React.isValidElement<{ children?: React.ReactNode; onClick?: () => void }>(node)) return;
  if (node.type === "button" && node.props.children === "Undo") return node.props.onClick;
  return React.Children.toArray(node.props.children).map(undoButton).find(Boolean);
}

it.each(["verified", "missing", "pending"] as const)("undo restores %s using the saved status as the lock", async previous => {
  vi.useFakeTimers();
  const confirm = vi.fn();
  vi.stubGlobal("window", { confirm });
  const saved = vi.fn();
  const next = previous === "verified" ? "missing" : "verified";
  const change = { id: "creator", handle: "@kai", previous, next, previousForm: "w8ben", nextForm: "w8ben" } as const;
  vi.mocked(toggleW9).mockResolvedValue({ ok: true, message: "Updated" });
  const notice = await saveW9(change, false, saved);
  expect(confirm).not.toHaveBeenCalled();
  expect(toggleW9).toHaveBeenCalledWith({ id: change.id, previous, next, previousForm: "w8ben", nextForm: "w8ben" });
  expect(saved).toHaveBeenCalledOnce();
  expect(notice.expiresAt).toBe(Date.now() + 8000);
  const restore = vi.fn((reverse: typeof notice.undo) => saveW9(reverse!, true, saved));
  const dismiss = vi.fn();
  const toast = RosterToast({ notice, restore, dismiss });
  expect(renderToStaticMarkup(toast)).toMatch(/role="status" aria-live="polite".*>Undo<\/button>/);
  vi.advanceTimersByTime(7999);
  const click = undoButton(toast)!;
  click();
  const restored = await restore.mock.results[0].value;
  expect(toggleW9).toHaveBeenLastCalledWith({ id: change.id, previous: next, next: previous, previousForm: "w8ben", nextForm: "w8ben" });
  expect(restored.text).toContain("Restored");
  expect(restored.undo).toBeUndefined();
  vi.advanceTimersByTime(1);
  click();
  expect(dismiss).toHaveBeenCalledOnce();
  expect(restore).toHaveBeenCalledOnce();
});

it("does not update the row or offer Undo for a stale W-9 write", async () => {
  vi.mocked(toggleW9).mockResolvedValueOnce({ ok: false, message: "Refresh the roster." });
  const saved = vi.fn();
  const notice = await saveW9({ id: "creator", handle: "@kai", previous: "missing", next: "verified", previousForm: "w9", nextForm: "w9" }, false, saved);
  expect(saved).not.toHaveBeenCalled();
  expect(notice.undo).toBeUndefined();
  expect(notice.text).toContain("Refresh");
});

it("combines each tax form and status into a single semantic pill", () => {
  const html = render(creators.map((row, i) => ({ ...row, tax_form_type: (["w9", "w8ben", "w8bene"] as const)[i] })));
  expect(html).toContain('class="cr-pill-ok">W-9 · Verified');
  expect(html).toContain('class="cr-pill-held">W-8BEN · Missing');
  expect(html).toContain('class="cr-pill-held">W-8BEN-E · Pending');
  expect(html).not.toContain(">Mark missing</button>");
  expect(html.match(/>Verify<\/button>/g)).toHaveLength(2);
});

it("preserves agency routing and encodes the creator and default campaign", () => {
  expect(creatorSubmitPath("/submit", creators[0], [])).toBe("/submit?creator=%40kai0");
  const creator = { ...creators[0], default_campaign_id: "studio" };
  const campaign = { id: "studio", client_name: "Kai & Co", monthly_retainer_cents: 0, base_rate_cents: 0, streak_bonus_cents: 0 };
  expect(creatorSubmitPath("/submit?agency=abc", creator, [campaign]))
    .toBe("/submit?agency=abc&creator=%40kai0&campaign=Kai+%26+Co");
});
