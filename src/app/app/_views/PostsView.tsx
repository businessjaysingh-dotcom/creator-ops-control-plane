import Link from "next/link";
import RefreshPostViews from "@/components/RefreshPostViews";
import { KpiCard, KpiStrip } from "@/components/ui/Kpi";
import { providerConfigured } from "@/lib/view-sync/providers";
import EmptyStateCard from "./EmptyStateCard";
import { workspace } from "@/lib/session";
import { renewSpark } from "../actions";
import ViewsTrendLoader from "./ViewsTrendLoader";
import type { ViewTrendPoint } from "./ViewsTrendChart";
import PostsViewsTable, { type TrackedPostRow } from "./PostsViewsTable";

type SnapshotRow = {
  live_post_id: string;
  views: number | null;
  is_lock_snapshot: boolean | null;
  captured_at: string;
};

const dayLabelFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function buildTrend(snapshots: SnapshotRow[]): ViewTrendPoint[] {
  if (!snapshots.length) return [];
  const days = [...new Set(snapshots.map((s) => s.captured_at.slice(0, 10)))].sort();
  const latestByPost = new Map<string, number>();
  const byDay = new Map<string, SnapshotRow[]>();
  for (const snap of snapshots) {
    const day = snap.captured_at.slice(0, 10);
    const list = byDay.get(day) ?? [];
    list.push(snap);
    byDay.set(day, list);
  }
  const points: ViewTrendPoint[] = [];
  for (const day of days) {
    for (const snap of byDay.get(day) ?? []) {
      if (typeof snap.views === "number") {
        latestByPost.set(snap.live_post_id, snap.views);
      }
    }
    let total = 0;
    for (const v of latestByPost.values()) total += v;
    const ms = Date.parse(`${day}T00:00:00Z`);
    points.push({
      date: day,
      label: Number.isNaN(ms) ? day : dayLabelFmt.format(ms),
      views: total,
    });
  }
  return points;
}

function SubNav({ spark }: { spark: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <nav aria-label="Posts views" className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1 text-sm">
        <Link
          href="/app?view=watch"
          aria-current={!spark ? "page" : undefined}
          className={!spark
            ? "rounded-md bg-[var(--surface-2)] px-3 py-1.5 font-medium text-[var(--text)]"
            : "rounded-md px-3 py-1.5 text-[var(--text-2)] pointer-fine:hover:text-[var(--text)]"}
        >
          Posts &amp; Views
        </Link>
        <Link
          href="/app?view=spark"
          aria-current={spark ? "page" : undefined}
          className={spark
            ? "rounded-md bg-[var(--surface-2)] px-3 py-1.5 font-medium text-[var(--text)]"
            : "rounded-md px-3 py-1.5 text-[var(--text-2)] pointer-fine:hover:text-[var(--text)]"}
        >
          Spark codes
        </Link>
      </nav>
    </div>
  );
}

export default async function PostsView({
  spark,
}: {
  spark: boolean;
}) {
  const { db, orgId } = await workspace();
  const query = db
    .from("live_posts")
    .select("*,social_accounts(handle,platform),campaigns(client_name)")
    .eq("org_id", orgId);

  const { data } = await (
    spark
      ? query.not("spark_code", "is", null).order("spark_expires_at")
      : query
          .in("status", [
            "live_tracking",
            "missing_or_privated",
            "hold_for_audit",
            "approved_to_post",
            "locked_verified",
          ])
          .order("created_at")
  ).throwOnError();

  if (!data.length) {
    return (
      <div className="space-y-4">
        <SubNav spark={spark} />
        <EmptyStateCard
          title={spark ? "No Spark Ads codes tracked yet" : "No posts to monitor"}
          description={
            spark
              ? "Active paid Spark Ads authorization codes and their expiration dates appear here once live posts are linked."
              : "Approved drafts waiting to be published, held posts, and missing or privated videos will show up here automatically."
          }
          primaryHref="/app?view=qa"
          primaryLabel="Back to Daily QA"
        />
      </div>
    );
  }

  if (spark) {
    return (
      <div className="space-y-4">
        <SubNav spark />
        <div className="space-y-3.5">
          {data.map((post) => (
            <article key={post.id} className="cr-card min-h-14 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <h2 className="text-[15px] font-semibold text-[var(--text)]">
                    {post.social_accounts?.handle ? "@" + post.social_accounts.handle.replace(/^@/, "") : "Unassigned handle"} ·{" "}
                    {post.campaigns?.client_name ?? "Unassigned campaign"}
                  </h2>
                  <p className="mt-2 flex flex-wrap items-center gap-2 font-mono text-xs text-[var(--text-muted)]">
                    <span className={post.status === "hold_for_audit" ? "cr-pill-held" : post.status === "missing_or_privated" ? "cr-pill-danger" : ""}>
                      {post.status.replaceAll("_", " ")}
                    </span>
                    {post.spark_expires_at && (
                      Date.parse(post.spark_expires_at) <= Date.now()
                        ? <span className="cr-pill-danger">Expired</span>
                        : Date.parse(post.spark_expires_at) <= Date.now() + 7 * 86400000
                          ? <span className="text-[var(--focus)]">Expires within 7 days</span>
                          : null
                    )}
                    Added {post.created_at.slice(0, 10)}
                  </p>
                </div>
                {post.post_url?.startsWith("https://") && (
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    {!post.sync_locked_at && post.status !== "locked_verified" && (
                      <RefreshPostViews livePostId={post.id}
                        configured={providerConfigured(post.platform ?? post.social_accounts?.platform)} />
                    )}
                    <a href={post.post_url} target="_blank" rel="noreferrer" className="cr-btn-secondary text-sm">
                      Open post ↗
                    </a>
                  </div>
                )}
              </div>

              <form
                className="mt-4 flex flex-wrap items-end gap-3 border-t border-[var(--border)] pt-4"
                action={renewSpark}
              >
                <input type="hidden" name="id" value={post.id} />
                <label className="block min-w-0 grow">
                  <span className="block font-mono text-xs text-[var(--text-muted)]">Spark code</span>
                  <input
                    name="code"
                    required
                    defaultValue={post.spark_code}
                    className="cr-input mt-1 block w-full font-mono tabular-nums"
                  />
                </label>
                <label className="block min-w-0 grow">
                  <span className="block font-mono text-xs text-[var(--text-muted)]">
                    Expires
                  </span>
                  <input
                    type="date"
                    name="expiry"
                    required
                    defaultValue={post.spark_expires_at?.slice(0, 10)}
                    className="cr-input mt-1 block w-full font-mono tabular-nums"
                  />
                </label>
                <button
                  type="submit"
                  className="cr-btn text-sm"
                >
                  Update code
                </button>
              </form>
            </article>
          ))}
        </div>
      </div>
    );
  }

  // Posts & Views (watch): read-only snapshots from the last 30 days.
  const postIds = data.map((p) => p.id);
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  let snapshots: SnapshotRow[] = [];
  if (postIds.length > 0) {
    const { data: snapData } = await db
      .from("post_metric_snapshots")
      .select("live_post_id,views,is_lock_snapshot,captured_at")
      .in("live_post_id", postIds)
      .gte("captured_at", since)
      .order("captured_at", { ascending: true });
    snapshots = (snapData ?? []) as SnapshotRow[];
  }

  const latestSnap = new Map<string, SnapshotRow>();
  const lockSnap = new Map<string, SnapshotRow>();
  for (const snap of snapshots) {
    latestSnap.set(snap.live_post_id, snap);
    if (snap.is_lock_snapshot) lockSnap.set(snap.live_post_id, snap);
  }

  const rows: TrackedPostRow[] = data.map((post) => {
    const platform = (post.platform ?? post.social_accounts?.platform ?? "") as string;
    const latest = latestSnap.get(post.id);
    const locked = lockSnap.get(post.id);
    const isLocked = Boolean(post.sync_locked_at || post.status === "locked_verified");
    return {
      id: post.id,
      handle: post.social_accounts?.handle
        ? "@" + post.social_accounts.handle.replace(/^@/, "")
        : "Unassigned handle",
      platform,
      campaign: post.campaigns?.client_name ?? "Unassigned campaign",
      status: post.status,
      latestViews: typeof latest?.views === "number" ? latest.views : null,
      lockedViews: typeof locked?.views === "number" ? locked.views : null,
      lastSyncedAt: latest?.captured_at ?? null,
      postUrl: post.post_url ?? null,
      isLocked,
      configured: providerConfigured(platform as "tiktok" | "instagram" | "youtube"),
    };
  });

  const totalViews = rows.reduce((sum, r) => sum + (r.latestViews ?? 0), 0);
  const lockedCount = rows.filter((r) => r.isLocked).length;
  const anySyncConfigured =
    providerConfigured("tiktok") ||
    providerConfigured("instagram") ||
    providerConfigured("youtube");
  const trendPoints = buildTrend(snapshots);

  return (
    <div className="space-y-4">
      <SubNav spark={false} />

      <KpiStrip>
        <KpiCard
          label="Tracked posts"
          value={rows.length.toLocaleString("en-US")}
          hint="Live, held, and locked posts"
        />
        <KpiCard
          label="Total views"
          value={totalViews.toLocaleString("en-US")}
          hint="Sum of latest snapshots"
        />
        <KpiCard
          label="Locked for payout"
          value={lockedCount.toLocaleString("en-US")}
          hint="Snapshot frozen for settlement"
        />
        <KpiCard
          label="Sync status"
          value={
            <span className="inline-flex items-center gap-2 text-lg">
              <span
                aria-hidden
                className={`size-2 shrink-0 rounded-full ${anySyncConfigured ? "bg-[var(--success)]" : "bg-[var(--warning)]"}`}
              />
              {anySyncConfigured ? "Active" : "Sync not configured"}
            </span>
          }
          hint={anySyncConfigured ? "Provider keys detected" : "Set provider API keys to sync"}
        />
      </KpiStrip>

      <ViewsTrendLoader points={trendPoints} />

      <PostsViewsTable rows={rows} />
    </div>
  );
}
