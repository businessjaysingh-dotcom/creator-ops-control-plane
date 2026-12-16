import { workspace } from "@/lib/session";
import { intakePath } from "@/lib/intake";
import { readPages } from "@/lib/read-pages";
import { mapDbSubmissionToClip, type VideoSubmissionDbRow } from "@/lib/submissions-store";
import type { ReviewClip } from "@/lib/qa-queue";
import EmptyStateCard from "./EmptyStateCard";
import QueueMetrics from "./QueueMetrics";
import ReviewWorkspace from "./ReviewWorkspace";

// The API feed stays limited to 50. This view must cover every clip counted by the KPIs.
function reviewRows(rows: VideoSubmissionDbRow[]): ReviewClip[] {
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
      playback: clip.videoUrl.startsWith("r2://") ? "/api/videos/" + clip.id : null,
      external: clip.videoUrl.startsWith("https://") ? clip.videoUrl : null,
      proof: clip.proof?.startsWith("https://") ? clip.proof : null,
    };
  }).reverse();
}

export default async function QueueView({ status }: { status?: string }) {
  const { db, orgId } = await workspace();
  const results = await Promise.all([
    readPages<VideoSubmissionDbRow>((a, b) => db.from("video_submissions")
      .select("id,creator_id,campaign_id,analytics_proof_url,creator_handle,social_handle,client_name,brief_ref,clip_title,video_url,duration_seconds,qa_status,qa_flags_json,transcript_snippet,video_sha256,airtable_record_id,review_note,reviewed_at,submitted_at", { count: "exact" })
      .eq("org_id", orgId).order("submitted_at", { ascending: false }).order("id").range(a, b)),
    readPages((a, b) => db.from("creators").select("id,handle", { count: "exact" })
      .eq("org_id", orgId).order("handle").order("id").range(a, b)),
    readPages((a, b) => db.from("campaigns").select("id,client_name", { count: "exact" })
      .eq("org_id", orgId).order("client_name").order("id").range(a, b)),
    db.from("live_posts").select("id", { count: "exact", head: true }).eq("org_id", orgId)
      .not("spark_code", "is", null).lte("spark_expires_at", new Date(Date.now() + 7 * 86400000).toISOString()),
  ]).catch(() => null);
  if (!results) return <p role="alert" className="cr-card p-5">Unable to load the review queue. Refresh to try again.</p>;
  const [rows, creators, campaigns, sparks] = results;
  const path = intakePath(orgId);
  if (!rows.length) return <>
    <QueueMetrics pending={0} approved={0} fixes={0} spark={sparks.count ?? 0} />
    <EmptyStateCard title="No creator drafts in the queue yet"
      description="Share your agency intake link with creators to collect the first draft."
      primaryHref={path} primaryLabel="Open intake form" />
  </>;
  return <ReviewWorkspace key={status ?? "default"} initial={reviewRows(rows)} initialStatus={status}
    creators={creators} campaigns={campaigns} spark={sparks.count ?? 0} intakePath={path} now={Date.now()} />;
}
