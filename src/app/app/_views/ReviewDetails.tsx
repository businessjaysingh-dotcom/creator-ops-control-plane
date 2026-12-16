"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type RefObject } from "react";
import { statusLabels, type ReviewClip } from "@/lib/qa-queue";
import { assignClip } from "../actions";

export type AssignmentOptions = {
  creators: { id: string; handle: string }[];
  campaigns: { id: string; client_name: string }[];
};
export type Decision = "approve" | "request_fix" | "reject_duplicate";

export default function ReviewDetails({ clip, creators, campaigns, busy, setBusy, feedback, message, feedbackError, onMessage, onDecision, onAssign, back }: AssignmentOptions & {
  clip: ReviewClip; busy: boolean; setBusy: (value: boolean) => void;
  feedback: RefObject<HTMLTextAreaElement | null>; message: string; feedbackError: string;
  onMessage: (value: string) => void; onDecision: (decision: Decision) => void;
  onAssign: (creator: string, campaign: string) => void; back: () => void;
}) {
  const player = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = player.current;
    return () => { video?.pause(); };
  }, []);
  const linked = !!(clip.creatorId && clip.campaignId);
  const [notice, setNotice] = useState("");
  const assignment = useRef<HTMLDetailsElement>(null);
  const checks = [...clip.qaResult.checks].sort((a, b) => Number(b.status === "flag") - Number(a.status === "flag"));
  return (
    <article className="cr-card min-w-0 p-3 sm:p-4" aria-label="Clip review">
      <button onClick={back} disabled={busy} className="mb-1 text-sm text-[var(--text-2)] lg:hidden">← Back to clips</button>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">{clip.clipTitle}</h2>
          <p className="text-xs text-[var(--text-2)]">{clip.creatorHandle} · {clip.clientName} · {clip.durationLabel}</p>
        </div>
        <span className={clip.qaStatus === "approved" ? "cr-pill-ok" : "rounded-full bg-[var(--surface-2)] px-3 py-1 text-xs"}>{statusLabels[clip.qaStatus]}</span>
      </header>
      <div className={clip.playback ? "grid items-start gap-4 min-[1300px]:grid-cols-[minmax(200px,0.78fr)_1fr]" : "space-y-3"}>
        <div>
          {clip.playback ? (
            <video ref={player} key={clip.id} src={clip.playback} aria-label={clip.clipTitle} controls playsInline preload="metadata"
              className="mx-auto aspect-[9/16] w-full max-w-[min(100%,32dvh)] rounded-xl bg-black object-contain" />
          ) : clip.external ? (
            <a className="cr-btn-secondary w-full text-sm" href={clip.external} target="_blank" rel="noreferrer">Open external video ↗</a>
          ) : <p>Video link unavailable.</p>}
          <div className="flex flex-wrap justify-between gap-2 text-xs text-[var(--text-2)]">
            {clip.playback && <a href={clip.playback} target="_blank" rel="noreferrer">Open full video ↗</a>}
            {clip.proof && <a href={clip.proof} target="_blank" rel="noreferrer">Analytics proof ↗</a>}
          </div>
        </div>
        <div className="min-w-0 space-y-2.5 text-sm">
          {clip.duplicateMatchRef && <p className="rounded-lg bg-[var(--danger-soft)] p-3 text-xs">Duplicate of “{clip.duplicateMatchRef}”</p>}
          <section aria-label="Compliance checks">
            <h3 className="mb-2 flex items-center justify-between font-medium">
              Compliance checks
              <span className="font-mono text-xs text-[var(--text-2)]">{checks.length ? clip.qaResult.passedCount + "/" + checks.length + " passed" : "No checks"}</span>
            </h3>
            {checks.map((check, index) => (
              <details key={index} open={check.status === "flag"} className="border-t border-[var(--border)] text-xs">
                <summary className="cursor-pointer">
                  <span className="font-mono text-[var(--text-2)]">{check.timestamp}</span> {check.title}
                  <span className={check.status === "flag" ? "ml-2 text-[var(--danger)]" : "ml-2 text-[var(--text-muted)]"}>
                    {check.status === "flag" ? "Flag" : "Pass"}
                  </span>
                </summary>
                <p className="pb-3 text-[var(--text-2)]">{check.detail}</p>
              </details>
            ))}
            <details className="border-t border-[var(--border)] text-xs">
              <summary className="cursor-pointer">Transcript</summary>
              <p className="whitespace-pre-wrap pb-3 text-[var(--text-2)]">{clip.transcriptSnippet}</p>
            </details>
          </section>
          <details ref={assignment} open={!linked} className="rounded-lg bg-[var(--surface-2)] px-3 text-xs">
            <summary className="cursor-pointer font-medium">
              {linked ? "Payout assignment · Linked" : "Unassigned · Link a creator and campaign for payouts"}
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
          </details>
          {clip.reviewNote && (
            <p className="whitespace-pre-wrap text-xs text-[var(--text-2)]">Previous note · {clip.reviewNote}</p>
          )}
          <div>
            <label htmlFor="review-note" className="block font-medium">Review note</label>
            <p id="review-hint" className="mt-1 text-xs leading-relaxed text-[var(--text-2)]">
              Optional for Approve. Request fix and Reject duplicate require at least 4 characters, excluding spaces.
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
          <div className="flex flex-wrap gap-2">
            <button className="cr-btn cr-press" disabled={busy} onClick={() => onDecision("approve")}>Approve</button>
            <button className="cr-btn-secondary cr-press" disabled={busy} onClick={() => onDecision("request_fix")}>Request fix</button>
            <button className="cr-press min-w-11 text-xs text-[var(--text-2)]" disabled={busy} onClick={() => onDecision("reject_duplicate")}>Reject duplicate</button>
          </div>
        </div>
      </div>
    </article>
  );
}
