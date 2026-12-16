import Link from "next/link";
import { workspace } from "@/lib/session";
import { pendingReviews } from "./counts";
import WorkspaceNav from "./WorkspaceNav";

export default async function QaSummary() {
  const { db, orgId } = await workspace();
  const sevenDaysIso = new Date(Date.now() + 7 * 86400 * 1000).toISOString();
  const [pendingCount, approvedSubs, revisionSubs, expiringSparks] = await Promise.all([
    pendingReviews(),
    db
      .from("video_submissions")
      .select("id", { count: "exact", head: true })
      .eq("org_id", orgId)
      .eq("qa_status", "approved"),
    db
      .from("video_submissions")
      .select("id", { count: "exact", head: true })
      .eq("org_id", orgId)
      .eq("qa_status", "revision_requested"),
    db
      .from("live_posts")
      .select("id", { count: "exact", head: true })
      .eq("org_id", orgId)
      .not("spark_code", "is", null)
      .lte("spark_expires_at", sevenDaysIso),
  ]);
  const approvedCount = approvedSubs.count ?? 0;
  const revisionCount = revisionSubs.count ?? 0;
  const expiringSparkCount = expiringSparks.count ?? 0;
  return (
    <div className="mb-5 space-y-3.5">
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Link
        href="/app?view=qa"
        className="cr-card p-4 hover:border-[var(--border-control)] sm:p-6"
      >
        <div className="text-[11px] font-medium text-[var(--text-2)]">Needs review</div>
        <div className="mt-1 font-mono text-xl tabular-nums">
          {pendingCount}
        </div>
      </Link>
      <Link
        href="/app?view=qa"
        className="cr-card p-4 hover:border-[var(--border-control)] sm:p-6"
      >
        <div className="text-[11px] font-medium text-[var(--text-2)]">Approved clips</div>
        <div className="mt-1 font-mono text-xl tabular-nums text-[var(--success)]">
          {approvedCount}
        </div>
      </Link>
      <Link
        href="/app?view=qa"
        className="cr-card p-4 hover:border-[var(--border-control)] sm:p-6"
      >
        <div className="text-[11px] font-medium text-[var(--text-2)]">Fix requested</div>
        <div className="mt-1 font-mono text-xl tabular-nums text-[var(--warning)]">
          {revisionCount}
        </div>
      </Link>
      <Link
        href="/app?view=spark"
        className="cr-card p-4 hover:border-[var(--border-control)] sm:p-6"
      >
        <div className="text-[11px] font-medium text-[var(--text-2)]">Spark codes ≤ 7d</div>
        <div
          className={`mt-1 font-mono text-[20px] font-semibold tabular-nums ${
            expiringSparkCount > 0 ? "text-[var(--danger)]" : "text-[var(--text)]"
          }`}
        >
          {expiringSparkCount}
        </div>
      </Link>
    </div>
      <WorkspaceNav tabs counts={{ qa: pendingCount, spark: expiringSparkCount }} />
    </div>
  );
}
