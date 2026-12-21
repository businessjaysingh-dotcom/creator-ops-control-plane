import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { calculatePerformanceCents, parsePayoutRule } from "./performance-payout";
import { computeLedgerIdempotencyKey } from "./payout-engine";
import { readPages } from "./read-pages";
import { getSupabaseAdmin } from "./supabase-admin";

type Clip = { id: string; campaign_id: string };
type Metrics = {
  views: number; likes: number; comments: number; shares: number; views_4h_delta: number;
  source: string; captured_at: string; capture_status: string;
};
type Post = {
  id: string; submission_id: string; campaign_id: string | null; status: string;
  sync_locked_at: string | null; locked: Metrics[]; good: Metrics[]; latest: { capture_status: string }[];
};
type Candidate = { post: Post; evidence: Metrics };
const metrics = "views,likes,comments,shares,views_4h_delta,source,captured_at,capture_status";
const fields = `id,submission_id,campaign_id,status,sync_locked_at,
  locked:post_metric_snapshots(${metrics}),good:post_metric_snapshots(${metrics}),
  latest:post_metric_snapshots(capture_status)`;

async function trackedPosts(db: SupabaseClient, orgId: string, clips: Clip[]) {
  const posts = new Map<string, Post>();
  // Bound the URL size and read just the three relevant samples per post.
  for (let i = 0; i < clips.length; i += 80) {
    const ids = clips.slice(i, i + 80).map(clip => clip.id);
    const rows = await readPages<Post>((a, b) => {
      const query = db.from("live_posts").select(fields, { count: "exact" })
        .eq("org_id", orgId).in("submission_id", ids)
        .eq("locked.org_id", orgId).eq("locked.is_lock_snapshot", true)
        .eq("good.capture_status", "ok");
      for (const referencedTable of ["good", "latest"]) {
        query.eq(referencedTable + ".org_id", orgId).eq(referencedTable + ".is_lock_snapshot", false)
          .order("captured_at", { referencedTable, ascending: false })
          .order("id", { referencedTable, ascending: false }).limit(1, { referencedTable });
      }
      return query.order("id").range(a, b);
    });
    for (const row of rows) posts.set(row.submission_id, row);
  }
  return posts;
}

function performance(orgId: string, id: string, rule: ReturnType<typeof parsePayoutRule>, sample: Metrics, unavailable: boolean) {
  const pay = calculatePerformanceCents({ rule, views: sample.views });
  if ("fallback" in pay) throw new Error("Expected a campaign rule.");
  return {
    views: sample.views,
    cpm_cents: pay.cpmCents,
    milestone_cents: pay.milestoneCents,
    milestone_keys: pay.milestoneTiersReached.map(views =>
      computeLedgerIdempotencyKey(["view_milestone", orgId, id, views])),
    unavailable,
  };
}

export type Performance = ReturnType<typeof performance>;
type Estimate = { sample: Metrics; detail: Performance; locked: boolean };
export const lockFailure = "Couldn’t lock payout views. Check tracking and retry before saving this draft.";

export async function payoutEvidence(db: SupabaseClient, orgId: string, clips: Clip[], requireLocks: boolean) {
  const estimates = new Map<string, Estimate>();
  const candidates: Candidate[] = [];
  const pending = new Set<string>();
  let issue: string | undefined;
  if (!clips.length) return { estimates, candidates, pending, issue };

  const [posts, rows] = await Promise.all([
    trackedPosts(db, orgId, clips),
    readPages((a, b) => db.from("campaign_payout_rules")
      .select("campaign_id,base_per_clip_cents,min_view_floor,cpm_cents_per_1k,cpm_cap_cents,milestones_json,payout_window_days", { count: "exact" })
      .eq("org_id", orgId).order("id").range(a, b)),
  ]);
  const rules = new Map(rows.map(row => [row.campaign_id, row]));

  for (const clip of clips) {
    const rule = rules.get(clip.campaign_id);
    if (rule) pending.add(clip.id);
    const post = posts.get(clip.id);
    if (!post || (post.campaign_id && post.campaign_id !== clip.campaign_id)) {
      if (rule) issue = "Link each performance clip to a tracked post in its campaign before saving.";
      continue;
    }
    const lock = post.locked[0];
    const marked = !!post.sync_locked_at && post.status === "locked_verified";
    const unavailable = !lock && (post.status === "missing_or_privated" || post.latest[0]?.capture_status === "unavailable");
    const evidence = lock ?? post.good[0];
    if (!lock && (post.sync_locked_at || post.status === "locked_verified")) {
      issue = lockFailure;
      continue;
    }
    if (!evidence || evidence.capture_status !== "ok" || !Number.isSafeInteger(evidence.views) || evidence.views < 0) {
      if (rule || lock) issue = "A tracked post has no usable view count. Verify its analytics before saving.";
      continue;
    }
    if (!marked && !unavailable) {
      if (requireLocks) {
        issue = lockFailure;
        continue;
      }
      candidates.push({ post, evidence });
    }
    if (!rule) continue;
    const detail = performance(orgId, clip.id, parsePayoutRule(rule), evidence, unavailable);
    if (unavailable && !detail.cpm_cents && !detail.milestone_cents) {
      issue = "An unavailable post has no positive performance amount to hold. Verify its analytics before saving.";
    }
    pending.delete(clip.id);
    estimates.set(clip.id, { sample: evidence, detail, locked: marked });
  }
  return { estimates, candidates, pending, issue };
}

// The unique lock index elects one immutable snapshot. If marking the post
// fails, a retry completes that step using the existing snapshot.
export async function freezePayoutViews(db: SupabaseClient, orgId: string, candidates: Candidate[]) {
  if (!candidates.length) return;
  const admin = getSupabaseAdmin();
  if (!admin) throw new Error(lockFailure);
  const timestamp = new Date().toISOString();
  for (const { post, evidence } of candidates) {
    if (!post.locked.length) {
      const { error } = await admin.from("post_metric_snapshots").insert({
        ...evidence, org_id: orgId, live_post_id: post.id, is_lock_snapshot: true,
      });
      if (error && error.code !== "23505") throw error;
      if (error) {
        const winner = await db.from("post_metric_snapshots").select("id")
          .eq("org_id", orgId).eq("live_post_id", post.id).eq("is_lock_snapshot", true)
          .eq("capture_status", "ok").single();
        if (!winner.data || winner.error) throw new Error(lockFailure);
      }
    }
    const updated = await db.from("live_posts")
      .update({ status: "locked_verified", sync_locked_at: post.sync_locked_at ?? timestamp, next_sync_at: null })
      .eq("org_id", orgId).eq("id", post.id).eq("submission_id", post.submission_id)
      .eq("status", post.status).is("sync_locked_at", null).select("id").maybeSingle();
    if (updated.error) throw updated.error;
    if (!updated.data) {
      const other = await db.from("live_posts").select("id").eq("org_id", orgId)
        .eq("id", post.id).eq("submission_id", post.submission_id).eq("status", "locked_verified")
        .not("sync_locked_at", "is", null).single();
      if (!other.data || other.error) throw new Error(lockFailure);
    }
  }
}
