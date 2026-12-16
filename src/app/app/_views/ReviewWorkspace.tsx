"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  feedbackHint, filterQueue, filters, nextPending, queueShortcut, relativeTime, statusLabels, validFeedback,
  type Filter, type ReviewClip,
} from "@/lib/qa-queue";
import ReviewDetails, { type AssignmentOptions, type Decision } from "./ReviewDetails";
import QueueMetrics from "./QueueMetrics";

const decisions = { approve: "approved", request_fix: "revision_requested", reject_duplicate: "rejected_duplicate" } as const;
type Notice = { warning: boolean; text: string; delivery?: boolean };

export default function ReviewWorkspace({ initial, initialStatus, now, spark, creators, campaigns, intakePath }: AssignmentOptions & {
  initial: ReviewClip[]; initialStatus?: string; now: number; spark: number; intakePath: string;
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
  const visible = useMemo(() => filterQueue(clips, filter, query), [clips, filter, query]);
  const totals = useMemo(() => {
    const counts = { pending_qa: 0, approved: 0, revision_requested: 0, rejected_duplicate: 0 };
    for (const clip of clips) counts[clip.qaStatus]++;
    return counts;
  }, [clips]);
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
    requestAnimationFrame(() => pane.current?.scrollIntoView({ block: "start" }));
  }
  function pick(id: string) {
    setSelected(id);
    setDetail(true);
    if (!desktop) focusPane();
  }
  function selectStatus(value: Filter, clearQuery = true) {
    setFilter(value);
    setSelected(null);
    setDetail(false);
    if (clearQuery) setQuery("");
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
          requestAnimationFrame(() => list.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" }));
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
      const next = nextPending(filterQueue(clips, "all", query), active.id);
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
      <QueueMetrics pending={totals.pending_qa}
        approved={totals.approved}
        fixes={totals.revision_requested}
        active={filter} select={selectStatus} spark={spark} busy={busy} />
      <div ref={pane} className="scroll-mt-28 lg:scroll-mt-20">
        <div aria-live="polite">
          {(notice || busy) && (
            <div className="cr-card mb-3 flex flex-wrap items-center gap-x-4 px-4 py-2 text-sm">
              <span className={notice?.warning ? "text-[var(--danger)]" : undefined}>{busy ? "Saving…" : notice?.text}</span>
              {notice?.delivery && <Link href="/app?view=connections" className="underline">Connections &amp; Rules</Link>}
              {!busy && <button className="ml-auto min-w-11 text-xs" onClick={() => setNotice(null)}>Dismiss</button>}
            </div>
          )}
        </div>
        <div className="grid min-w-0 items-start gap-3 lg:grid-cols-[294px_minmax(0,1fr)]">
          <section className={"cr-card min-w-0 overflow-hidden " + (detail && active ? "hidden lg:block" : "")} aria-label="Review queue">
            <div className="p-3">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-base font-semibold">Clips <span className="font-mono text-xs text-[var(--text-2)]">{visible.length}</span></h2>
                <Link className="text-xs font-medium" href={intakePath}>+ New submission</Link>
              </div>
              <input ref={search} type="search" aria-label="Search clips" placeholder="Search clips or creators"
                className="cr-input w-full" value={query} disabled={busy} onChange={event => {
                  setQuery(event.target.value);
                  setSelected(null);
                  if (list.current) list.current.scrollTop = 0;
                }} />
              <div className="mt-2 grid grid-cols-2 gap-1 text-xs" role="group" aria-label="Clip filters">
                {filters.map(value => (
                  <button key={value} disabled={busy} aria-pressed={filter === value} onClick={() => selectStatus(value, false)}
                    className="rounded-lg text-[var(--text-2)] hover:bg-[var(--surface-2)] aria-pressed:bg-[#7B8CFF]/10 aria-pressed:text-[#7B8CFF]">
                    {value === "all" ? "All" : statusLabels[value]}
                  </button>
                ))}
              </div>
            </div>
            <div ref={list} className="relative lg:max-h-[56dvh] lg:overflow-y-auto">
              {visible.map(clip => (
                <button key={clip.id} disabled={busy} onClick={() => pick(clip.id)} aria-current={active.id === clip.id}
                  className="block w-full border-t border-[var(--border)] px-4 py-3 text-left text-sm hover:bg-[var(--surface-2)] aria-current:bg-[#7B8CFF]/10 aria-current:shadow-[inset_3px_0_#7B8CFF]">
                  <span className="flex items-center justify-between gap-2 text-xs text-[var(--text-2)]">
                    {clip.creatorHandle}<time className="shrink-0" dateTime={clip.submittedAt}>{relativeTime(clip.submittedAt, clock)}</time>
                  </span>
                  <span className="my-1.5 block font-semibold">{clip.clipTitle}</span>
                  <span className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={clip.qaStatus === "approved" ? "cr-pill-ok" : "rounded-full bg-[var(--bg)] px-2 py-1 text-[var(--text-2)]"}>{statusLabels[clip.qaStatus]}</span>
                    {clip.isDuplicateHash && <span>Duplicate</span>}
                    {clip.qaResult.checks.some(check => check.status === "flag") && <span className="text-[var(--danger)]">Flagged</span>}
                  </span>
                </button>
              ))}
            </div>
            {!active && <p className="p-4 text-sm text-[var(--text-2)]">No matching clips. Try a different filter.</p>}
            <p className="hidden border-t border-[var(--border)] p-3 text-xs text-[var(--text-2)] lg:block">J / K navigate · / search · F feedback</p>
          </section>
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
