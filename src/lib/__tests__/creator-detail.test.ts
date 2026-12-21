import CreatorDetailClient from "@/app/app/creators/[id]/CreatorDetailClient";
import { TaxControl, RosterToast, saveW9 } from "@/app/app/_views/CreatorControls";
import { toggleW9 } from "@/app/app/roster-actions";
import RecordEditor from "@/components/RecordEditor";
import React from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import CreatorDetail from "@/app/app/creators/[id]/page";
import RosterWorkspace from "@/app/app/_views/RosterWorkspace";
import { rosterHref, rosterRows, rosterState, type RosterQuery } from "../roster";

vi.mock("server-only", () => ({}));
vi.mock("../session", () => ({ workspace: async () => ({ db, orgId }) }));
vi.mock("../submissions-store", () => ({ missingPosterColumn: (e: { code: string }) => e.code === "42703" }));
vi.mock("@/app/app/roster-actions", () => ({ toggleW9: vi.fn(), saveRecord: vi.fn() }));
vi.mock("next/navigation", () => ({ notFound: () => { throw Error("404"); } }));

const id = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
const orgId = "mine";
const creator = { id, org_id: orgId, display_name: "Kai Lee", handle: "@kai", email: "kai@example.org",
  w9_status: "pending", payout_rail: "wise", weekly_clip_target: 4 } as const;
const now = new Date().toISOString();
const scoped = { org_id: orgId, creator_id: id };
const tables: Record<string, object[]> = {
  legal_payees: [{ id, org_id: orgId, primary_handle: creator.handle, tax_form_type: "w8ben" }],
  creators: [creator, { ...creator, id: other, org_id: "theirs" }],
  campaigns: [{ id: "c", org_id: orgId, client_name: "Studio" }],
  social_accounts: [
    { ...scoped, id: "acct1", platform: "youtube", handle: "kai", last_post_views: 0, stall_flagged: true,
      live_posts: [{ id: "latest", platform: null, status: "live_tracking", sync_locked_at: null }] },
    { ...scoped, id: "acct2", platform: "instagram", handle: "@kai.studio", last_post_views: null, stall_flagged: false },
    { ...scoped, id: "acct3", creator_id: other, platform: "tiktok", handle: "unrelated" },
    { ...scoped, id: "acct4", org_id: "theirs", platform: "instagram", handle: "foreign" },
  ],
  video_submissions: [
    { ...scoped, id: "a", clip_title: "Unboxing", qa_status: "approved", campaign_id: "c",
      submitted_at: now, duration_seconds: 76, reviewed_at: now, poster_url: "private", live_post_url: "https://example.org/post", analytics_proof_url: "https://ignored.example.org" },
    { ...scoped, id: "b", clip_title: "Packing", qa_status: "revision_requested",
      submitted_at: now, duration_seconds: 30, qa_flags_json: { durationKnown: false },
      review_note: "Show the label", live_post_url: "http://unsafe.test" },
    { ...scoped, id: "c", clip_title: "Opener", qa_status: "pending_qa", live_post_url: null, analytics_proof_url: "https://example.org/proof" },
    { ...scoped, id: "d", clip_title: "Copy", qa_status: "rejected_duplicate", analytics_proof_url: "http://unsafe.test/proof" },
    { ...scoped, creator_id: other, clip_title: "Unrelated" },
  ],
  ledger_entries: [
    { ...scoped, id: "1", payout_batches: { period_label: "Week of 2026-12-07" },
      entry_type: "base_video", status: "approved", amount_cents: 2500 },
    { ...scoped, id: "2", entry_type: "view_milestone", status: "hold_for_audit", amount_cents: 1000, hold_reason: "Review spike" },
    { ...scoped, id: "3", entry_type: "streak_bonus", status: "paid", amount_cents: 1200 },
    { ...scoped, org_id: "theirs", amount_cents: 99999 },
  ],
};
let failure = "";
const db = { from: vi.fn((table: string) => {
  let rows = tables[table];
  let fields = "";
  return {
    select(value: string) { fields = value; return this; },
    eq(key: string, value: string) {
      if (!key.includes(".")) rows = rows.filter(row => Reflect.get(row, key) === value);
      return this;
    },
    not() { return this; },
    limit() { return this; },
    order(key: string, options?: { ascending: boolean }) {
      if (["created_at", "submitted_at"].includes(key)) expect(options?.ascending).toBe(false);
      return this;
    },
    async range() {
      if (failure && /poster_url|weekly_clip_target/.test(fields)) return { error: { code: failure } };
      return { count: rows.length, data: rows.map(row => Object.fromEntries(Object.entries(row)
        .filter(([key]) => fields.includes(key)))) };
    },
  };
}) };
const page = (value = id, query: RosterQuery = {}) =>
  CreatorDetail({ params: Promise.resolve({ id: value }), searchParams: Promise.resolve(query) });
beforeEach(() => { vi.stubGlobal("React", React); vi.stubEnv("YOUTUBE_API_KEY", ""); failure = ""; });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.clearAllMocks(); });

it("returns 404 before loading histories for invalid and foreign IDs", async () => {
  await expect(page("bad")).rejects.toThrow("404");
  expect(db.from).not.toHaveBeenCalled();
  await expect(page(other)).rejects.toThrow("404");
  expect(db.from).not.toHaveBeenCalledWith("ledger_entries");
  expect(db.from).not.toHaveBeenCalledWith("video_submissions");
});

it("round trips only known filters and preserves the original search", async () => {
  const query = { filter: "Behind pace", q: " Kai " };
  const roster = render(React.createElement(RosterWorkspace, { initial: rosterState(query),
    creators: rosterRows([creator], [], []), campaigns: [] }));
  expect(roster).toContain('/app/creators/' + id + '?filter=Behind+pace&amp;q=+Kai+');
  expect(render(await page(id, query))).toContain("/app?view=roster&amp;filter=Behind+pace&amp;q=+Kai+");
  expect(rosterHref({ filter: "__proto__", q: "a+b&c" })).toBe("/app?view=roster&q=a%2Bb%26c");
  expect(rosterState({ filter: ["Held"], q: ["x"] })).toEqual({ filter: "All", q: "" });
});

it("renders scoped history, notes, real balances and the creator controls", async () => {
  const html = render(await page());
  expect(html).toMatch(/@kai.*Edit creator.*Wise.*1 \/ 4.*kai@example.org.*Verify W-8BEN for @kai/);
  expect(html).toMatch(/Unpaid.*\$35\.00.*Held.*\$10\.00.*Paid.*\$12\.00/);
  expect(html).toMatch(/Unboxing.*Studio.*Approved.*Posted.*Packing.*Show the label.*Fix requested.*Needs review.*Duplicate/);
  expect(html).toMatch(/Week of 2026-12-07.*Base pay.*\$25\.00.*Approved.*View milestone.*Review spike.*Held.*Streak bonus.*Paid/);
  expect(html).toContain("/api/videos/a/poster");
  expect(html).toContain("Low views, check for shadowban");
  expect(html).toContain("No views synced yet");
  expect(html).toContain("Sync not configured");
  expect(html.match(/Refresh now/g)).toHaveLength(1);
  expect(html).toContain("Remove @kai.studio");
  expect(html).not.toMatch(/@@kai|@foreign|@unrelated/);
  expect(html).toContain(`dateTime="${now}"`);
  expect(html).toMatch(/Unboxing.*1:16.*Packing/);
  expect(html).not.toContain(">0:30<");
  expect(html).toContain('class="cr-pill-held">Pending');
  expect(html).toMatch(/<select[^>]+Tax form for @kai/);
  expect(html).toContain("/app?view=qa");
  expect(html).toContain('href="https://example.org/post"');
  expect(html).toContain('href="https://example.org/proof"');
  expect(html).not.toMatch(/ignored.example.org|unsafe.test|Unrelated|<video|private|999\.99/);
});

it("retries absent 010 and 011 fields but surfaces other read failures", async () => {
  failure = "42703";
  const html = render(await page());
  expect(html).toContain("1 approved");
  expect(html).not.toContain("/poster");
  failure = "42501";
  await expect(page()).rejects.toThrow("consistent workspace");
});

function find(node: React.ReactNode, type: React.ElementType): React.ReactElement | undefined {
  if (!React.isValidElement<{ children?: React.ReactNode }>(node)) return;
  if (node.type === type) return node;
  for (const child of React.Children.toArray(node.props.children)) {
    const match = find(child, type);
    if (match) return match;
  }
}

it("uses the shared eight-second W-9 Undo on the detail page", async () => {
  vi.useFakeTimers();
  try {
    const [row] = rosterRows([creator], [], []);
    const changeTax = vi.fn();
    function Detail() {
      const section = CreatorDetailClient({ creator: row, campaigns: [], paid: 0 });
      expect(find(section, RosterToast)).toBeDefined();
      const control = find(section, TaxControl) as React.ReactElement<React.ComponentProps<typeof TaxControl>>;
      const toggle = TaxControl({ ...control.props, changeTax });
      toggle.props.children[2].props.onClick();
      return section;
    }
    render(React.createElement(Detail));
    vi.mocked(toggleW9).mockResolvedValue({ ok: true, message: "Saved" });
    const result = await saveW9(changeTax.mock.calls[0][0], false, vi.fn());
    expect(result.expiresAt).toBe(Date.now() + 8000);
    expect(result.undo).toEqual({ id, handle: creator.handle, previous: "verified", next: "pending", previousForm: "w9", nextForm: "w9" });
  } finally {
    vi.useRealTimers();
  }
});

it("opens RecordEditor for the current creator and applies saved changes without losing balances", () => {
  const [row] = rosterRows([creator], [], [{ ...scoped, status: "approved", amount_cents: 2500 }]);
  let step = 0;
  // Exercise the detail callbacks in React's server renderer, without a DOM dependency.
  function EditFlow() {
    const section = CreatorDetailClient({ creator: row, campaigns: [], paid: 0 });
    if (step++ === 0) {
      const edit = find(section, "button") as React.ReactElement<React.ComponentProps<"button">>;
      edit.props.onClick!({ detail: 0 } as React.MouseEvent<HTMLButtonElement>);
    } else if (step === 2) {
      const editor = find(section, RecordEditor) as React.ReactElement<React.ComponentProps<typeof RecordEditor>>;
      expect(editor.type).toBe(RecordEditor);
      expect(editor.props.record?.id).toBe(id);
      expect(editor.props.animate).toBe(false);
      editor.props.onClose("Changes saved.", { ...creator, weekly_clip_target: 5 });
    }
    return section;
  }
  expect(render(React.createElement(EditFlow))).toMatch(/Changes saved.*0 \/ 5.*\$25\.00/);
});


it("identifies the actual form on tax holds even when the ledger has a generic reason", async () => {
  tables.ledger_entries.push({ ...scoped, id: "tax", entry_type: "base_video", status: "missing_w9",
    amount_cents: 500, hold_reason: "Tax form verification required" });
  try {
    const html = render(await page());
    expect(html).toContain("W-8BEN verification needed");
    expect(html).not.toContain("W-9 verification needed");
  } finally { tables.ledger_entries.pop(); }
});
