import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import RosterWorkspace from "@/app/app/_views/RosterWorkspace";
import { filterRoster, livePostUrl, rosterRows, weekStart, withPacing, type Creator } from "../roster";

vi.mock("@/app/app/roster-actions", () => ({}));
beforeAll(() => vi.stubGlobal("React", React));
afterAll(() => vi.unstubAllGlobals());

const now = new Date("2026-12-16T12:00:00Z");
const monday = "2026-12-14T00:00:00Z";
const sunday = "2026-12-13T23:59:59Z";
const future = "2026-12-17T00:00:00Z";
const campaigns = [4, 2, 0].map((weekly_clip_target, i) => ({
  id: String(i), client_name: "Client " + i, monthly_retainer_cents: 0, base_rate_cents: 0,
  streak_bonus_cents: 0, weekly_clip_target,
}));
const creator: Creator = { id: "a", handle: "@alex", email: "alex@example.org", display_name: "Alex",
  payout_rail: "wise", w9_status: "verified", weekly_clip_target: null, default_campaign_id: null };
const clip = { creator_id: "a", qa_status: "approved", campaign_id: "0", submitted_at: monday,
  reviewed_at: monday, live_post_url: "https://example.org/post" };
const fresh = { ...clip, submitted_at: now.toISOString(), reviewed_at: now.toISOString(),
  campaign_id: "1", live_post_url: "https://example.org/latest" };

it("resolves creator, default, latest linked upload, sole campaign, then zero", () => {
  const resolve = (overrides: Partial<Creator>, clips = [clip, fresh], clients = campaigns) =>
    rosterRows([{ ...creator, ...overrides }], clips, [], clients, now)[0].weeklyTarget;
  expect(resolve({ weekly_clip_target: 3, default_campaign_id: "0" })).toBe(3);
  expect(resolve({ weekly_clip_target: 0, default_campaign_id: "0" })).toBe(0);
  expect(resolve({ default_campaign_id: "0" })).toBe(4);
  expect(resolve({ default_campaign_id: "2" })).toBe(0);
  expect(resolve({ default_campaign_id: "1" }, [])).toBe(2);
  expect(resolve({}, [fresh, clip])).toBe(2);
  expect(resolve({}, [clip, { ...fresh, campaign_id: "outside" }])).toBe(4);
  expect(resolve({}, [], campaigns.slice(0, 1))).toBe(4);
  expect(resolve({}, [])).toBe(0);
  expect(resolve({}, [{ ...clip, submitted_at: sunday }])).toBe(0);
});

it("requires an upload and approval since Monday and never synthesizes a missing review", () => {
  expect(weekStart(now).toISOString()).toBe(new Date(monday).toISOString());
  const [row] = rosterRows([creator], [
    clip, { ...clip, submitted_at: sunday }, { ...clip, reviewed_at: null },
    { ...clip, reviewed_at: sunday }, { ...clip, reviewed_at: future },
    { ...clip, submitted_at: future }, { ...clip, submitted_at: "invalid" },
    { ...clip, qa_status: "pending_qa" }, { ...clip, qa_status: "pending_qa", submitted_at: sunday },
    { ...clip, qa_status: "revision_requested" }, { ...clip, qa_status: "rejected_duplicate" },
  ], [], campaigns, now);
  expect(row).toMatchObject({ approved: 1, pending: 1, weeklyTarget: 4, behindPace: true });
});

it.each([null, undefined, "", "javascript:alert(1)", "http://example.org", "//example.org",
  "https:example.org", "https:///example.org", "https://", "https://user@example.org",
  "https://bad host", "https://bad\\host", "https://bad\nhost"])("omits invalid post %j", value => {
  expect(livePostUrl(value)).toBeNull();
});

it("chooses the latest valid posted link independently of the latest campaign", () => {
  expect(rosterRows([creator], [clip, fresh], [], campaigns, now)[0].livePost).toBe(fresh.live_post_url);
  expect(rosterRows([creator], [{ ...fresh, live_post_url: "javascript:bad" }, clip], [], campaigns, now)[0])
    .toMatchObject({ weeklyTarget: 2, livePost: clip.live_post_url });
  expect(rosterRows([creator], [{ ...clip, submitted_at: sunday }], [], campaigns, now)[0].livePost).toBeNull();
});

it("counts only approved posts even when a pending clip has a newer link", () => {
  const [row] = rosterRows([creator], [clip, { ...fresh, qa_status: "pending_qa" },
    { ...fresh, live_post_url: null }], [], campaigns, now);
  expect(row).toMatchObject({ approved: 2, posted: 1, livePost: clip.live_post_url });
});

it("shows safe portal links when a live post is absent", () => {
  const proof = { ...clip, live_post_url: null, analytics_proof_url: "https://example.org/proof" };
  const creators = rosterRows([creator], [proof], [], campaigns, now);
  const html = renderToStaticMarkup(React.createElement(RosterWorkspace, { creators, campaigns }));
  expect(html).toContain('href="https://example.org/proof"');
  expect(rosterRows([creator], [{ ...proof, analytics_proof_url: "http://unsafe.test" }], [], campaigns, now)[0].livePost).toBeNull();
  expect(rosterRows([creator], [{ ...proof, live_post_url: clip.live_post_url }], [], campaigns, now)[0].livePost).toBe(clip.live_post_url);
});

it("renders real ratios, pending counts, one safe link and the same count as the behind filter", () => {
  const rows = rosterRows([creator,
    { ...creator, id: "b", handle: "@bee", default_campaign_id: "1" },
    { ...creator, id: "c", handle: "@cee", weekly_clip_target: 0 },
    { ...creator, id: "d", handle: "@dee", weekly_clip_target: 1 },
  ], [clip, { ...clip, qa_status: "pending_qa" }, { ...clip, creator_id: "d", live_post_url: null }],
  [], campaigns, now);
  expect(filterRoster(rows, "Behind pace", "").map(row => row.id)).toEqual(["a", "b"]);
  expect(filterRoster(rows, "Behind pace", "@bee").map(row => row.id)).toEqual(["b"]);
  const render = (creators: typeof rows) => renderToStaticMarkup(React.createElement(RosterWorkspace, { creators, campaigns }));
  const html = render(rows);
  for (const label of ["Clips this week", "1 / 4", "1 pending", "0 / 2", "0 approved", "1 / 1",
    "2 behind pace", "Behind pace (2)", "4 clips / week", "No weekly target"]) expect(html).toContain(label);
  expect(html).not.toContain("0 pending");
  expect(html.match(/>Posted/g)).toHaveLength(1);
  expect(html).toContain("Not posted yet");
  expect(html).toContain('href="https://example.org/post" target="_blank" rel="noopener noreferrer"');
  expect(render(rows.slice(2))).not.toMatch(/roster-pace|>Posted/);
  expect(withPacing(rows, [{ ...campaigns[0], weekly_clip_target: 1 }])[0].behindPace).toBe(false);
});
