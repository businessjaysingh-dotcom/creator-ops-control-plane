"use client";

import { ArrowLeft, ExternalLink, RefreshCw } from "lucide-react";
import Link from "next/link";
import ReviewPlayer from "@/components/ReviewPlayer";
import { useRef, useState, type RefObject } from "react";
import { statusLabels, type ReviewClip } from "@/lib/qa-queue";
import { assignClip } from "../actions";

export type AssignmentOptions = {
  connected: string[] | null;
  creators: { id: string; handle: string }[];
  campaigns: { id: string; client_name: string }[];
};
export type Decision = "approve" | "request_fix" | "reject_duplicate";

export default function ReviewDetails({ clip, connected, creators, campaigns, busy, setBusy, feedback, message, feedbackError, onMessage, onDecision, onAssign, onReopen, back }: AssignmentOptions & {
  clip: ReviewClip; busy: boolean; setBusy: (value: boolean) => void;
  feedback: RefObject<HTMLTextAreaElement | null>; message: string; feedbackError: string;
  onMessage: (value: string) => void; onDecision: (decision: Decision) => void;
  onReopen: () => void;
  onAssign: (creator: string, campaign: string) => void; back: () => void;
}) {
  const player = useRef<HTMLVideoElement>(null);
  const linked = !!(clip.creatorId && clip.campaignId);
  const [notice, setNotice] = useState("");
  const assignment = useRef<HTMLDetailsElement>(null);
  const checks = [...clip.qaResult.checks].sort((a, b) => Number(b.status === "flag") - Number(a.status === "flag"));
  return (
    <article className="qa-review" aria-label="Clip review">
      <button onClick={back} disabled={busy} className="flex items-center gap-2 text-sm text-[var(--text-2)] lg:hidden">
        <ArrowLeft size={16} aria-hidden /> Back to clips
      </button>
      <div className="qa-stage">
        {clip.playback ? (
          <ReviewPlayer player={player} src={clip.playback} title={clip.clipTitle} poster={clip.poster} />
        ) : clip.external ? (
          <a className="cr-btn-secondary text-sm" href={clip.external} target="_blank" rel="noreferrer">
            Open external video <ExternalLink size={15} aria-hidden />
          </a>
        ) : <p>Video link unavailable.</p>}
      </div>
      <div className="qa-rail">
        <header>
          <div className="flex flex-wrap items-center gap-2">
            <span className="qa-status" data-status={clip.qaStatus}>{statusLabels[clip.qaStatus]}</span>
            <span className="ml-auto text-xs tabular-nums text-[var(--text-2)]">{clip.durationLabel}</span>
            {clip.playback && <a href={clip.playback} className="min-w-11 justify-center text-[var(--text-2)]"
              aria-label="Open full video" title="Open full video" target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden /></a>}
          </div>
          <h2 className="text-lg font-semibold tracking-tight">{clip.clipTitle}</h2>
          <p className="mt-1 mb-3 text-sm text-[var(--text-2)]">{clip.creatorHandle} · {clip.clientName}</p>
          {!clip.batched && (connected === null || connected.length > 0) && (
            <p className="mb-3 flex items-center gap-1.5 text-xs text-[var(--text-2)]">
              <RefreshCw size={13} aria-hidden />
              {connected ? "Syncs to " + connected.join(", ") : "Connection status unavailable"}
            </p>
          )}
          {clip.proof && <a href={clip.proof} className="gap-1 text-xs" target="_blank" rel="noreferrer">Analytics proof <ExternalLink size={14} aria-hidden /></a>}
        </header>
        {clip.duplicateMatchRef && <p className="rounded-lg bg-[var(--danger-soft)] p-3 text-xs">Duplicate of “{clip.duplicateMatchRef}”</p>}
        <section aria-label="Review checks">
          {!checks.length && <p className="py-3 text-[var(--text-2)]">No checks available.</p>}
          {checks.map((check, index) => (
            <details key={index} open={check.status === "flag"}>
              <summary>
                {check.title} <span className={check.status === "flag" ? "text-[var(--danger)]" : "text-[var(--text-muted)]"}>
                  {check.status === "flag" ? "Flag" : "Pass"}
                </span>
              </summary>
              {check.seconds !== null && check.timestamp && clip.playback && (
                <button type="button" className="text-[#7B8CFF] tabular-nums"
                  onClick={() => { if (player.current && check.seconds !== null) player.current.currentTime = check.seconds; }}>
                  Jump to {check.timestamp}
                </button>
              )}
              <p className="pb-3 text-[var(--text-2)]">{check.detail}</p>
            </details>
          ))}
          <details>
            <summary>Creator notes</summary>
            <p className="whitespace-pre-wrap pb-3 text-[var(--text-2)]">{clip.transcriptSnippet}</p>
          </details>
        </section>
        {!clip.batched && <details ref={assignment} open={!linked}>
          <summary>
            {linked ? "Payout assignment · Linked" : "Link a creator and campaign for payouts"}
          </summary>
          {creators.length && campaigns.length ? (
            <form className="space-y-2 pb-3" onSubmit={async event => {
              event.preventDefault();
              const fields = new FormData(event.currentTarget);
              setBusy(true);
              setNotice("");
              try {
                await assignClip(fields);
                onAssign(String(fields.get("creator")), String(fields.get("campaign")));
                if (assignment.current) assignment.current.open = false;
              } catch { setNotice("Could not confirm the assignment. Refresh and check the clip."); }
              finally { setBusy(false); }
            }}>
              <input type="hidden" name="clip" value={clip.id} />
              <label className="block">Creator
                <select name="creator" required defaultValue={clip.creatorId} className="cr-input mt-1 w-full">
                  <option value="">Select creator</option>
                  {creators.map(c => <option value={c.id} key={c.id}>{c.handle}</option>)}
                </select>
              </label>
              <label className="block">Campaign
                <select name="campaign" required defaultValue={clip.campaignId ?? ""} className="cr-input mt-1 w-full">
                  <option value="">Select campaign</option>
                  {campaigns.map(c => <option value={c.id} key={c.id}>{c.client_name}</option>)}
                </select>
              </label>
              <button className="cr-btn-secondary" disabled={busy}>Save link</button>
              {notice && <p role="alert">{notice}</p>}
            </form>
          ) : <Link className="underline" href="/app?view=roster">Add a creator and campaign</Link>}
        </details>}
        {clip.reviewNote && (
          <p className="whitespace-pre-wrap text-xs text-[var(--text-2)]">Previous note · {clip.reviewNote}</p>
        )}
        {clip.batched ? (
          <p className="qa-note text-[var(--text-2)]">Included in a payout batch</p>
        ) : <>
          {clip.qaStatus !== "pending_qa" && (
            <button type="button" className="cr-btn-secondary cr-press my-3 text-sm"
              disabled={busy} onClick={onReopen}>Reopen for review</button>
          )}
          <div className="qa-note">
            <label htmlFor="review-note" className="block font-medium">Review note</label>
            <p id="review-hint" className="mt-1 text-xs leading-relaxed text-[var(--text-2)]">
              Optional for Approve. For fixes or duplicates, enter 4+ characters excluding spaces.
            </p>
            <textarea id="review-note" name="message" autoComplete="off" ref={feedback} disabled={busy}
              value={message} onChange={e => onMessage(e.target.value)} aria-invalid={!!feedbackError}
              aria-describedby={feedbackError ? "review-hint review-error" : "review-hint"}
              className="cr-input mt-2 block w-full scroll-mt-32 aria-invalid:border-[var(--danger)]"
              maxLength={1200} rows={2} />
            <p id="review-error" aria-live="polite" className="mt-2 text-sm text-[var(--danger)] empty:mt-0">
              {feedbackError}
            </p>
          </div>
          <div className="qa-decisions">
            <button className="cr-btn cr-press" disabled={busy} onClick={() => onDecision("approve")}>Approve</button>
            <button className="cr-btn-secondary cr-press" disabled={busy} onClick={() => onDecision("request_fix")}>Request fix</button>
            <button className="cr-btn-secondary cr-press qa-reject" disabled={busy} onClick={() => onDecision("reject_duplicate")}>Reject duplicate</button>
          </div>
        </>}
      </div>
    </article>
  );
}
