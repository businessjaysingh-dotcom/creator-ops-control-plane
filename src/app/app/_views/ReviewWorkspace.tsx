"use client";

import { Film, Link2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  feedbackHint, filterQueue, filters, nextPending, queueShortcut, relativeTime, statusLabels, validFeedback,
  type Filter, type ReviewClip,
} from "@/lib/qa-queue";
import ReviewDetails, { type AssignmentOptions, type Decision } from "./ReviewDetails";
import WorkspaceNav from "./WorkspaceNav";
import QueueMetrics from "./QueueMetrics";

const decisions = { approve: "approved", request_fix: "revision_requested", reject_duplicate: "rejected_duplicate" } as const;
type Notice = { warning: boolean; text: string; delivery?: boolean };

export function ClipThumbnail({ clip }: { clip: Pick<ReviewClip, "poster" | "external" | "durationLabel"> }) {
  const [failed, setFailed] = useState(false);
  const Icon = clip.external ? Link2 : Film;
  return (
    <span className="qa-thumbnail">
      {clip.poster && !failed ? (
        <img src={clip.poster} width={40} height={72} alt="" loading="lazy" decoding="async"
          className="object-cover" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      ) : (
        <>
          <Icon aria-hidden size={16} />
          {clip.durationLabel && <span className="tabular-nums">{clip.durationLabel}</span>}
        </>
      )}
    </span>
  );
}

export default function ReviewWorkspace({ initial, initialStatus, now, spark, creators, campaigns }: AssignmentOptions & {
  initial: ReviewClip[]; initialStatus?: string; now: number; spark: number;
}) {
  const router = useRouter();
  const [clips, setClips] = useState(initial);
  const [filter, setFilter] = useState<Filter>(() => filters.find(f => f === initialStatus) ??
    (initial.some(c => c.qaStatus === "pending_qa") ? "pending_qa" : "all"));
  const [clock, setClock] = useState(now);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [desktop, setDesktop] = useState(false);
  const [detail, setDetail] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedbackError, setFeedbackError] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const feedback = useRef<HTMLTextAreaElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const matches = useMemo(() => filterQueue(clips, "all", query), [clips, query]);
  const visible = useMemo(() => filter === "all" ? matches : matches.filter(c => c.qaStatus === filter), [matches, filter]);
  const totals = useMemo(() => {
    const counts = { all: matches.length, pending_qa: 0, approved: 0, revision_requested: 0, rejected_duplicate: 0 };
    for (const clip of matches) counts[clip.qaStatus]++;
    return counts;
  }, [matches]);
  const active = visible.find(c => c.id === selected) ?? visible[0];
  const message = active ? drafts[active.id] ?? "" : "";
  const showDetail = !!active && (desktop || detail);

  useEffect(() => setClips(initial), [initial]);
  useEffect(() => setFeedbackError(""), [active?.id]);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const resize = () => setDesktop(media.matches);
    resize();
    media.addEventListener("change", resize);
    const interval = setInterval(() => setClock(Date.now()), 60000);
    return () => {
      media.removeEventListener("change", resize);
      clearInterval(interval);
    };
  }, []);

  function focusPane() {
    if (!desktop) requestAnimationFrame(() => pane.current?.scrollIntoView({ block: "start", behavior: "instant" }));
  }
  function pick(id: string) {
    setSelected(id);
    setDetail(true);
    if (!desktop) focusPane();
  }
  function selectStatus(value: Filter) {
    setFilter(value);
    setSelected(null);
    setDetail(false);
    if (list.current) list.current.scrollTop = 0;
  }

  useEffect(() => {
    const keyDown = (event: KeyboardEvent) => {
      const key = queueShortcut(event, event.target as HTMLElement);
      if (busy || !key) return;
      event.preventDefault();
      if (key === "/") {
        setDetail(false);
        requestAnimationFrame(() => search.current?.focus());
      } else if (active && key === "f") {
        setDetail(true);
        requestAnimationFrame(() => feedback.current?.focus());
      } else if (active) {
        const index = visible.indexOf(active) + (key === "j" ? 1 : -1);
        const next = visible[index];
        if (next) {
          setSelected(next.id);
          requestAnimationFrame(() => list.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest", behavior: "instant" }));
        }
      }
    };
    document.addEventListener("keydown", keyDown);
    return () => document.removeEventListener("keydown", keyDown);
  }, [visible, active, busy]);

  async function review(action: Decision) {
    if (!active || busy) return;
    const note = message.trim();
    if (!validFeedback(action, note)) {
      setFeedbackError(feedbackHint);
      feedback.current?.focus();
      return;
    }
    setFeedbackError("");
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch("/api/qa/feedback", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, message: note, clipId: active.id, clipTitle: active.clipTitle, creatorHandle: active.creatorHandle }),
      });
      if (response.redirected) return location.assign("/login");
      const result = await response.json();
      if (!response.ok || result.dbUpdated !== true || result.clipId !== active.id || result.action !== action) {
        setNotice({ warning: true, text: result.error ?? "Could not confirm the review. Refresh before retrying." });
        focusPane();
        return;
      }
      const failed = result.newWebhookLogs?.some((log: { status: string }) => log.status === "failed");
      const warning = result.deliveryWarning || result.dbError || (failed && "Delivery failed.");
      const status = decisions[action];
      const saved = action === "approve"
        ? (note ? `Approved “${active.clipTitle}”.` : `Approved “${active.clipTitle}” without a note.`)
        : action === "request_fix"
          ? `Requested a fix for “${active.clipTitle}”.`
          : `Rejected “${active.clipTitle}” as a duplicate.`;
      setNotice({
        warning: !!warning, delivery: !!warning,
        text: warning ? saved + " " + warning : saved,
      });
      setClips(rows => rows.map(row => row.id === active.id ? { ...row, qaStatus: status, reviewNote: note || null } : row));
      setDrafts(previous => ({ ...previous, [active.id]: "" }));
      const next = nextPending(matches, active.id);
      if (next) {
        if (filter !== "all") setFilter("pending_qa");
        setSelected(next);
        setDetail(true);
      } else {
        setSelected(null);
        setDetail(false);
      }
      focusPane();
      requestAnimationFrame(() => {
        const bar = list.current;
        const row = bar?.querySelector<HTMLElement>('[aria-current="true"]');
        if (bar && row && (row.offsetTop < bar.scrollTop || row.offsetTop + row.offsetHeight > bar.scrollTop + bar.clientHeight)) {
          bar.scrollTop = row.offsetTop;
        }
      });
      router.refresh();
    } catch {
      setNotice({ warning: true, text: "Could not confirm the review. Refresh before retrying." });
      focusPane();
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="qa-tools">
        <QueueMetrics counts={totals} active={filter} select={selectStatus} busy={busy} />
        <WorkspaceNav tabs counts={{ spark }} />
      </div>
      <div ref={pane} className="scroll-mt-28 lg:scroll-mt-20">
        <div aria-live="polite">
          {(notice || busy) && (
            <div className="qa-notice flex flex-wrap items-center gap-x-4 px-4 text-sm">
              <span className={notice?.warning ? "text-[var(--danger)]" : undefined}>{busy ? "Saving…" : notice?.text}</span>
              {notice?.delivery && <Link href="/app?view=connections" className="underline">Connections &amp; Rules</Link>}
              {!busy && <button className="ml-auto min-w-11 text-xs" onClick={() => setNotice(null)}>Dismiss</button>}
            </div>
          )}
        </div>
        <div className="qa-desk">
          <section className={"qa-queue " + (detail && active ? "hidden lg:flex" : "flex")} aria-label="Daily QA clips">
            <div className="p-3">
              <input ref={search} type="search" name="clips" autoComplete="off" aria-label="Search clips"
                placeholder="Search clips…" className="cr-input w-full"
                value={query} disabled={busy} onChange={event => {
                  setQuery(event.target.value);
                  setSelected(null);
                  if (list.current) list.current.scrollTop = 0;
                }} />
            </div>
            <div ref={list} className="qa-list">
              {visible.map(clip => (
                <button key={clip.id} disabled={busy} onClick={() => pick(clip.id)} aria-current={active.id === clip.id}>
                  <ClipThumbnail key={clip.poster} clip={clip} />
                  <span className="min-w-0">
                    <span className="flex justify-between gap-2 text-xs text-[var(--text-2)]">
                      <span className="truncate">{clip.creatorHandle}</span>
                      <time className="shrink-0 tabular-nums" dateTime={clip.submittedAt}>{relativeTime(clip.submittedAt, clock)}</time>
                    </span>
                    <span className="my-1.5 line-clamp-2 font-semibold">{clip.clipTitle}</span>
                    <span className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="qa-status" data-status={clip.qaStatus}>{statusLabels[clip.qaStatus]}</span>
                      {clip.isDuplicateHash && clip.qaStatus !== "rejected_duplicate" && <span>Same file</span>}
                      {clip.qaResult.hasBlockingFlag && <span className="text-[var(--danger)]">Flagged</span>}
                    </span>
                  </span>
                </button>
              ))}
            </div>
            <p className="hidden border-t border-[var(--border)] p-3 text-xs text-[var(--text-2)] lg:block">J / K clips · / search · F note</p>
          </section>
          {!active && <p role="status" className="p-6 text-sm text-[var(--text-2)] lg:place-self-center">
            No matching clips. Try a different filter or search.
          </p>}
          {showDetail && <ReviewDetails key={active.id} clip={active} creators={creators} campaigns={campaigns}
            busy={busy} setBusy={setBusy} feedback={feedback} message={message}
            feedbackError={feedbackError}
            onMessage={text => {
              setFeedbackError("");
              setDrafts(previous => ({ ...previous, [active.id]: text }));
            }}
            back={() => { setDetail(false); focusPane(); }} onDecision={review}
            onAssign={(creatorId, campaignId) => setClips(rows => rows.map(row => row.id === active.id ? { ...row, creatorId, campaignId } : row))} />}
        </div>
      </div>
    </>
  );
}
