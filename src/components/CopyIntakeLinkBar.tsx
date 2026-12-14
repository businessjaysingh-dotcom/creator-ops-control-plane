"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertIcon, ArrowRightIcon, CheckIcon } from "@/components/Icons";

export default function CopyIntakeLinkBar({
  intakePath,
  compact = false,
}: {
  intakePath: string;
  compact?: boolean;
}) {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);

  const isShareable = intakePath.startsWith("/submit");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const fullUrl = isShareable ? `${origin}${intakePath}` : "";

  async function handleCopy() {
    if (!fullUrl) return;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  if (!isShareable) {
    return (
      <div className="flex items-start gap-2 rounded-xl border border-[var(--border)] bg-[var(--warning-soft)] px-4 py-3 text-[12px] text-[var(--text-2)]">
        <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-2)]" />
        <span>
          Signed creator intake links require <code className="font-mono">CADENCE_INTAKE_SECRET</code>{" "}
          to be set by your deployment administrator.
        </span>
      </div>
    );
  }

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="cr-btn-secondary text-sm"
        >
          {copied && <CheckIcon className="h-3.5 w-3.5 text-[var(--text)]" />}
          <span>{copied ? "Link copied" : "Copy submit link"}</span>
        </button>
        <Link
          href={intakePath}
          target="_blank"
          className="inline-flex min-h-11 items-center gap-1 text-[12px] font-semibold text-[var(--text)] hover:underline"
        >
          <span>Open form</span>
          <ArrowRightIcon className="h-3 w-3" />
        </Link>
      </div>
    );
  }

  return (
    <section className="cr-card bg-[var(--surface)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-[15px] font-semibold text-[var(--text)]">
              Agency creator intake link
            </h2>
            <span className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text)]">
              Active
            </span>
          </div>
          <p className="mt-1 text-[13px] text-[var(--text-2)]">
            Share this link in Discord or your creator briefs. Every uploaded clip or URL routes
            straight into your Daily QA queue.
          </p>
        </div>
      </div>

      <div className="mt-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1 overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 font-mono text-[12px] text-[var(--text)]">
          <span className="whitespace-nowrap">{fullUrl || intakePath}</span>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="cr-btn text-sm"
          >
            {copied && <CheckIcon className="h-3.5 w-3.5" />}
            <span>{copied ? "Copied!" : "Copy link"}</span>
          </button>
          <Link
            href={intakePath}
            target="_blank"
            className="cr-btn-secondary text-sm"
          >
            <span>Open form ↗</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
