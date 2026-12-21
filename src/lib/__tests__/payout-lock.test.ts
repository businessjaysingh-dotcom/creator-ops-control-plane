import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST as draft } from "@/app/api/payouts/audit/route";
import { POST as approve } from "@/app/api/payouts/approve/route";
import { lockPayoutViews } from "@/app/app/view-sync-actions";
import { weeklyAudit } from "../audit";
import { computeLedgerIdempotencyKey } from "../payout-engine";
import { fingerprint, snapshot, type Line } from "../payout-close";
import { getSupabaseAdmin } from "../supabase-admin";

vi.mock("server-only", () => ({}));
vi.mock("../org-connections", () => ({ orgConnections: async () => ({ slack: null }) }));
vi.mock("../session", () => ({
  workspace: async () => ({ db: getSupabaseAdmin(), orgId, user: { id: owner } }),
}));

const orgId = randomUUID(), owner = randomUUID(), campaign = randomUUID(), creator = randomUUID();
const clip = randomUUID(), post = randomUUID(), batch = randomUUID();
const monday = "2026-12-07";
const scope = { org_id: orgId, owner_user_id: owner };
const rule = { org_id: orgId, campaign_id: campaign, base_per_clip_cents: 7777, min_view_floor: 1000,
  cpm_cents_per_1k: 50, cpm_cap_cents: 600, payout_window_days: 14,
  milestones_json: [{ views: 5000, bonus_cents: 200 }, { views: 10000, bonus_cents: 500 }] };
const original = { ...scope, id: clip, creator_id: creator, campaign_id: campaign, clip_title: "Hook",
  qa_status: "approved", reviewed_at: "2026-12-13T23:59:59.999Z", views: 30000, likes: 3000, comments: 4, shares: 8 };
const sample = { views: 15400, likes: 250, comments: 11, shares: 15, views_4h_delta: 480,
  source: "youtube_api", captured_at: "2026-12-14T01:00:00Z", capture_status: "ok" };
const base = { creator_id: creator, submission_id: clip, campaign_id: campaign, entry_type: "base_video",
  amount_cents: 1000, status: "approved", email: "kai@example.org", name: "Kai", rail: "wise" };

type Row = Record<string, unknown>;
let tables: Record<string, Row[]>;
let locks: Row[];
let writes: string[];
let failMark: boolean;
let posted: Line[] | undefined;
let trackingQuery: URLSearchParams;
const json = (body: unknown) => Response.json(body);
const send = (body: object) => new Request("https://local.invalid", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
});
const save = (refresh?: string) => draft(send({ monday, refresh }));

beforeEach(() => {
  locks = [];
  writes = [];
  failMark = false;
  posted = undefined;
  tables = {
    creators: [{ ...scope, id: creator, handle: "@kai", display_name: base.name, w9_status: "verified",
      email: base.email, payout_rail: base.rail, streak_days: 0, streak_target: 21, baseline_engagement_rate: 0.04 }],
    campaigns: [{ ...scope, id: campaign, client_name: "Launch", base_rate_cents: 1000, streak_bonus_cents: 100 }],
    legal_payees: [], campaign_payout_rules: [rule], payout_batches: [],
    video_submissions: [original, { ...original, id: randomUUID(), qa_status: "pending_qa" },
      { ...original, id: randomUUID(), reviewed_at: "2026-12-14T00:00:00.000Z" },
      { ...original, id: randomUUID(), org_id: randomUUID() }],
    live_posts: [{ id: post, org_id: orgId, campaign_id: campaign, submission_id: clip, status: "live_tracking",
      sync_locked_at: null, next_sync_at: "2026-12-14T04:00:00Z", locked: locks, good: [sample], latest: [sample] }],
  };
  tables.live_posts.push({ ...tables.live_posts[0], org_id: randomUUID(), id: randomUUID() });
  vi.stubEnv("SUPABASE_URL", "https://db.invalid");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", randomUUID());
  // Exercise request filters, response cardinality and the two app routes via the real client.
  vi.stubGlobal("fetch", async (input: URL, init: RequestInit) => {
    const url = new URL(String(input));
    const name = url.pathname.split("/").pop()!;
    const params = url.searchParams;
    const body = init.body ? JSON.parse(String(init.body)) : null;
    if (name === "cadence_post_batch") {
      posted = body.p_lines;
      return json("posted");
    }
    if (init.method === "POST") {
      writes.push(name);
      if (name === "post_metric_snapshots") locks.push(body);
      else tables[name].push({ ...body, id: batch, status: "draft" });
      return json({ id: batch });
    }
    let rows = tables[name];
    for (const [key, filter] of params) {
      if (key.includes(".")) continue;
      if (filter.startsWith("eq.")) rows = rows.filter(r => r[key] === filter.slice(3));
      if (filter === "is.null") rows = rows.filter(r => r[key] === null);
      if (filter.startsWith("gte.")) rows = rows.filter(r => String(r[key]) >= filter.slice(4));
      if (filter.startsWith("lt.")) rows = rows.filter(r => String(r[key]) < filter.slice(3));
    }
    if (init.method === "PATCH") {
      writes.push(name);
      if (name === "live_posts" && failMark) return new Response(null, { status: 503 });
      rows.forEach(row => Object.assign(row, body));
    } else if (name === "live_posts") trackingQuery = params;
    if (new Headers(init.headers).get("accept")?.includes("vnd.pgrst.object")) return json(rows[0]);
    return Response.json(rows, { headers: { "Content-Range": "0-" + (rows.length - 1) + "/" + rows.length } });
  });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it("freezes only this org's approval week, once, preserving metrics and stopping sync", async () => {
  expect((await lockPayoutViews({ monday: "2026-12-08" })).ok).toBe(false);
  expect((await lockPayoutViews({ monday })).ok).toBe(true);
  expect((await lockPayoutViews({ monday })).ok).toBe(true);
  expect(Object.fromEntries(trackingQuery)).toMatchObject({
    org_id: "eq." + orgId, submission_id: "in.(" + clip + ")",
    "locked.org_id": "eq." + orgId, "locked.is_lock_snapshot": "eq.true",
    "good.org_id": "eq." + orgId, "good.capture_status": "eq.ok", "good.limit": "1",
    "good.order": "captured_at.desc,id.desc", "latest.org_id": "eq." + orgId, "latest.limit": "1",
  });
  expect(locks).toEqual([{ ...sample, org_id: orgId, live_post_id: post, is_lock_snapshot: true }]);
  expect(tables.live_posts[0]).toMatchObject({ status: "locked_verified", sync_locked_at: expect.any(String), next_sync_at: null });
  expect(tables.live_posts[1].sync_locked_at).toBeNull();
  expect(writes).toEqual(["post_metric_snapshots", "live_posts"]);
});

it("combines tiers and capped CPM once, keeps the campaign base and reuses the lock on refresh and approval", async () => {
  expect((await save()).status).toBe(200);
  const saved = tables.payout_batches[0];
  const lines = snapshot.parse(saved.posting_lines);
  expect(saved).toMatchObject({ total_cents: 2300, ready_cents: 2300, held_cents: 0 });
  expect(lines).toEqual([base, { ...base, entry_type: "view_milestone", amount_cents: 1300,
    performance: { views: sample.views, milestone_cents: 700, cpm_cents: 600, unavailable: false,
      milestone_keys: [5000, 10000].map(n => computeLedgerIdempotencyKey(["view_milestone", orgId, clip, n])) } }]);
  tables.live_posts[0].good = [{ ...sample, views: 250000 }];
  tables.live_posts[0].latest = [{ capture_status: "unavailable" }];
  expect((await save(batch)).status).toBe(200);
  expect(saved.posting_lines).toEqual(lines);
  expect((await approve(send({ batchId: batch, confirmed: "yes", digest: fingerprint(lines) }))).status).toBe(200);
  expect(posted).toEqual(lines);
  expect(locks).toHaveLength(1);
});

it.each(["capture", "status"])("holds last good performance without locking on unavailable %s", async source => {
  const tracked = tables.live_posts[0];
  if (source === "capture") tracked.latest = [{ capture_status: "unavailable" }];
  else tracked.status = "missing_or_privated";
  expect((await save()).status).toBe(200);
  expect(writes).toEqual(["payout_batches"]);
  expect(tables.payout_batches[0]).toMatchObject({
    total_cents: 2300, ready_cents: 1000, held_cents: 1300,
    posting_lines: [base, { status: "hold_for_audit", amount_cents: 1300,
      entry_type: "view_milestone", performance: { unavailable: true, views: sample.views } }],
  });
});

it("preserves the tax hold on base while putting unavailable performance under review", async () => {
  tables.creators[0].w9_status = "pending";
  tables.live_posts[0].status = "missing_or_privated";
  expect((await save()).status).toBe(200);
  expect(tables.payout_batches[0]).toMatchObject({ ready_cents: 0, held_cents: 2300,
    posting_lines: [{ status: "missing_w9" }, { status: "hold_for_audit" }] });
});

it("fails closed on missing evidence, a zero-value unavailable hold, missing links or a foreign draft", async () => {
  expect((await save(randomUUID())).status).toBe(409);
  const tracked = tables.live_posts[0];
  tracked.status = "missing_or_privated";
  tracked.good = [];
  expect((await save()).status).toBe(409);
  tracked.good = [{ ...sample, views: 20 }];
  expect((await save()).status).toBe(409);
  tables.live_posts = [];
  const preview = await weeklyAudit(monday);
  expect(preview.trackingIssue).toMatch(/tracked post/);
  expect(preview.summary.creators[0].videos[0].milestoneCents).toBe(0);
  expect((await save()).status).toBe(409);
  expect(writes).toEqual([]);
});

it("rejects a failed lock, then completes a partial write without taking a second snapshot", async () => {
  failMark = true;
  expect((await save()).status).toBe(409);
  expect(tables.payout_batches).toEqual([]);
  expect(locks).toHaveLength(1);
  failMark = false;
  tables.live_posts[0].good = [{ ...sample, views: 13 }];
  expect((await save()).status).toBe(200);
  expect(locks).toHaveLength(1);
  expect(tables.payout_batches[0].ready_cents).toBe(2300);
});

it("refuses to settle unlocked estimates or silently revert to a live count when a lock is missing", async () => {
  expect((await weeklyAudit(monday, "settle")).trackingIssue).toBeTruthy();
  tables.live_posts[0].sync_locked_at = sample.captured_at;
  expect((await save()).status).toBe(409);
  expect(writes).toEqual([]);
});

it("preserves the original flat-rate lines including the legacy 25k bonus", async () => {
  tables.campaign_payout_rules = [];
  expect((await save()).status).toBe(200);
  expect(tables.payout_batches[0]).toMatchObject({ total_cents: 18000, ready_cents: 18000, held_cents: 0 });
  expect(tables.payout_batches[0].posting_lines).toEqual([base, { ...base, entry_type: "view_milestone", amount_cents: 17000 }]);
});
