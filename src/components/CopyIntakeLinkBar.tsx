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
      <div className="flex items-start gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-[12px] text-[#78350F]">
        <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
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
          className="press-btn inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[12px] font-semibold text-[#0F172A] hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
        >
          {copied && <CheckIcon className="h-3.5 w-3.5 text-[#15803D]" />}
          <span>{copied ? "Link copied" : "Copy submit link"}</span>
        </button>
        <Link
          href={intakePath}
          target="_blank"
          className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1D4ED8] hover:underline"
        >
          <span>Open form</span>
          <ArrowRightIcon className="h-3 w-3" />
        </Link>
      </div>
    );
  }

  return (
    <section className="editorial-panel bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-[15px] font-semibold text-[#0F172A]">
              Agency creator intake link
            </h2>
            <span className="rounded-full border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#15803D]">
              Active
            </span>
          </div>
          <p className="mt-1 text-[13px] text-[#475569]">
            Share this link in Discord or your creator briefs. Every uploaded clip or URL routes
            straight into your Daily QA queue.
          </p>
        </div>
      </div>

      <div className="mt-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1 overflow-x-auto rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 font-mono text-[12px] text-[#0F172A]">
          <span className="whitespace-nowrap">{fullUrl || intakePath}</span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="press-btn inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-[12px] font-semibold text-white hover:bg-[#1E40AF]"
          >
            {copied && <CheckIcon className="h-3.5 w-3.5" />}
            <span>{copied ? "Copied!" : "Copy link"}</span>
          </button>
          <Link
            href={intakePath}
            target="_blank"
            className="press-btn inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#0F172A] hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
          >
            <span>Open form ↗</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
