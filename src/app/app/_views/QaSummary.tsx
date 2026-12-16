import QueueMetrics from "./QueueMetrics";
import { workspace } from "@/lib/session";
import { pendingReviews } from "./counts";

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
  return <QueueMetrics pending={pendingCount} approved={approvedCount}
    fixes={revisionCount} spark={expiringSparkCount} />;
}
