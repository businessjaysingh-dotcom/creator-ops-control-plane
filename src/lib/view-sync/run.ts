import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "../supabase-admin";
import { readPages } from "../read-pages";
import { isStalled, type Platform } from "../social-accounts";
import { capReached, providerConfigured, scrapeProvider, syncFailed, youtubeProvider, type ProviderPost } from "./providers";
import { nextSyncAt, type Schedule } from "./schedule";

type Account = { org_id: string; handle: string; platform: Platform };
type Post = Schedule & {
  id: string; org_id: string; social_account_id: string; campaign_id: string | null;
  post_url: string; platform: Platform | null; sync_error_count: number;
  social_accounts: Account | Account[];
};
type Target = { orgId: string; livePostId: string };
type Rule = { org_id: string; campaign_id: string; payout_window_days: number };
const fields = "id,org_id,social_account_id,campaign_id,post_url,platform,status,published_at,created_at,attribution_window_days,sync_locked_at,sync_error_count,social_accounts!inner(org_id,handle,platform)";

// Each slot is claimed by a unique insert or a compare-and-swap. A losing
// coordinator must re-read the counter before spending a provider credit.
export async function reservePaidCall(db: SupabaseClient, orgId: string) {
  const limit = Number(process.env.SYNC_DAILY_PAID_CAP?.trim() || "500");
  if (!Number.isSafeInteger(limit) || limit <= 0) return false;
  const bucket = { org_id: orgId, provider: "scrape_creators", usage_date: new Date().toISOString().slice(0, 10) };
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, error } = await db.from("sync_usage_daily").select("calls_used").match(bucket).maybeSingle();
    if (error) throw error;
    if (!data) {
      const insert = await db.from("sync_usage_daily").insert({ ...bucket, calls_used: 1 });
      if (!insert.error) return true;
      if (insert.error.code === "23505") continue;
      throw insert.error;
    }
    if (data.calls_used >= limit) return false;
    const update = await db.from("sync_usage_daily").update({ calls_used: data.calls_used + 1 })
      .match(bucket).eq("calls_used", data.calls_used).select("calls_used").maybeSingle();
    if (update.error) throw update.error;
    if (update.data) return true;
  }
  throw new Error("Usage counter busy");
}

async function loadPosts(db: SupabaseClient, now: number, target?: Target) {
  return readPages<Post>((a, b) => {
    const query = db.from("live_posts").select(fields, { count: "exact" })
      .not("post_url", "is", null).is("sync_locked_at", null).neq("status", "locked_verified");
    if (target) query.eq("org_id", target.orgId).eq("id", target.livePostId);
    else query.lte("next_sync_at", new Date(now).toISOString()).lt("sync_error_count", 5);
    return query.order("id").range(a, b);
  });
}

function updatePost(db: SupabaseClient, post: Post, patch: Record<string, unknown>) {
  return db.from("live_posts").update(patch)
    .eq("org_id", post.org_id).eq("id", post.id).eq("post_url", post.post_url)
    .is("sync_locked_at", null).neq("status", "locked_verified").select("id").maybeSingle();
}

async function updateLatest(db: SupabaseClient, post: Post, views: number | null) {
  const { data, error } = await db.from("live_posts").select("id")
    .eq("org_id", post.org_id).eq("social_account_id", post.social_account_id).not("post_url", "is", null)
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false }).order("id").limit(1).maybeSingle();
  if (error) throw error;
  if (data?.id !== post.id) return;
  const result = await db.from("social_accounts").update({ last_post_views: views, stall_flagged: isStalled(views) })
    .eq("org_id", post.org_id).eq("id", post.social_account_id);
  if (result.error) throw result.error;
}

async function recent(db: SupabaseClient, target: Target, now: number) {
  const { data, error } = await db.from("post_metric_snapshots").select("captured_at")
    .eq("org_id", target.orgId).eq("live_post_id", target.livePostId)
    .order("captured_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  if (data && now - Date.parse(data.captured_at) < 600_000) return true;

  // Cover concurrent clicks across workers while the first snapshot is in flight.
  const bucket = createHash("sha256").update("view-sync:" + target.orgId + ":" + target.livePostId).digest("hex");
  const guard = await db.rpc("cadence_limit_intake", { p_bucket: bucket, p_limit: 1 });
  if (guard.error || typeof guard.data !== "number") throw new Error(syncFailed);
  return guard.data > 0;
}

export async function runViewSync(target?: Target) {
  const now = Date.now();
  const counts = { synced: 0, unavailable: 0, failed: 0, skipped: 0 };
  const result = { counts, message: "Sync not configured" };
  if (!providerConfigured("youtube") && !providerConfigured("tiktok")) return result;

  const db = getSupabaseAdmin();
  if (!db) throw new Error("View sync unavailable");
  const posts = await loadPosts(db, now, target);
  if (target && !posts.length) return { counts, message: "Post unavailable for refresh." };

  const windows = new Map<string, number>();
  const failedRules = new Set<string>();
  const orgs = new Set(posts.filter(p => p.campaign_id).map(p => p.org_id));
  for (const orgId of orgs) {
    try {
      const rules = await readPages<Rule>((a, b) => db.from("campaign_payout_rules")
        .select("org_id,campaign_id,payout_window_days", { count: "exact" })
        .eq("org_id", orgId).order("id").range(a, b));
      for (const rule of rules) windows.set(rule.org_id + ":" + rule.campaign_id, rule.payout_window_days);
    } catch {
      // A failed query is not evidence that the campaign has no tracking rule.
      failedRules.add(orgId);
    }
  }

  const active = new Map<string, Post & ProviderPost>();
  for (const post of posts) {
    const account = Array.isArray(post.social_accounts) ? post.social_accounts[0] : post.social_accounts;
    if (!account || account.org_id !== post.org_id) {
      counts.skipped++;
      continue;
    }
    const platform = post.platform ?? account.platform;
    if (platform !== account.platform || !providerConfigured(platform)) {
      counts.skipped++;
      continue;
    }
    if (post.campaign_id && failedRules.has(post.org_id)) {
      counts.failed++;
      result.message = syncFailed;
      continue;
    }
    post.payout_window_days = windows.get(post.org_id + ":" + post.campaign_id);
    if (!nextSyncAt(post, now)) {
      const closed = await updatePost(db, post, { next_sync_at: null });
      if (closed.error) { counts.failed++; result.message = syncFailed; continue; }
      result.message = "Tracking window closed.";
      counts.skipped++;
      continue;
    }
    if (target && await recent(db, target, now)) return { counts, message: "Refreshed recently" };
    active.set(post.id, { ...post, platform, handle: account.handle });
  }

  const providers = { youtube_api: youtubeProvider(), scrape_creators: scrapeProvider(orgId => reservePaidCall(db, orgId)) };
  for (const source of ["youtube_api", "scrape_creators"] as const) {
    const group = [...active.values()].filter(post => (post.platform === "youtube") === (source === "youtube_api"));
    if (!group.length) continue;
    const stats = await providers[source].fetchStats(group);
    for (const stat of stats) {
      const post = active.get(stat.postId)!;
      try {
        if (stat.message === capReached) {
          const tomorrow = new Date(now);
          tomorrow.setUTCHours(24, 0, 0, 0);
          const skipped = await updatePost(db, post, { last_sync_error: capReached, next_sync_at: tomorrow.toISOString() });
          if (skipped.error) throw skipped.error;
          counts.skipped++;
          result.message = capReached;
          continue;
        }

        const snapshot = await db.from("post_metric_snapshots").insert({
          org_id: post.org_id, live_post_id: post.id, source, capture_status: stat.captureStatus,
          ...(stat.views === null ? {} : { views: stat.views }),
          ...(stat.likes === null ? {} : { likes: stat.likes }),
          ...(stat.comments === null ? {} : { comments: stat.comments }),
        });
        if (snapshot.error || stat.captureStatus === "error") throw new Error(syncFailed);

        const unavailable = stat.captureStatus === "unavailable";
        const saved = await updatePost(db, post, {
          next_sync_at: nextSyncAt(post, now), sync_error_count: 0, last_sync_error: null,
          ...(unavailable ? { status: "missing_or_privated" } : {}),
        });
        if (saved.error) throw saved.error;
        if (!saved.data) {
          counts.skipped++;
          continue;
        }
        await updateLatest(db, post, stat.views);
        if (unavailable) counts.unavailable++;
        else counts.synced++;
        result.message = unavailable ? "Post unavailable" : "Views refreshed";
      } catch {
        // Only local adapter messages are safe to store. Never persist upstream
        // exceptions, request headers, URLs, or provider response bodies.
        const message = (stat.message ?? syncFailed).slice(0, 200);
        const errors = post.sync_error_count + 1;
        try {
          await updatePost(db, post, {
            sync_error_count: errors, last_sync_error: message, next_sync_at: nextSyncAt(post, now, errors),
          });
        } catch {
          // A database failure on one post must not abort its peers.
        }
        counts.failed++;
        result.message = message;
      }
    }
  }
  return result;
}
