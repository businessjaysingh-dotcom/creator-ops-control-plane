import { orgConnections } from "@/lib/org-connections";
import { workspace } from "@/lib/session";
import { intakePath } from "@/lib/intake";
import { readPages } from "@/lib/read-pages";
import { batchedSubmissionIds, mapDbSubmissionToClip, missingPosterColumn, submissionFields, type VideoSubmissionDbRow } from "@/lib/submissions-store";
import type { ReviewClip } from "@/lib/qa-queue";
import EmptyStateCard from "./EmptyStateCard";
import WorkspaceNav from "./WorkspaceNav";
import ReviewWorkspace from "./ReviewWorkspace";

// The API feed stays limited to 50. This view must cover every clip counted by the tabs.
function reviewRows(rows: VideoSubmissionDbRow[], batched: Set<string>): ReviewClip[] {
  const hashes = new Map<string, string>();
  return rows.slice().reverse().map(row => {
    const clip = mapDbSubmissionToClip(row);
    const duplicateMatchRef = row.video_sha256 ? hashes.get(row.video_sha256) : undefined;
    if (row.video_sha256) hashes.set(row.video_sha256, clip.clipTitle);
    return {
      id: clip.id, clipTitle: clip.clipTitle, creatorHandle: clip.creatorHandle,
      creatorId: clip.creatorId, campaignId: clip.campaignId, clientName: clip.clientName,
      submittedAt: row.submitted_at, qaStatus: clip.qaStatus, reviewNote: clip.reviewNote,
      durationLabel: clip.durationLabel, transcriptSnippet: clip.transcriptSnippet, qaResult: clip.qaResult,
      isDuplicateHash: !!duplicateMatchRef, duplicateMatchRef,
      poster: clip.poster, batched: batched.has(clip.id),
      playback: clip.videoUrl.startsWith("r2://") ? "/api/videos/" + clip.id : null,
      external: clip.videoUrl.startsWith("https://") ? clip.videoUrl : null,
      proof: clip.proof?.startsWith("https://") ? clip.proof : null,
    };
  }).reverse();
}

export default async function QueueView({ status }: { status?: string }) {
  const { db, orgId } = await workspace();
  const submissions = (posters: boolean) => readPages<VideoSubmissionDbRow>((a, b) => {
    const table = db.from("video_submissions");
    const query = posters
      ? table.select(`${submissionFields}, poster_url`, { count: "exact" })
      : table.select(submissionFields, { count: "exact" });
    return query.eq("org_id", orgId).order("submitted_at", { ascending: false }).order("id").range(a, b);
  });
  const results = await Promise.all([
    submissions(true).catch(error => {
      if (!missingPosterColumn(error.cause)) throw error;
      return submissions(false);
    }),
    readPages((a, b) => db.from("creators").select("id,handle", { count: "exact" })
      .eq("org_id", orgId).order("handle").order("id").range(a, b)),
    readPages((a, b) => db.from("campaigns").select("id,client_name", { count: "exact" })
      .eq("org_id", orgId).order("client_name").order("id").range(a, b)),
    batchedSubmissionIds(db, orgId),
    orgConnections().then(({ summaries }) => summaries.filter(tool => tool.connected).map(tool => tool.provider))
      .catch(() => null),
    db.from("live_posts").select("id", { count: "exact", head: true }).eq("org_id", orgId)
      .not("spark_code", "is", null).lte("spark_expires_at", new Date(Date.now() + 7 * 86400000).toISOString()),
  ]).catch(() => null);
  if (!results) return <p role="alert" className="cr-card p-5">Unable to load Daily QA. Refresh to try again.</p>;
  const [rows, creators, campaigns, batched, connected, sparks] = results;
  const path = intakePath(orgId);
  if (!rows.length) return <>
    <WorkspaceNav tabs counts={{ spark: sparks.count ?? 0 }} />
    <EmptyStateCard title="No drafts in Daily QA yet"
      description="Share your agency intake link with creators to collect the first draft."
      primaryHref={path} primaryLabel="Open intake form" />
  </>;
  return <ReviewWorkspace key={status ?? "default"} initial={reviewRows(rows, batched)} initialStatus={status}
    connected={connected} creators={creators} campaigns={campaigns} spark={sparks.count ?? 0} now={Date.now()} />;
}
