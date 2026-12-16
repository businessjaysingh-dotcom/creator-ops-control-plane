import { workspace } from "@/lib/session";
import WorkspaceNav from "./WorkspaceNav";
import { pendingReviews } from "./counts";

export default async function QaSummary() {
  const { db, orgId } = await workspace();
  const sevenDaysIso = new Date(Date.now() + 7 * 86400 * 1000).toISOString();
  const [qa, sparks] = await Promise.all([
    pendingReviews(),
    db.from("live_posts").select("id", { count: "exact", head: true })
      .eq("org_id", orgId).not("spark_code", "is", null).lte("spark_expires_at", sevenDaysIso),
  ]);
  return <WorkspaceNav tabs counts={{ qa, spark: sparks.count ?? 0 }} />;
}
