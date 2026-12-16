import { cache } from "react";
import { workspace } from "@/lib/session";

export const pendingReviews = cache(async () => {
  const { db, orgId } = await workspace();
  const { count } = await db.from("video_submissions").select("id", { count: "exact", head: true })
    .eq("org_id", orgId).eq("qa_status", "pending_qa");
  return count ?? 0;
});

export const setupCounts = cache(async () => {
  const { db, orgId } = await workspace();
  const count = (table: string) =>
    db.from(table).select("id", { count: "exact", head: true }).eq("org_id", orgId);
  const [campaigns, creators, submissions] = await Promise.all([
    count("campaigns"), count("creators"), count("video_submissions"),
  ]);
  return { campaigns: campaigns.count, creators: creators.count, submissions: submissions.count };
});
