"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import { useRouter } from "next/navigation";
import type { Campaign } from "@/lib/roster";
import RecordEditor from "@/components/RecordEditor";

export default function ClientActions({ campaign, path }: { campaign: Campaign; path: string | null }) {
  const [editing, setEditing] = useState<boolean | null>(null);
  const [feedback, setFeedback] = useState<"Copied" | "failed" | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (feedback !== "Copied") return;
    const timer = setTimeout(() => setFeedback(null), 2200);
    return () => clearTimeout(timer);
  }, [feedback]);

  async function copy() {
    if (!path) return;
    try {
      await navigator.clipboard.writeText(new URL(path, window.location.origin).href);
      setFeedback("Copied");
    } catch {
      setFeedback("failed");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      {path ? <>
        <button type="button" className="cr-btn min-w-[210px] max-sm:w-full" onClick={copy} aria-live="polite">
          {feedback === "Copied" ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
          {feedback === "Copied" ? "Copied" : "Copy client report link"}
        </button>
        <a href={path} target="_blank" rel="noreferrer noopener"
          className="inline-flex min-h-11 items-center gap-1 pointer-fine:hover:underline">
          Open report <ArrowUpRight size={15} aria-hidden />
        </a>
      </> : <p role="status" className="text-[var(--text-2)]">Report links are unavailable. Ask your administrator to enable sharing.</p>}
      <button type="button" className="cr-press min-h-11 text-[var(--text-2)] pointer-fine:hover:text-[var(--text)]"
        onClick={event => setEditing(event.detail > 0)}>Edit brief &amp; rates</button>
      {feedback === "failed" && <p role="alert" className="w-full text-[var(--text-2)]">
        Couldn’t copy the link. Open the report and copy its address.
      </p>}
      {editing !== null && <RecordEditor kind="campaign" record={campaign} campaigns={[]} animate={editing}
        onClose={(_, saved) => { setEditing(null); if (saved) router.refresh(); }} />}
    </div>
  );
}
