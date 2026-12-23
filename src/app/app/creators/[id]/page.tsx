import { intakePath } from "@/lib/intake";
import Link from "next/link";
import { notFound } from "next/navigation";
import PostStatus from "@/components/PostStatus";
import { ArrowLeft, ArrowRight, ExternalLink } from "lucide-react";
import { z } from "zod";
import LocalTime from "@/components/LocalTime";
import { workspace } from "@/lib/session";
import { readPages } from "@/lib/read-pages";
import { taxFormName } from "@/lib/tax-forms";
import { dollars, livePostUrl, rosterHref, rosterRows, type RosterQuery } from "@/lib/roster";
import { statusLabels } from "@/lib/qa-queue";
import { missingPosterColumn, type VideoSubmissionDbRow } from "@/lib/submissions-store";
import { rosterProfiles } from "../../_views/roster-profiles";
import { ClipThumbnail } from "../../_views/ClipThumbnail";
import { providerConfigured } from "@/lib/view-sync/providers";
import type { SocialAccount } from "@/lib/social-accounts";
import CreatorDetailClient, { CreatorHandles } from "./CreatorDetailClient";

export const metadata = { title: "Creator details", robots: { index: false } };

const fields = "id,creator_id,campaign_id,client_name,clip_title,qa_status,submitted_at,duration_seconds,qa_flags_json,reviewed_at,review_note,live_post_url,analytics_proof_url";
type Clip = Pick<VideoSubmissionDbRow, "id" | "creator_id" | "campaign_id" | "client_name" | "clip_title" |
  "qa_status" | "submitted_at" | "duration_seconds" | "qa_flags_json" | "reviewed_at" | "review_note" | "analytics_proof_url" | "poster_url"> & { live_post_url: string | null };
type Account = SocialAccount & {
  live_posts: { id: string; platform: SocialAccount["platform"] | null; status: string; sync_locked_at: string | null }[];
};
const types = { base_video: "Base pay", view_milestone: "View milestone", streak_bonus: "Streak bonus", adjustment: "Adjustment" };
const statuses = { ready: "Ready", approved: "Approved", paid: "Paid", missing_w9: "Held", hold_for_audit: "Held" };
type Period = { period_label: string };
type Entry = {
  id: string; creator_id: string; entry_type: keyof typeof types; amount_cents: number;
  status: keyof typeof statuses; hold_reason: string | null; payout_batches: Period | Period[] | null;
};

function clipDuration({ duration_seconds: seconds, qa_flags_json: flags }: Clip) {
  // Legacy submissions defaulted to 30 seconds even when no duration was supplied.
  if (flags && typeof flags === "object" && "durationKnown" in flags && flags.durationKnown === false) return null;
  if (!Number.isFinite(seconds) || seconds < 1) return null;
  return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
}

export default async function CreatorDetail({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<RosterQuery>;
}) {
  const context = await workspace();
  const { db, orgId } = context;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const [[creator], campaigns] = await rosterProfiles(context, id);
  if (!creator) notFound();

  const submissions = (poster: boolean) => readPages<Clip>((from, to) => {
    const table = db.from("video_submissions");
    const query = poster ? table.select(`${fields},poster_url`, { count: "exact" }) : table.select(fields, { count: "exact" });
    return query.eq("org_id", orgId).eq("creator_id", id)
      .order("submitted_at", { ascending: false }).order("id").range(from, to);
  });
  const [clips, ledger, accounts] = await Promise.all([
    submissions(true).catch(error => {
      if (!missingPosterColumn(error.cause)) throw error;
      return submissions(false);
    }),
    readPages<Entry>((from, to) => db.from("ledger_entries")
      .select("id,creator_id,entry_type,amount_cents,status,hold_reason,payout_batches(period_label)", { count: "exact" })
      .eq("org_id", orgId).eq("creator_id", id).eq("payout_batches.org_id", orgId)
      .order("created_at", { ascending: false }).order("id").range(from, to)),
    readPages<Account>((from, to) => db.from("social_accounts")
      .select("id,platform,handle,last_post_views,stall_flagged,live_posts(id,platform,status,sync_locked_at)", { count: "exact" })
      .eq("org_id", orgId).eq("creator_id", id)
      .eq("live_posts.org_id", orgId).not("live_posts.post_url", "is", null)
      .order("published_at", { referencedTable: "live_posts", ascending: false, nullsFirst: false })
      .order("created_at", { referencedTable: "live_posts", ascending: false })
      .order("id", { referencedTable: "live_posts" }).limit(1, { referencedTable: "live_posts" })
      .order("platform").order("handle").order("id").range(from, to)).catch(() => null),
  ]);
  const handles = accounts?.map(({ live_posts, ...account }) => {
    const latest = live_posts?.[0];
    if (!latest || latest.sync_locked_at || latest.status === "locked_verified") return account;
    return { ...account, refresh: {
      livePostId: latest.id, configured: providerConfigured(latest.platform ?? account.platform),
    } };
  });
  const [row] = rosterRows([creator], clips, ledger, campaigns);
  const paid = ledger.reduce((sum, entry) => sum + (entry.status === "paid" ? entry.amount_cents : 0), 0);
  const names = new Map(campaigns.map(c => [c.id, c.client_name]));

  const history = (
    <section aria-labelledby="history" className="min-w-0">
      <h2 id="history" className="mb-2 text-lg font-semibold">Payout history</h2>
      {!ledger.length && <p className="detail-empty">No payouts yet. Entries appear when a batch is approved.</p>}
      <ul>{ledger.map(entry => {
        const batch = Array.isArray(entry.payout_batches) ? entry.payout_batches[0] : entry.payout_batches;
        const held = statuses[entry.status] === "Held";
        return (
          <li key={entry.id} className="creator-entry">
            <div>
              <h3 className="font-medium">{batch?.period_label || "No batch"}</h3>
              <p className="text-xs text-[var(--text-2)]">{types[entry.entry_type]}</p>
              {held && <p className="mt-1 text-[var(--text-2)]">{entry.status === "missing_w9"
                ? `${taxFormName(creator.tax_form_type)} verification needed` : entry.hold_reason || "Views need review"}</p>}
            </div>
            <span className="font-medium tabular-nums">{dollars(entry.amount_cents)}</span>
            <span className={held ? "cr-pill-held" : "cr-pill-ok"}>{statuses[entry.status]}</span>
          </li>
        );
      })}</ul>
    </section>
  );

  return (
    <div className="roster creator-detail text-sm">
      <Link className="detail-link mb-2" href={rosterHref(await searchParams)}><ArrowLeft size={16} aria-hidden />Back to Roster</Link>
      <CreatorDetailClient submitPath={intakePath(orgId)} creator={row} campaigns={campaigns} paid={paid}
        handleCount={handles?.length} history={history}>
        <CreatorHandles creatorId={id} accounts={handles ?? null} />
        <section aria-labelledby="clips" className="mt-6">
          <div className="flex items-center justify-between">
            <h2 id="clips" className="text-lg font-semibold">Clips</h2>
            <Link className="detail-link" href="/app?view=qa">Open Daily QA <ArrowRight size={16} aria-hidden /></Link>
          </div>
          {!clips.length && <p className="detail-empty">No clips submitted yet.</p>}
          <ul>{clips.map(clip => {
            const live = livePostUrl(clip.live_post_url ?? clip.analytics_proof_url);
            const duration = clipDuration(clip);
            return (
              <li key={clip.id} className="creator-clip">
                <ClipThumbnail clip={{ poster: clip.poster_url ? "/api/videos/" + clip.id + "/poster" : null, durationLabel: "", external: null }} />
                <div>
                  <h3 className="font-semibold">{clip.clip_title}</h3>
                  <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-xs text-[var(--text-2)]">
                    <span>{names.get(clip.campaign_id ?? "") || clip.client_name || "No campaign linked"}</span>
                    <span><span className="sr-only">Uploaded </span><LocalTime iso={clip.submitted_at} /></span>
                    {duration && <span className="tabular-nums"><span className="sr-only">Duration </span>{duration}</span>}
                  </p>
                  {clip.review_note && <p className="mt-1 whitespace-pre-wrap text-[var(--text-2)]">{clip.review_note}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-x-4">
                  <span className={clip.qa_status === "approved" ? "cr-pill-ok" :
                    clip.qa_status === "rejected_duplicate" ? "cr-pill-danger" :
                    clip.qa_status === "revision_requested" ? "cr-pill-held" : "cr-pill-neutral"}>{statusLabels[clip.qa_status]}</span>
                  {clip.qa_status === "approved" ? <PostStatus href={live} title={creator.handle} /> :
                    live && <a className="detail-link" href={live} rel="noopener noreferrer" target="_blank">
                    Saved link <ExternalLink size={14} aria-hidden />
                  </a>}
                </div>
              </li>
            );
          })}</ul>
        </section>
      </CreatorDetailClient>
    </div>
  );
}
