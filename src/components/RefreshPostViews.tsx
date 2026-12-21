"use client";

import { useState, useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { refreshPostViews } from "@/app/app/view-sync-actions";

export default function RefreshPostViews({ livePostId, configured }: {
  livePostId: string; configured: boolean;
}) {
  const [busy, start] = useTransition();
  const [message, setMessage] = useState("");

  function refresh() {
    start(async () => {
      try {
        setMessage((await refreshPostViews({ livePostId })).message);
      } catch {
        setMessage("Couldn’t refresh views. Try again later.");
      }
    });
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      {configured ? <span role="status" className="text-xs text-[var(--text-2)]">{busy ? "" : message}</span>
        : <span className="rounded-full bg-[var(--surface-2)] px-2.5 py-1 text-xs text-[var(--text-2)]">Sync not configured</span>}
      <button type="button" className="cr-btn-secondary min-h-11 text-sm disabled:cursor-not-allowed"
        disabled={!configured || busy} onClick={refresh}>
        <RefreshCw size={14} aria-hidden className={busy ? "motion-safe:animate-spin" : ""} />
        {busy ? "Refreshing…" : "Refresh now"}
      </button>
    </div>
  );
}
