"use client";

import Link from "next/link";
import React, { useRef, useState } from "react";
import { AlertIcon, ArrowRightIcon, CheckIcon, LockIcon, PlayFrameIcon } from "@/components/Icons";
import { videoSpec, videoTypes } from "@/lib/video-upload";
import type { SubmissionClip } from "@/lib/submissions-store";

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
  }
  if (bytes >= 1024) {
    return `${(bytes / 1024).toFixed(0)} KiB`;
  }
  return `${bytes} B`;
}

export default function CreatorSubmitForm({
  configured,
  agency,
  uploads,
}: {
  configured: boolean;
  agency?: string;
  uploads: boolean;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [stage, setStage] = useState("");
  const [progressPct, setProgressPct] = useState(0);
  const [mode, setMode] = useState<"file" | "link">(uploads ? "file" : "link");
  const [creatorHandle, setCreatorHandle] = useState("");
  const [socialHandle, setSocialHandle] = useState("");
  const [clientName, setClientName] = useState("");
  const [briefRef, setBriefRef] = useState("");
  const [clipTitle, setClipTitle] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [durationSeconds, setDurationSeconds] = useState("34");
  const [transcriptSnippet, setTranscriptSnippet] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [created, setCreated] = useState<{
    submission: Pick<SubmissionClip, "id" | "clipTitle" | "qaResult">;
    duplicateDetected: boolean;
  } | null>(null);

  function selectVideoFile(candidate: File | null) {
    setErrorMsg(null);
    if (!candidate) {
      setFile(null);
      return;
    }
    if (!videoSpec.safeParse({ size: candidate.size, type: candidate.type }).success) {
      setErrorMsg("Choose an MP4, MOV, or WebM video up to 250 MiB.");
      return;
    }
    setFile(candidate);
  }

  function fillSample(kind: "clean" | "flagged") {
    setErrorMsg(null);
    if (submitting) return;
    setCreated(null);
    setMode("link");
    setFile(null);
    const suffix = String(Math.floor(100 + Math.random() * 899));
    if (kind === "clean") {
      setCreatorHandle("@sofia.ugc");
      setSocialHandle("@sofia.macros");
      setClientName("CalAI");
      setBriefRef("Airtable Brief #CA-412");
      setClipTitle(`CalAI · Morning Macro Scan #${suffix}`);
      setVideoUrl(`https://drive.google.com/file/d/demo-clean-${suffix}/view`);
      setDurationSeconds("29");
      setTranscriptSnippet(
        "I started scanning my breakfast in 3 seconds every morning so I stopped guessing protein macros before work.",
      );
    } else {
      setCreatorHandle("@tessa.creates");
      setSocialHandle("@tessa.glow2");
      setClientName("GlowTrack");
      setBriefRef("Airtable Brief #GT-109");
      setClipTitle(`GlowTrack · Morning Routine #${suffix}`);
      setVideoUrl(`https://drive.google.com/file/d/demo-flag-${suffix}/view`);
      setDurationSeconds("38");
      setTranscriptSnippet(
        "This routine is clinically guaranteed to cure acne in 7 days if you scan your face every morning.",
      );
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    setProgressPct(15);

    try {
      setCreated(null);
      let receipt: string | undefined;
      if (mode === "file") {
        if (
          !file ||
          !videoSpec.safeParse({ size: file.size, type: file.type }).success
        ) {
          setErrorMsg("Choose an MP4, MOV or WebM video up to 250 MiB.");
          return;
        }
        setStage("Step 1/3 · Preparing private upload…");
        setProgressPct(25);
        const presign = await fetch("/api/submissions/presign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ agency, size: file.size, type: file.type }),
        });
        const signed = await presign.json();
        if (!presign.ok) {
          setErrorMsg(signed.error);
          return;
        }
        setStage("Step 2/3 · Uploading video to private archive…");
        setProgressPct(60);
        const put = await fetch(signed.url, {
          method: "PUT",
          headers: { "Content-Type": file.type, "If-None-Match": "*" },
          body: file,
          referrerPolicy: "no-referrer",
        });
        if (!put.ok) {
          setErrorMsg("Upload failed. Retry or switch to Google Drive / URL link.");
          return;
        }
        receipt = signed.receipt;
      }
      setStage(
        receipt
          ? "Step 3/3 · Verifying SHA-256 & saving…"
          : "Saving draft for review…",
      );
      setProgressPct(88);
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          creatorHandle,
          socialHandle,
          clientName,
          briefRef,
          clipTitle,
          agency,
          receipt,
          videoUrl: receipt ? undefined : videoUrl,
          durationSeconds: Number(durationSeconds) || 30,
          transcriptSnippet,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || `Submission failed (HTTP ${res.status}).`);
        return;
      }
      setProgressPct(100);
      setCreated({
        submission: data.submission,
        duplicateDetected: Boolean(data.duplicateDetected),
      });
    } catch {
      setErrorMsg("Network error submitting clip.");
    } finally {
      setSubmitting(false);
      setProgressPct(0);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[880px] flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5" translate="no">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1D4ED8] font-mono text-[12px] font-bold tracking-tight text-white">
              CO
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-[15px] font-bold tracking-[-0.02em] text-[#0F172A]">
                Cadence Ops
              </span>
              <span className="text-[12px] font-medium text-[#475569]">
                Creator Intake
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <span
              className={`rounded-full px-2.5 py-1 font-mono text-[11px] font-semibold ${
                configured
                  ? "border border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]"
                  : "border border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]"
              }`}
            >
              {configured ? "Intake open" : "Intake unavailable"}
            </span>
            <Link
              href="/app?view=qa"
              className="press-btn inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-1.5 text-[12px] font-semibold text-white hover:bg-[#1E40AF]"
            >
              <span>Operator Queue</span>
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[880px] px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[28px] font-bold tracking-[-0.03em] text-[#0F172A]">
              Submit a creator draft clip
            </h1>
            <p className="mt-1.5 text-[14px] text-[#334155]">
              {uploads
                ? "Drag and drop an MP4, MOV, or WebM clip (up to 250 MiB) or paste a Google Drive link, plus your script."
                : "Paste your Google Drive or video link along with your script for QA review."}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fillSample("clean")}
              className="press-btn rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#0F172A] hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
            >
              Fill clean sample
            </button>
            <button
              type="button"
              onClick={() => fillSample("flagged")}
              className="press-btn rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1.5 text-[12px] font-semibold text-[#B45309] hover:border-[#B45309]"
            >
              Fill flagged sample
            </button>
          </div>
        </div>

        {!configured && (
          <div className="mb-6 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-[13px] text-[#78350F]">
            <div className="flex items-center gap-2 font-semibold text-[#B45309]">
              <AlertIcon className="h-4 w-4" />
              <span>Intake is unavailable</span>
            </div>
            <p className="mt-1">
              Ask your agency for their current signed submission link.
            </p>
          </div>
        )}

        {created && (
          <div className="mb-6 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[15px] font-bold text-[#15803D]">
                <CheckIcon className="h-4 w-4" />
                <span>Draft submitted for review</span>
              </div>
              <span className="font-mono text-[11px] text-[#166534]">
                ID: {created.submission.id}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 text-[13px] text-[#14532D] sm:grid-cols-3">
              <div>
                <span className="text-[#166534]">Clip: </span>
                <strong>{created.submission.clipTitle}</strong>
              </div>
              <div>
                <span className="text-[#166534]">Pre-QA Result: </span>
                <strong>
                  {created.submission.qaResult.passedCount}/
                  {created.submission.qaResult.totalChecks} Pass
                  {created.submission.qaResult.hasBlockingFlag
                    ? " (Flagged)"
                    : ""}
                </strong>
              </div>
              <div>
                <span className="text-[#166534]">
                  {mode === "file" ? "Duplicate file" : "Duplicate link"}:{" "}
                </span>
                <strong>
                  {created.duplicateDetected ? "Yes (Flagged)" : "Unique"}
                </strong>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Link
                href="/app?view=qa"
                className="press-btn inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#1E40AF]"
              >
                <span>Review in Operator Queue</span>
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  setCreated(null);
                  setFile(null);
                  setVideoUrl("");
                  setTranscriptSnippet("");
                  setClipTitle("");
                  setMode(uploads ? "file" : "link");
                }}
                className="text-[13px] font-semibold text-[#15803D] hover:underline"
              >
                Submit another clip
              </button>
            </div>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-[13px] font-medium text-[#B91C1C]"
          >
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          hidden={Boolean(created)}
          className="editorial-card bg-white p-6 sm:p-7"
        >
          {/* Prominent Draft Video Upload / Link Switcher */}
          <fieldset disabled={submitting} className="mb-6 border-0 p-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <legend className="text-[14px] font-semibold text-[#0F172A]">
                  1. Draft video *
                </legend>
                <p className="mt-0.5 text-[12px] text-[#475569]">
                  {uploads
                    ? "Private upload archives your file permanently (up to 250 MiB, MP4 / MOV / WebM)."
                    : "Direct file uploads are off for this workspace. Paste a shared HTTPS video link."}
                </p>
              </div>

              {uploads && (
                <div
                  role="tablist"
                  aria-label="Video submission method"
                  className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "file"}
                    onClick={() => {
                      setMode("file");
                      setErrorMsg(null);
                    }}
                    className={`rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                      mode === "file"
                        ? "bg-white text-[#0F172A] shadow-xs ring-1 ring-[#E2E8F0]"
                        : "text-[#475569] hover:text-[#0F172A]"
                    }`}
                  >
                    Upload file
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "link"}
                    onClick={() => {
                      setMode("link");
                      setFile(null);
                      setErrorMsg(null);
                    }}
                    className={`rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                      mode === "link"
                        ? "bg-white text-[#0F172A] shadow-xs ring-1 ring-[#E2E8F0]"
                        : "text-[#475569] hover:text-[#0F172A]"
                    }`}
                  >
                    Google Drive / URL
                  </button>
                </div>
              )}
            </div>

            {mode === "file" ? (
              <div className="mt-3.5">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!submitting) setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    if (submitting) return;
                    const dropped = e.dataTransfer.files?.[0] ?? null;
                    selectVideoFile(dropped);
                  }}
                  onClick={() => {
                    if (!submitting) fileInputRef.current?.click();
                  }}
                  className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
                    dragActive
                      ? "border-[#1D4ED8] bg-[#EFF6FF]"
                      : file
                      ? "border-[#BBF7D0] bg-[#F0FDF4]/60"
                      : "border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#1D4ED8]/60 hover:bg-[#EFF6FF]/35"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    key={created?.submission.id ?? "new"}
                    type="file"
                    accept={videoTypes.join(",")}
                    required={!file}
                    onChange={(e) => selectVideoFile(e.target.files?.[0] ?? null)}
                    className="sr-only"
                  />

                  {file ? (
                    <div className="flex flex-col items-center gap-2">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#15803D] text-white">
                        <CheckIcon className="h-5 w-5" />
                      </span>
                      <div className="text-[14px] font-semibold text-[#0F172A]">
                        {file.name}
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-[11px] text-[#475569]">
                        <span className="rounded bg-white px-2 py-0.5 ring-1 ring-[#E2E8F0]">
                          {formatFileSize(file.size)} / 250 MiB max
                        </span>
                        <span className="rounded bg-white px-2 py-0.5 ring-1 ring-[#E2E8F0]">
                          {file.type || "video"}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = "";
                        }}
                        className="mt-1 text-[12px] font-semibold text-[#1D4ED8] hover:underline"
                      >
                        Choose a different video
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#1D4ED8] shadow-2xs">
                        <PlayFrameIcon className="h-5 w-5" />
                      </span>
                      <div className="text-[14px] font-semibold text-[#0F172A]">
                        Drag and drop your draft video here, or{" "}
                        <span className="text-[#1D4ED8] underline">browse files</span>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-2 text-[12px] text-[#475569]">
                        <span>MP4, MOV, or WebM</span>
                        <span>·</span>
                        <span>Up to 250 MiB</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 text-[#15803D]">
                          <LockIcon className="h-3 w-3" />
                          <span>Private agency storage</span>
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-2 flex items-center justify-between text-[12px] text-[#475569]">
                  <span>File too large or already on Google Drive?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("link");
                      setFile(null);
                    }}
                    className="font-semibold text-[#1D4ED8] hover:underline"
                  >
                    Switch to Google Drive / URL link →
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3.5">
                <label className="block">
                  <span className="block text-[12px] font-semibold text-[#0F172A]">
                    HTTPS video link (Google Drive, Frame.io, Loom, or TikTok) *
                  </span>
                  <input
                    type="url"
                    pattern="https://.*"
                    required
                    placeholder="https://drive.google.com/file/d/..."
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 font-mono text-[13px] text-[#0F172A] focus:border-[#1D4ED8]"
                  />
                </label>
                {uploads && (
                  <div className="mt-2 flex items-center justify-between text-[12px] text-[#475569]">
                    <span>Prefer direct upload so links never expire?</span>
                    <button
                      type="button"
                      onClick={() => {
                        setMode("file");
                        setVideoUrl("");
                      }}
                      className="font-semibold text-[#1D4ED8] hover:underline"
                    >
                      Switch to file upload →
                    </button>
                  </div>
                )}
              </div>
            )}
          </fieldset>

          {/* Step 2: Clip Details */}
          <div className="border-t border-[#E2E8F0] pt-6">
            <h2 className="mb-4 text-[14px] font-semibold text-[#0F172A]">
              2. Creator &amp; clip details
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="block text-[12px] font-semibold text-[#0F172A]">
                  Creator handle *
                </span>
                <input
                  type="text"
                  required
                  placeholder="@sofia.ugc"
                  value={creatorHandle}
                  onChange={(e) => setCreatorHandle(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[14px] text-[#0F172A] focus:border-[#1D4ED8]"
                />
              </label>

              <label className="block">
                <span className="block text-[12px] font-semibold text-[#0F172A]">
                  Posting / burner handle
                </span>
                <input
                  type="text"
                  placeholder="@sofia.macros"
                  value={socialHandle}
                  onChange={(e) => setSocialHandle(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[14px] text-[#0F172A] focus:border-[#1D4ED8]"
                />
              </label>

              <label className="block">
                <span className="block text-[12px] font-semibold text-[#0F172A]">
                  Client campaign *
                </span>
                <input
                  type="text"
                  required
                  placeholder="CalAI"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[14px] text-[#0F172A] focus:border-[#1D4ED8]"
                />
              </label>

              <label className="block">
                <span className="block text-[12px] font-semibold text-[#0F172A]">
                  Brief reference
                </span>
                <input
                  type="text"
                  placeholder="Airtable Brief #CA-412"
                  value={briefRef}
                  onChange={(e) => setBriefRef(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[14px] text-[#0F172A] focus:border-[#1D4ED8]"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="block text-[12px] font-semibold text-[#0F172A]">
                  Clip title *
                </span>
                <input
                  type="text"
                  required
                  placeholder="CalAI · Hook Variant C"
                  value={clipTitle}
                  onChange={(e) => setClipTitle(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[14px] text-[#0F172A] focus:border-[#1D4ED8]"
                />
              </label>

              <label className="block">
                <span className="block text-[12px] font-semibold text-[#0F172A]">
                  Duration (seconds)
                </span>
                <input
                  type="number"
                  min={3}
                  max={600}
                  value={durationSeconds}
                  onChange={(e) => setDurationSeconds(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-[14px] text-[#0F172A] focus:border-[#1D4ED8]"
                />
              </label>

              <div className="flex items-end text-[12px] text-[#475569]">
                Pre-QA checks your spoken script below for restricted FTC / wellness claims before
                posting.
              </div>

              <label className="block sm:col-span-2">
                <span className="block text-[12px] font-semibold text-[#0F172A]">
                  Spoken hook / script transcript *
                </span>
                <textarea
                  rows={4}
                  required
                  placeholder="Paste the spoken script or opening hook caption…"
                  value={transcriptSnippet}
                  onChange={(e) => setTranscriptSnippet(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white p-3 text-[13px] leading-[1.55] text-[#0F172A] focus:border-[#1D4ED8]"
                />
              </label>
            </div>
          </div>

          {/* Live Upload Progress Bar */}
          {submitting && (
            <div
              role="status"
              aria-live="polite"
              className="mt-5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-4"
            >
              <div className="flex items-center justify-between text-[12px] font-semibold text-[#1D4ED8]">
                <span>{stage || "Submitting…"}</span>
                <span className="font-mono">{progressPct}%</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white">
                <div
                  className="h-full rounded-full bg-[#1D4ED8] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-5">
            <span className="text-[12px] text-[#475569]">
              {mode === "file"
                ? "Keep this tab open until upload and SHA-256 verification finish."
                : "Make sure link sharing is enabled so your agency can open the clip."}
            </span>
            <button
              type="submit"
              disabled={submitting || !configured}
              className="press-btn inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
            >
              <span>{submitting ? stage || "Submitting…" : "Submit Draft Clip"}</span>
              {!submitting && <ArrowRightIcon className="h-4 w-4" />}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
