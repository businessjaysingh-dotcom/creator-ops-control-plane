import React from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import PayoutsView from "@/app/app/_views/PayoutsView";
import { runWeeklyPayoutAudit, type CreatorPayoutInput } from "../payout-engine";
import { buildLines, fingerprint, payoutCsv } from "../payout-close";
import { payoutPreflight } from "../payout-preflight";

vi.mock("../session", () => ({ workspace: async () => ({ db, orgId, org: { name: "Agency" } }) }));
vi.mock("../audit", () => ({ weeklyAudit: async () => current }));
vi.mock("@/app/app/actions", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));

const orgId = "agency";
const id = "11111111-1111-4111-8111-111111111111";
const video = "22222222-2222-4222-8222-222222222222";
const campaign = "33333333-3333-4333-8333-333333333333";
const batch = { id: "old", org_id: orgId, period_label: "Week of 2026-11-30", status: "approved", posting_lines: null };
const entry = { org_id: orgId, batch_id: batch.id, creator_id: id, submission_id: "old-video", amount_cents: 500 };
const creator: CreatorPayoutInput = {
  id, displayName: "Kai", handle: "@kai", payoutRail: "wise", payoutLast4: "1234", w9Status: "verified",
  streakDays: 1, streakTarget: 7, streakBonusCents: 200, baselineEngagementRate: 0.04,
  videos: [{ id: video, clipTitle: "Packing", clientName: "Studio", qaStatus: "approved",
    baseRateCents: 1000, views: 10, likes: 0, shares: 0, comments: 0 }],
};

function audit(creators = [creator]) {
  return {
    roster: creators.map(c => ({ id: c.id, handle: c.handle, display_name: c.displayName,
      email: "kai@example.org", w9_status: c.w9Status })),
    orgId, conflictingRates: false, unlinked: 0,
    approvals: creators.flatMap(c => c.videos.map(v => ({ id: v.id, video_sha256: v.videoSha256 ?? null }))),
    summary: runWeeklyPayoutAudit({ periodLabel: "Week of 2026-12-07", creators }),
  };
}
let current = audit();
const savedBatches: object[] = [];
const db = {
  from(table: string) {
    return {
      select() { return this; },
      eq(field: string, value: string) {
        expect([field, value]).toEqual(["org_id", orgId]);
        return this;
      },
      order() { return this; },
      range: async () => {
        expect(["ledger_entries", "payout_batches", "payout_chases", "legal_payees"]).toContain(table);
        const data = table === "payout_batches" ? savedBatches : [];
        return { data, count: data.length };
      },
    };
  },
};
beforeEach(() => { vi.stubGlobal("React", React); current = audit(); savedBatches.length = 0; });
afterEach(() => vi.unstubAllGlobals());

it("renders one clear checklist before a clean draft and leaves both CSV formats unchanged", async () => {
  const dots = "44444444-4444-4444-8444-444444444444";
  const secondVideo = "55555555-5555-4555-8555-555555555555";
  current = audit([creator, { ...creator, id: dots, payoutRail: "dots", handle: "@lee",
    videos: [{ ...creator.videos[0], id: secondVideo }] }]);
  const lines = () => buildLines(current.summary,
    [{ id, email: "kai@example.org" }, { id: dots, email: "lee@example.org" }],
    [{ id: video, campaign_id: campaign }, { id: secondVideo, campaign_id: campaign }]);
  const before = structuredClone(current);
  const outputs = () => [fingerprint(lines()), payoutCsv(batch.id, "wise", lines()), payoutCsv(batch.id, "dots", lines())];
  const saved = outputs();
  expect(payoutPreflight(orgId, current, [], [])).toEqual([]);
  const html = render(await PayoutsView());
  expect(html).toMatch(/Friday preflight.*Nothing to fix.*Ready to save this week&#x27;s draft batch.*Creator payouts.*Save draft batch/);
  expect(html.match(/Friday preflight/g)).toHaveLength(1);
  expect(current).toEqual(before);
  expect(outputs()).toEqual(saved);
});

it("orders all six checks, including a hash shared by an unlinked approval", async () => {
  const held = { ...creator, w9Status: "missing" as const,
    videos: [{ ...creator.videos[0], videoSha256: "abc", views: 600000 }] };
  const zero = { ...creator, id: "other", handle: "@other", videos: [{ ...creator.videos[0], id: "zero", baseRateCents: 0 }] };
  current = { ...audit([held, zero]), conflictingRates: true, unlinked: 2 };
  current.approvals.push({ id: "unlinked", video_sha256: "abc" }, { id: "unlinked2", video_sha256: null });
  const before = structuredClone(current);
  const items = payoutPreflight(orgId, current, [], []);
  expect(items.map(i => [i.badge, i.action, i.href])).toEqual([
    ["Blocking", "Edit rates in Roster", "/app?view=roster#campaigns"],
    ["Blocking", "Link in Daily QA", "/app?view=qa"],
    ["Blocking", "Check in Daily QA", "/app?view=qa"],
    ["Held", "Review tax form", "/app/creators/" + id],
    ["Held", "Check Watchlist", "/app?view=watch"],
    ["Advisory", "Check creator", "/app/creators/other"],
  ]);
  expect(items[1].reason).toContain("2 approved clips");
  expect(items[2].reason).toContain("same video");
  expect(items[3].reason).toContain("@kai");
  expect(items[5].reason).toContain("$0.00");
  const html = render(await PayoutsView());
  expect(html).not.toContain("Save draft batch");
  for (const item of items) expect(html.split(item.action)).toHaveLength(2);
  expect(current).toEqual(before);
});

it("flags a posted submission once across multiple ledger lines and ignores unrelated workspaces", () => {
  const posted = { ...entry, submission_id: video };
  const checks = payoutPreflight(orgId, current, [batch], [posted, posted]);
  expect(checks).toMatchObject([{ href: "/app?view=qa", badge: "Blocking", reason: "1 approved clip is already in a saved batch." }]);
  expect(payoutPreflight(orgId, current, [batch], [{ ...posted, org_id: "foreign" }])).toEqual([]);
  expect(payoutPreflight(orgId, current, [{ ...batch, org_id: "foreign" }], [posted])).toEqual([]);
  expect(() => payoutPreflight("foreign", current, [], [])).toThrow("workspace");
});

it("sends multiple W-9 holds to Held, permits saving and keeps null hashes distinct", async () => {
  const missing = { ...creator, w9Status: "pending" as const };
  current = audit([missing, { ...missing, id: "second", handle: "@lee", videos: [{ ...creator.videos[0], id: "b" }] }]);
  const items = payoutPreflight(orgId, current, [], []);
  expect(items).toMatchObject([{ href: "/app?view=roster&filter=Held", badge: "Held" }]);
  expect(items[0].reason).toContain("2 creators");
  expect(render(await PayoutsView())).toContain("Save draft batch");
});

it("uses the creator’s prior batch totals, excludes the current week and compares strictly above twice the mean", () => {
  current = audit([{ ...creator, w9Status: "missing" }]);
  const batches = [batch, { ...batch, id: "older", period_label: "Week of 2026-11-23" },
    { ...batch, id: "same", period_label: current.summary.periodLabel }];
  const history = [
    { ...entry, amount_cents: 100 }, { ...entry, amount_cents: 200 },
    { ...entry, batch_id: "same", amount_cents: 1 }, { ...entry, creator_id: "other", amount_cents: 20000 },
  ];
  const checks = (amount_cents: number) => payoutPreflight(orgId, current, batches,
    [...history, { ...entry, batch_id: "older", amount_cents }]);
  expect(checks(700)).toHaveLength(1);
  expect(checks(699)[1]).toMatchObject({ href: "/app/creators/" + id, badge: "Advisory" });
  expect(checks(699)[1].reason).toContain("$10.00");
  expect(payoutPreflight(orgId, current, batches, [])).toHaveLength(1);
});

it("counts a prior draft once and leaves advisory-only weeks savable", async () => {
  const lines = buildLines(current.summary, [{ id, email: "kai@example.org" }], [{ id: video, campaign_id: campaign }]);
  const draft = { ...batch, status: "draft", posting_lines: [{ ...lines[0], amount_cents: 100 }] };
  expect(payoutPreflight(orgId, current, [draft], [])).toMatchObject([{ badge: "Advisory" }]);
  expect(payoutPreflight(orgId, current, [draft], [entry])).toEqual([]);
  current = audit([{ ...creator, videos: [...creator.videos, { ...creator.videos[0], id: "zero", baseRateCents: 0 }] }]);
  expect(render(await PayoutsView())).toContain("Save draft batch");
});


it.each(["w8ben", "w8bene"] as const)("uses the recorded %s form without changing eligibility", async taxFormType => {
  const name = taxFormType === "w8ben" ? "W-8BEN" : "W-8BEN-E";
  current = audit([{ ...creator, taxFormType, w9Status: "verified" }]);
  expect(current.summary.creators[0]).toMatchObject({ taxHeldCents: 0, readyToPayCents: 1000 });
  expect(payoutPreflight(orgId, current, [], [])).toEqual([]);
  current = audit([{ ...creator, taxFormType, w9Status: "missing" }]);
  expect(current.summary.creators[0]).toMatchObject({ taxHeldCents: 1000, readyToPayCents: 0,
    holdSummary: expect.stringContaining(name) });
  expect(current.summary.creators[0].holdSummary).not.toContain("W-9");
  const html = render(await PayoutsView());
  expect(html).toContain("Missing tax form verification");
  expect(html).toContain(`Review ${name}`);
  expect(html).toContain(`@kai (${name})`);
  expect(html).not.toContain("W-9");
});

it("groups totals and omits zero views and zero milestones independently", async () => {
  const clip = current.summary.creators[0].videos[0];
  clip.views = 0;
  const html = render(await PayoutsView());
  expect(html.match(/class="cr-money /g)).toHaveLength(3);
  expect(html).toContain('class="cents">.00');
  expect(html).toContain(">$10.00 base</span>");
  expect(html).not.toMatch(/0 views|0.00 milestone/);
  clip.views = 10;
  expect(render(await PayoutsView())).toContain("10 views · $10.00 base</span>");
  clip.milestoneCents = 250;
  expect(render(await PayoutsView())).toContain("10 views · $10.00 base · $2.50 milestone");
});

it("points from a clear week to the saved tax hold and shows the recipient before the disclosure", async () => {
  const posting_lines = buildLines(audit([{ ...creator, w9Status: "missing" }]).summary,
    [{ id, email: "kai@example.org" }], [{ id: video, campaign_id: campaign }]);
  savedBatches.push({ ...batch, posting_lines, held_cents: 1000, total_cents: 1000, ready_cents: 0 });
  const html = render(await PayoutsView());
  expect(html).toContain("Saved batches below still have holds.");
  const section = html.split('id="saved-batches"')[1];
  expect(section).toContain("<details");
  const visible = section.split("<details")[0];
  expect(visible).toContain("/app/creators/" + id);
  expect(visible).toMatch(/Kai.*\$10\.00 held.*Tax form needed/);
});
