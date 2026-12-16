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
  const metrics = [
    ["Needs review", pendingCount, "qa"],
    ["Approved clips", approvedCount, "qa"],
    ["Fix requested", revisionCount, "qa"],
    ["Spark codes ≤ 7d", expiringSparkCount, "spark"],
  ] as const;
  return (
    <div className="mb-3 space-y-3 sm:mb-5">
      <div className="grid grid-cols-4 gap-1.5 sm:gap-3">
        {metrics.map(([label, count, view]) => (
          <Link key={label} href={"/app?view=" + view}
            className="cr-card flex flex-col justify-between p-2 hover:border-[var(--border-control)] sm:p-5">
            <div className="text-[11px] font-medium text-[var(--text-2)] sm:text-xs">{label}</div>
            <div className={"mt-1 font-mono text-xl tabular-nums " + (label === "Approved clips" ? "text-[var(--success)]" : "")}>
              {count}
            </div>
          </Link>
        ))}
      </div>
      <WorkspaceNav tabs counts={{ qa: pendingCount, spark: expiringSparkCount }} />
    </div>
  );
}
