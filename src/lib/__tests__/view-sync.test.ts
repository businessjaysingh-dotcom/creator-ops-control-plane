import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/cron/view-sync/route";
import { refreshPostViews } from "@/app/app/view-sync-actions";
import { middleware } from "@/middleware";
import { getSupabaseAdmin } from "../supabase-admin";
import { capReached, scrapeProvider, syncFailed, youtubeId, youtubeProvider } from "../view-sync/providers";
import { reservePaidCall, runViewSync } from "../view-sync/run";
import { nextSyncAt } from "../view-sync/schedule";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("../session", () => ({ workspace: async () => ({ orgId }) }));

const now = Date.parse("2026-12-21T18:00:00Z");
const iso = (h: number) => new Date(now + h * 3_600_000).toISOString();
const orgId = randomUUID();
const post = {
  id: randomUUID(), org_id: orgId, campaign_id: null, social_account_id: randomUUID(),
  social_accounts: { handle: "kai", org_id: orgId, platform: "youtube" },
  platform: "youtube" as const, handle: "kai", post_url: "https://youtu.be/abcdefghijk",
  published_at: iso(-12), created_at: iso(-120), status: "live_tracking",
  sync_locked_at: null, attribution_window_days: null, sync_error_count: 0,
};
const paid = { ...post, platform: "tiktok" as const, post_url: "https://www.tiktok.com/@kai/video/123",
  social_accounts: { ...post.social_accounts, platform: "tiktok" } };

const request = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
  vi.stubGlobal("fetch", request);
  vi.stubEnv("SUPABASE_URL", "https://db.invalid");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", randomUUID());
  vi.stubEnv("YOUTUBE_API_KEY", randomUUID());
  vi.stubEnv("SCRAPE_CREATORS_API_KEY", randomUUID());
  vi.stubEnv("SYNC_DAILY_PAID_CAP", "");
});
afterEach(() => {
  vi.useRealTimers();
  request.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("uses publication age, rule then attribution then 14 days, and stops on lock", () => {
  expect(nextSyncAt({ ...post, published_at: iso(-48) }, now)).toBe(iso(3));
  expect(nextSyncAt({ ...post, published_at: null }, now)).toBe(iso(24));
  const old = { ...post, published_at: iso(-15 * 24) };
  expect(nextSyncAt(old, now)).toBeNull();
  expect(nextSyncAt({ ...old, attribution_window_days: 20 }, now)).toBe(iso(24));
  expect(nextSyncAt({ ...old, attribution_window_days: 20, payout_window_days: 10 }, now)).toBeNull();
  expect(nextSyncAt({ ...post, status: "locked_verified" }, now)).toBeNull();
  expect(nextSyncAt({ ...post, sync_locked_at: iso(-1) }, now)).toBeNull();
});

it("backs off and pauses after the fifth failure", () => {
  expect([1, 2, 3, 4, 5, 6].map(n => nextSyncAt(post, now, n)))
    .toEqual([iso(3), iso(6), iso(12), iso(24), null, null]);
});

it("disables both providers without making requests or inserting snapshots", async () => {
  vi.stubEnv("YOUTUBE_API_KEY", "");
  vi.stubEnv("SCRAPE_CREATORS_API_KEY", " ");
  for (const provider of [youtubeProvider(), scrapeProvider(vi.fn())]) {
    expect(provider.configured).toBe(false);
    expect(await provider.fetchStats([post, paid])).toEqual([]);
  }
  expect((await runViewSync()).message).toBe("Sync not configured");
  expect(request).not.toHaveBeenCalled();
});

it("batches 50 distinct YouTube IDs, handles aliases and detects omitted IDs", async () => {
  expect(youtubeId("https://youtube.com/watch?v=abcdefghijk&t=1")).toBe("abcdefghijk");
  expect(youtubeId("https://youtube.com.evil.test/shorts/abcdefghijk")).toBeNull();
  const posts = Array.from({ length: 50 }, (_, i) => ({ ...post, id: String(i),
    post_url: "https://www.youtube.com/shorts/" + String(i).padStart(11, "0") }));
  const sizes: number[] = [];
  request.mockImplementation(async input => {
    const url = new URL(String(input));
    expect(url.pathname).toBe("/youtube/v3/videos:batchGetStats");
    const ids = url.searchParams.get("id")!.split(",");
    sizes.push(ids.length);
    return Response.json({ items: ids.filter(id => id !== "abcdefghijk").map(id =>
      ({ id, statistics: { viewCount: "101", likeCount: "12", commentCount: "0" } })) });
  });
  const stats = await youtubeProvider().fetchStats([...posts, post, { ...post, id: "alias" }]);
  expect(sizes).toEqual([50, 1]);
  expect(stats[0]).toMatchObject({ views: 101, likes: 12, comments: 0, captureStatus: "ok" });
  expect(stats.filter(row => row.captureStatus === "unavailable").map(row => row.postId)).toEqual([post.id, "alias"]);
});

it("shares one paid call per org, platform and handle and treats incomplete feeds as retryable", async () => {
  const reserve = vi.fn(async () => true);
  request.mockResolvedValueOnce(Response.json({ aweme_list: [
    { aweme_id: "123", statistics: { play_count: 20, digg_count: 7, comment_count: 3 } },
  ] })).mockResolvedValueOnce(Response.json({ items: [{ media: { code: "Reel", play_count: 50 } }] }));
  const stats = await scrapeProvider(reserve).fetchStats([
    paid, { ...paid, id: "second", handle: "@KAI", post_url: paid.post_url + "4" },
    { ...paid, id: "ig", platform: "instagram", post_url: "https://instagram.com/reel/Reel/" },
  ]);
  expect(stats[0]).toMatchObject({ views: 20, likes: 7, comments: 3 });
  expect(stats[1].captureStatus).toBe("error");
  expect(stats[2].views).toBe(50);
  expect(request).toHaveBeenCalledTimes(2);
  expect(reserve.mock.calls).toEqual([[orgId], [orgId]]);
});

function rows(data: unknown[]) {
  return Response.json(data, { headers: { "Content-Range": "0-" + (data.length - 1) + "/" + data.length } });
}

// Exercise the real PostgREST client against isolated HTTP fixtures.
function fixture(posts: object[], options: { recent?: string; cap?: number; window?: number; fail?: boolean; rejectSnapshot?: string } = {}) {
  const writes: { table: string; body: Record<string, unknown>; params: URLSearchParams }[] = [];
  const reads: URLSearchParams[] = [];
  const calls: string[] = [];
  request.mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    if (url.hostname !== "db.invalid") {
      calls.push(url.hostname);
      if (options.fail) throw new Error("Authorization: Bearer private-marker?key=private-marker");
      return Response.json({ items: [{ id: "abcdefghijk", statistics: { viewCount: "180" } }] });
    }
    const table = url.pathname.split("/").pop()!;
    const params = url.searchParams;
    if (table === "cadence_limit_intake") return Response.json(0);
    if (init?.method !== "GET") {
      const body = JSON.parse(String(init?.body));
      writes.push({ table, body, params });
      if (table === "post_metric_snapshots" && options.rejectSnapshot === body.live_post_id) {
        return Response.json({ message: "private-marker" }, { status: 403 });
      }
      return table === "live_posts" ? rows([{ id: post.id }]) : new Response(null, { status: 201 });
    }
    if (table === "post_metric_snapshots") return rows(options.recent ? [{ captured_at: options.recent }] : []);
    if (table === "sync_usage_daily") return rows([{ calls_used: options.cap ?? 0 }]);
    if (table === "campaign_payout_rules") return rows([{ org_id: orgId, campaign_id: "campaign", payout_window_days: options.window }]);
    if (params.get("select") === "id") return rows([{ id: post.id }]);
    reads.push(params);
    return rows(posts);
  });
  return { writes, reads, calls };
}

describe("sync writes", () => {
  it("isolates a bad post, appends missing status and updates metrics only for the latest post", async () => {
    const { writes, reads, calls } = fixture([
      { ...post, id: "bad", post_url: "invalid", sync_error_count: 4 },
      { ...post, id: "missing", post_url: "https://youtu.be/ABCDEFGHIJK" }, post,
    ]);
    expect((await runViewSync()).counts).toEqual({ failed: 1, unavailable: 1, synced: 1, skipped: 0 });
    expect(reads[0].get("next_sync_at")).toBe("lte." + iso(0));
    expect(reads[0].get("sync_locked_at")).toBe("is.null");
    expect(reads[0].get("post_url")).toBe("not.is.null");
    expect(calls).toEqual(["youtube.googleapis.com"]);
    const snapshots = writes.filter(w => w.table === "post_metric_snapshots");
    expect(snapshots.map(w => w.body.capture_status)).toEqual(["error", "unavailable", "ok"]);
    expect(snapshots[2].body).toMatchObject({ views: 180, source: "youtube_api", org_id: orgId });
    expect(writes.find(w => w.params.get("id") === "eq.bad")?.body).toMatchObject({ sync_error_count: 5, next_sync_at: null });
    expect(writes.find(w => w.params.get("id") === "eq.missing")?.body.status).toBe("missing_or_privated");
    expect(writes.filter(w => w.table === "social_accounts").map(w => w.body)).toEqual([{ last_post_views: 180, stall_flagged: true }]);
  });

  it("continues the batch when a snapshot insert fails", async () => {
    const { writes } = fixture([{ ...post, id: "first" }, post], { rejectSnapshot: "first" });
    expect((await runViewSync()).counts).toMatchObject({ failed: 1, synced: 1 });
    expect(writes.find(w => w.params.get("id") === "eq.first")?.body)
      .toMatchObject({ last_sync_error: syncFailed, sync_error_count: 1 });
    expect(writes.find(w => w.params.get("id") === "eq." + post.id)?.body.sync_error_count).toBe(0);
  });

  it("rejects foreign post IDs and mismatched linked accounts without a provider call", async () => {
    const foreign = fixture([]);
    expect((await refreshPostViews({ livePostId: randomUUID() })).ok).toBe(false);
    expect(foreign.reads[0].get("org_id")).toBe("eq." + orgId);
    expect(foreign.calls).toEqual([]);
    const mismatch = fixture([{ ...paid, social_accounts: { ...paid.social_accounts, org_id: randomUUID() } }]);
    expect((await runViewSync()).counts.skipped).toBe(1);
    expect(mismatch.calls).toEqual([]);
    expect(mismatch.writes).toEqual([]);
  });

  it("does not persist request or provider exceptions", async () => {
    const { writes } = fixture([post], { fail: true });
    expect((await runViewSync()).counts.failed).toBe(1);
    expect(JSON.stringify(writes)).not.toContain("private-marker");
    expect(writes.at(-1)?.body).toMatchObject({ last_sync_error: syncFailed, sync_error_count: 1, next_sync_at: iso(3) });
  });

  it("stops past the configured window without calling a provider", async () => {
    const { writes, calls } = fixture([{ ...post, campaign_id: "campaign", published_at: iso(-50) }], { window: 2 });
    await runViewSync();
    expect(calls).toEqual([]);
    expect(writes.map(w => w.body)).toEqual([{ next_sync_at: null }]);
  });

  it("defers capped posts to midnight UTC with no paid request or snapshot", async () => {
    const { writes, calls } = fixture([paid], { cap: 500 });
    expect((await runViewSync()).counts.skipped).toBe(1);
    expect(calls).toEqual([]);
    expect(writes.map(w => w.body)).toEqual([{ next_sync_at: iso(6), last_sync_error: capReached }]);
  });

  it("claims the first UTC slot and handles a concurrent insert without overspending", async () => {
    vi.stubEnv("SYNC_DAILY_PAID_CAP", "1");
    request.mockResolvedValueOnce(rows([])).mockResolvedValueOnce(new Response(null, { status: 201 }))
      .mockResolvedValueOnce(rows([])).mockResolvedValueOnce(Response.json({ code: "23505" }, { status: 409 }))
      .mockResolvedValueOnce(rows([{ calls_used: 1 }]));
    const db = getSupabaseAdmin()!;
    expect(await reservePaidCall(db, orgId)).toBe(true);
    expect(JSON.parse(String(request.mock.calls[1][1]?.body))).toEqual({
      org_id: orgId, usage_date: "2026-12-21", calls_used: 1, provider: "scrape_creators",
    });
    expect(await reservePaidCall(db, orgId)).toBe(false);
  });

  it("rechecks the cap after a competing increment wins the final slot", async () => {
    vi.stubEnv("SYNC_DAILY_PAID_CAP", "2");
    request.mockResolvedValueOnce(rows([{ calls_used: 1 }])).mockResolvedValueOnce(rows([]))
      .mockResolvedValueOnce(rows([{ calls_used: 2 }]));
    expect(await reservePaidCall(getSupabaseAdmin()!, orgId)).toBe(false);
    const [url, init] = request.mock.calls[1];
    expect(Object.fromEntries(new URL(String(url)).searchParams)).toMatchObject({
      usage_date: "eq.2026-12-21", calls_used: "eq.1", provider: "eq.scrape_creators", org_id: "eq." + orgId,
    });
    expect(JSON.parse(String(init?.body))).toEqual({ calls_used: 2 });
  });

  it("scopes refresh to the workspace and rejects a recent snapshot", async () => {
    const { reads, writes, calls } = fixture([post], { recent: iso(-0.15) });
    expect(await refreshPostViews({ livePostId: post.id })).toEqual({ ok: false, message: "Refreshed recently" });
    expect(reads[0].get("org_id")).toBe("eq." + orgId);
    expect(reads[0].get("id")).toBe("eq." + post.id);
    expect(writes).toEqual([]);
    expect(calls).toEqual([]);
  });

  it("restarts paused posts on manual retry at ten minutes", async () => {
    const { writes } = fixture([{ ...post, sync_error_count: 5 }], { recent: iso(-1 / 6) });
    expect((await refreshPostViews({ livePostId: post.id })).ok).toBe(true);
    expect(writes[1].body).toMatchObject({ sync_error_count: 0, next_sync_at: iso(3), last_sync_error: null });
  });
});

it.each([GET, POST])("requires the exact cron bearer and returns counts only", async handler => {
  const secret = randomUUID();
  const req = (value = "") => new NextRequest("https://app.invalid/api/cron/view-sync", {
    headers: { authorization: value },
  });
  vi.stubEnv("CRON_SECRET", "");
  expect((await handler(req())).status).toBe(503);
  vi.stubEnv("CRON_SECRET", secret);
  expect((await handler(req())).status).toBe(401);
  expect((await handler(req("Bearer " + randomUUID()))).status).toBe(401);
  expect(request).not.toHaveBeenCalled();
  fixture([post]);
  const response = await handler(req("Bearer " + secret));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ synced: 1, unavailable: 0, failed: 0, skipped: 0 });
});

it("only bypasses login for the exact scheduler endpoint and methods", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  const url = "https://app.invalid/api/cron/view-sync";
  for (const method of ["GET", "POST"]) expect((await middleware(new NextRequest(url, { method }))).status).toBe(200);
  expect((await middleware(new NextRequest(url, { method: "PUT" }))).status).toBe(303);
  expect((await middleware(new NextRequest(url + "/other"))).status).toBe(303);
});
