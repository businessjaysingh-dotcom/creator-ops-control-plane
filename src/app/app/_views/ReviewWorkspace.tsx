"use client";

import type { WebhookDeliveryLogItem } from "@/lib/submissions-store";
import { ClipThumbnail } from "./ClipThumbnail";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  feedbackHint, filterQueue, filters, nextPending, queueShortcut, relativeTime, statusLabels, validFeedback,
  type Filter, type ReviewClip,
} from "@/lib/qa-queue";
import ReviewDetails, { type AssignmentOptions, type Decision } from "./ReviewDetails";
import { viewMeta } from "./meta";
import QueueMetrics from "./QueueMetrics";

const decisions = { approve: "approved", request_fix: "revision_requested", reject_duplicate: "rejected_duplicate" } as const;
type Undo = {
  clipId: string; expectedStatus: ReviewClip["qaStatus"]; expectedReviewedAt?: string;
  restoreStatus: ReviewClip["qaStatus"]; restoreNote: string | null;
};
type Notice = { text: string; warning?: string; undo?: Undo; expiresAt?: number };

function providerName(provider: string) {
  return provider.charAt(0).toUpperCase() + provider.slice(1);
}

export function reviewDelivery(logs: Pick<WebhookDeliveryLogItem, "provider" | "status">[] = []) {
  const providers = (status: "delivered" | "failed") => logs.filter(log => log.status === status)
    .map(log => providerName(log.provider)).join(", ");
  const sent = providers("delivered");
  const failed = providers("failed");
  return { suffix: sent ? " · Sent to " + sent : "", warning: failed ? "Delivery failed for " + failed + "." : "" };
}

export default function ReviewWorkspace({ connected, initial, initialStatus, now, creators, campaigns }: AssignmentOptions & {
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
  useEffect(() => {
    if (!notice?.expiresAt) return;
    const timer = setTimeout(() => setNotice(current => current === notice ? null : current),
      Math.max(0, notice.expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [notice]);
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
      const target = event.target as HTMLElement;
      const key = queueShortcut(event, target.closest(".qa-player") ? null : target);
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
    if (!active || active.batched || busy) return;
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
        body: JSON.stringify({ action, message: note, clipId: active.id, expectedStatus: active.qaStatus, clipTitle: active.clipTitle, creatorHandle: active.creatorHandle }),
      });
      if (response.redirected) return location.assign("/login");
      const result = await response.json();
      if (!response.ok || result.dbUpdated !== true || result.clipId !== active.id || result.action !== action) {
        setNotice({ text: result.error ?? "Could not confirm the review. Refresh before retrying." });
        if (response.status === 409) router.refresh();
        focusPane();
        return;
      }
      const delivery = reviewDelivery(result.newWebhookLogs);
      const warning = [result.deliveryWarning, result.dbError, delivery.warning].filter(Boolean).join(" ");
      const status = decisions[action];
      const previous = result.previous ?? active;
      setNotice({
        text: active.creatorHandle + " · " + statusLabels[status] + delivery.suffix,
        warning: warning || undefined,
        expiresAt: Date.now() + 8000,
        undo: {
          clipId: active.id, expectedStatus: status, expectedReviewedAt: result.reviewedAt,
          restoreStatus: previous.qaStatus, restoreNote: previous.reviewNote,
        },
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
      setNotice({ text: "Could not confirm the review. Refresh before retrying." });
      focusPane();
    } finally {
      setBusy(false);
    }
  }

  async function reopen(change: Undo, undo = false) {
    if (busy) return;
    if (undo && (!notice?.expiresAt || Date.now() >= notice.expiresAt)) {
      setNotice(null);
      return;
    }
    const clip = clips.find(row => row.id === change.clipId);
    if (!clip) return;
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch("/api/qa/reopen", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(change),
      });
      if (response.redirected) return location.assign("/login");
      const result = await response.json();
      if (!response.ok || !result.ok || result.clipId !== clip.id) {
        setNotice({ text: result.error ?? "Could not reopen the clip. Refresh and try again." });
        router.refresh();
        return;
      }
      setClips(rows => rows.map(row => row.id === clip.id ?
        { ...row, qaStatus: change.restoreStatus, reviewNote: change.restoreNote } : row));
      setQuery("");
      setFilter(change.restoreStatus);
      pick(clip.id);
      setNotice({
        text: clip.creatorHandle + (undo ? " · Review undone." : " · Reopened for review."),
        expiresAt: Date.now() + 4000,
      });
      if (desktop) requestAnimationFrame(() => list.current?.querySelector('[aria-current="true"]')
        ?.scrollIntoView({ block: "nearest", behavior: "instant" }));
      router.refresh();
    } catch {
      setNotice({ text: "Could not confirm the change. Refresh and check the clip." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="qa-tools">
        <h1 className="hidden shrink-0 text-[19px] font-bold tracking-tight lg:block">{viewMeta.qa.title}</h1>
        <QueueMetrics counts={totals} active={filter} select={selectStatus} busy={busy} />
      </div>
      <div ref={pane} className="scroll-mt-28 lg:scroll-mt-20">
        <div role="status" aria-live="polite" aria-atomic="true">
          {notice && (
            <div className="cr-card qa-toast">
              <span className="min-w-0 flex-1">
                {notice.text}
                {notice.warning && <span className="block text-xs text-[var(--text-2)]">
                  {notice.warning} <Link href="/app?view=connections" className="underline">Connections</Link>
                </span>}
              </span>
              {notice.undo && <button className="cr-press min-w-11 font-semibold" disabled={busy}
                onClick={() => notice.undo && reopen(notice.undo, true)}>Undo</button>}
              <button className="cr-press min-w-11 text-[var(--text-2)]" onClick={() => setNotice(null)}>Dismiss</button>
            </div>
          )}
          {busy && <span className="sr-only">Saving…</span>}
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
                      {filter === "all" && <span className="qa-status" data-status={clip.qaStatus}>{statusLabels[clip.qaStatus]}</span>}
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
          {showDetail && <ReviewDetails key={active.id} clip={active} connected={connected?.map(providerName) ?? null} creators={creators} campaigns={campaigns}
            busy={busy} setBusy={setBusy} feedback={feedback} message={message}
            feedbackError={feedbackError}
            onMessage={text => {
              setFeedbackError("");
              setDrafts(previous => ({ ...previous, [active.id]: text }));
            }}
            back={() => { setDetail(false); focusPane(); }} onDecision={review}
            onReopen={() => reopen({ clipId: active.id, expectedStatus: active.qaStatus,
              restoreStatus: "pending_qa", restoreNote: null })}
            onAssign={(creatorId, campaignId) => setClips(rows => rows.map(row => row.id === active.id ? { ...row, creatorId, campaignId } : row))} />}
        </div>
      </div>
    </>
  );
}
