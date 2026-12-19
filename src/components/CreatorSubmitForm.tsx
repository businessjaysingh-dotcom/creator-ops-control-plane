"use client";

import CampaignBrief from "./CampaignBrief";
import type { PublicBrief } from "@/lib/brief";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import React, { useEffect, useRef, useState } from "react";
import { AlertIcon, ArrowRightIcon, CheckIcon, LockIcon, PlayFrameIcon } from "@/components/Icons";
import { capturePoster, uploadPoster, videoSpec, videoTypes } from "@/lib/video-upload";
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
  briefs = [],
  initialCreator = "",
  initialCampaign = "",
  agency,
  uploads,
}: {
  configured: boolean;
  briefs?: PublicBrief[] | null;
  initialCreator?: string;
  initialCampaign?: string;
  agency?: string;
  uploads: boolean;
}) {
  const demo = useSearchParams().get("demo");
  const locked = agency?.split(".")[1] === "c";
  const showDemo = !configured || demo === "1";
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [stage, setStage] = useState("");
  const [progressPct, setProgressPct] = useState(0);
  const [mode, setMode] = useState<"file" | "link">(uploads ? "file" : "link");
  const [creatorHandle, setCreatorHandle] = useState(initialCreator);
  const [socialHandle, setSocialHandle] = useState("");
  const [clientName, setClientName] = useState(initialCampaign);
  const [briefRef, setBriefRef] = useState("");
  const [clipTitle, setClipTitle] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [durationSeconds, setDurationSeconds] = useState("");
  const poster = useRef<Blob | null>(null);
  useEffect(() => {
    poster.current = null;
    if (!file) return;
    try {
      return capturePoster(file, seconds => setDurationSeconds(value => value || String(seconds)),
        blob => { poster.current = blob; });
    } catch {
      // Some mobile browsers cannot decode a local file offscreen.
    }
  }, [file]);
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
    setDurationSeconds("");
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
      if (!locked) setClientName("Field Notes");
      setBriefRef("Brief #FN-104");
      setClipTitle("Field Notes · Opening Hook");
      setVideoUrl(`https://drive.google.com/file/d/demo-clean-${suffix}/view`);
      setDurationSeconds("29");
      setTranscriptSnippet(
        "I started scanning my breakfast in 3 seconds every morning so I stopped guessing protein macros before work.",
      );
    } else {
      setCreatorHandle("@tessa.creates");
      setSocialHandle("@tessa.glow2");
      if (!locked) setClientName("GlowTrack");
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
      let posterKey: string | undefined;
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
        const frame = poster.current;
        const presign = await fetch("/api/submissions/presign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ agency, clientName, size: file.size, type: file.type, posterSize: frame?.size }),
        });
        const signed = await presign.json();
        if (!presign.ok) {
          setErrorMsg(signed.error);
          return;
        }
        setStage("Step 2/3 · Uploading video to private archive…");
        setProgressPct(60);
        const uploadingPoster = frame && signed.posterUrl ? uploadPoster(signed.posterUrl, frame) : null;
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
        if (uploadingPoster && await Promise.race([uploadingPoster, new Promise(resolve => setTimeout(resolve, 750))])) {
          posterKey = signed.posterKey;
        }
      }
      setStage(
        receipt
          ? "Step 3/3 · Checking your file & saving…"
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
          posterKey,
          videoUrl: receipt ? undefined : videoUrl,
          durationSeconds: durationSeconds || undefined,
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
    <div className="cr">
      <header className="cr-safe-x sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/95 pt-[max(12px,env(safe-area-inset-top))] pb-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-[880px] items-center justify-between gap-1 text-sm">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2.5 font-semibold tracking-tight" translate="no">
            <Image src="/cadence.svg" alt="" width={24} height={24} />
            Cadence Ops
          </Link>
          <span className="rounded-full bg-[var(--surface-2)] px-2 py-1 text-xs text-[var(--text-2)]">
            {configured ? "Intake open" : "Intake unavailable"}
          </span>
        </div>
      </header>

      <main className="cr-safe-x cr-safe-bottom mx-auto max-w-[912px] pt-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[28px] font-bold tracking-[-0.03em] text-[var(--text)]">
              Submit a creator draft clip
            </h1>
            <p className="mt-1.5 text-[14px] text-[var(--text-2)]">
              {uploads
                ? "Choose an MP4, MOV, or WebM clip (up to 250 MiB) or paste a Google Drive link, plus your script."
                : "Paste your Google Drive or video link along with your script for QA review."}
            </p>
          </div>

          {showDemo && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fillSample("clean")}
                className="cr-btn-secondary px-3 text-xs"
              >
                Fill clean sample
              </button>
              <button
                type="button"
                onClick={() => fillSample("flagged")}
                className="cr-btn-secondary px-3 text-xs"
              >
                Fill flagged sample
              </button>
            </div>
          )}
        </div>

        {!configured && (
          <div className="cr-card mb-6 p-4 text-sm text-[var(--text-2)]">
            <div className="flex items-center gap-2 font-semibold text-[var(--text)]">
              <AlertIcon className="h-4 w-4" />
              <span>Intake is unavailable</span>
            </div>
            <p className="mt-1">
              Ask your agency for their current signed submission link.
            </p>
          </div>
        )}

        {created && (
          <div className="cr-card mb-6 p-5 [overflow-wrap:anywhere]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="rounded-lg bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--text)] flex items-center gap-2">
                <CheckIcon className="h-4 w-4" />
                <span>Received</span>
              </div>
              <span className="font-mono text-[11px] text-[var(--text-2)]">
                ID: {created.submission.id}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 text-[13px] text-[var(--text-2)] sm:grid-cols-3">
              <div>
                <span className="text-[var(--text-2)]">Clip: </span>
                <strong>{created.submission.clipTitle}</strong>
              </div>
              <div>
                <span className="text-[var(--text-2)]">Result: </span>
                <strong>
                  {created.submission.qaResult.passedCount}/
                  {created.submission.qaResult.totalChecks} Pass
                  {created.submission.qaResult.hasBlockingFlag
                    ? " (Flagged)"
                    : ""}
                </strong>
              </div>
              <div>
                <span className="text-[var(--text-2)]">
                  {mode === "file" ? "Duplicate file" : "Duplicate link"}:{" "}
                </span>
                <strong>
                  {created.duplicateDetected ? "Yes (Flagged)" : "Unique"}
                </strong>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setCreated(null);
                  setFile(null);
                  setDurationSeconds("");
                  setVideoUrl("");
                  setTranscriptSnippet("");
                  setClipTitle("");
                  setMode(uploads ? "file" : "link");
                }}
                className="cr-btn-secondary text-sm"
              >
                Submit another clip
              </button>
            </div>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="cr-pill-danger mb-6 flex items-start gap-2 rounded-xl p-4"
          >
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {!created && briefs === null && (
          <p role="status" className="mb-5 text-sm text-[var(--text-2)]">Couldn’t load campaign briefs. Refresh to try again.</p>
        )}
        {!created && !!briefs?.length && (
          <div className="mb-6 space-y-2">
            {briefs.map((brief, index) => <CampaignBrief key={index} {...brief} />)}
          </div>
        )}
        <form
          onSubmit={handleSubmit}
          hidden={Boolean(created)}
          className="cr-card p-4 sm:p-7"
        >
          {/* Prominent Draft Video Upload / Link Switcher */}
          <fieldset disabled={submitting} className="mb-6 min-w-0 border-0 p-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[14px] font-semibold text-[var(--text)]">
                  1. Draft video *
                </h2>
                <p className="mt-0.5 text-[12px] text-[var(--text-2)]">
                  {uploads
                    ? "Upload a draft video (up to 250 MiB, MP4 / MOV / WebM)."
                    : "Direct file uploads are off for this workspace. Paste a shared HTTPS video link."}
                </p>
              </div>

              {uploads && (
                <div
                  role="group"
                  aria-label="Video submission method"
                  className="inline-flex w-full rounded-xl bg-[var(--bg)] p-1 sm:w-auto"
                >
                  <button
                    type="button"
                    aria-pressed={mode === "file"}
                    onClick={() => {
                      setMode("file");
                      setErrorMsg(null);
                    }}
                    className="min-h-11 grow rounded-lg px-2 text-xs font-semibold text-[var(--text-2)] aria-pressed:bg-[var(--surface-2)] aria-pressed:text-[var(--text)] sm:px-4"
                  >
                    Upload file
                  </button>
                  <button
                    type="button"
                    aria-pressed={mode === "link"}
                    onClick={() => {
                      setMode("link");
                      setDurationSeconds("");
                      setFile(null);
                      setErrorMsg(null);
                    }}
                    className="min-h-11 grow rounded-lg px-2 text-xs font-semibold text-[var(--text-2)] aria-pressed:bg-[var(--surface-2)] aria-pressed:text-[var(--text)] sm:px-4"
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
                  className={`min-h-[120px] cursor-pointer rounded-xl border border-dashed p-4 text-center focus-within:outline-2 focus-within:outline-[var(--focus)] sm:p-6 ${
                    dragActive ? "border-[var(--focus)] bg-[var(--surface-2)]" : "border-[var(--border-control)] bg-[var(--bg)] pointer-fine:hover:border-[var(--text-2)]"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    key={created?.submission.id ?? "new"}
                    type="file"
                    aria-label="Choose draft video"
                    accept={videoTypes.join(",")}
                    required={!file}
                    onChange={(e) => selectVideoFile(e.target.files?.[0] ?? null)}
                    className="sr-only text-base"
                  />

                  {file ? (
                    <div className="flex flex-col items-center gap-2">
                      <span className="grid size-10 place-items-center rounded-full bg-[var(--surface-2)]">
                        <CheckIcon className="h-5 w-5" />
                      </span>
                      <div className="max-w-full break-all text-sm">
                        {file.name}
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-[11px] text-[var(--text-2)]">
                        <span className="rounded bg-[var(--surface-2)] px-2 py-0.5 ring-1 ring-[var(--border)]">
                          {formatFileSize(file.size)} / 250 MiB max
                        </span>
                        <span className="rounded bg-[var(--surface-2)] px-2 py-0.5 ring-1 ring-[var(--border)]">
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
                        className="cr-btn-secondary text-sm"
                      >
                        Choose a different video
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <span className="grid size-10 place-items-center rounded-xl bg-[var(--surface-2)]">
                        <PlayFrameIcon className="h-5 w-5" />
                      </span>
                      <div className="text-[14px] font-semibold text-[var(--text)]">
                        <span className="pointer-coarse:hidden">Drag and drop your draft video here, or <u>browse files</u></span>
                        <span className="hidden pointer-coarse:inline">Tap to choose a video from Photos or Files</span>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-2 text-[12px] text-[var(--text-2)]">
                        <span>MP4, MOV, or WebM</span>
                        <span>·</span>
                        <span>Up to 250 MiB</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 text-[var(--text-2)]">
                          <LockIcon className="h-3 w-3" />
                          <span>Private agency storage</span>
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between text-[12px] text-[var(--text-2)]">
                  <span>File too large or already on Google Drive?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("link");
                      setDurationSeconds("");
                      setFile(null);
                    }}
                    className="min-h-11 font-semibold pointer-fine:hover:underline"
                  >
                    Switch to Google Drive / URL link →
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3.5">
                <label className="block">
                  <span className="block text-sm font-medium text-[var(--text)]">
                    HTTPS video link (Google Drive, Frame.io, Loom, or TikTok) *
                  </span>
                  <input
                    type="url"
                    pattern="https://.*"
                    required
                    placeholder="https://drive.google.com/file/d/..."
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    className="cr-input mt-1.5 w-full"
                  />
                </label>
                {uploads && (
                  <div className="mt-2 flex flex-wrap items-center justify-between text-[12px] text-[var(--text-2)]">
                    <span>Prefer direct upload?</span>
                    <button
                      type="button"
                      onClick={() => {
                        setMode("file");
                        setVideoUrl("");
                      }}
                      className="min-h-11 font-semibold pointer-fine:hover:underline"
                    >
                      Switch to file upload →
                    </button>
                  </div>
                )}
              </div>
            )}
          </fieldset>

          {/* Step 2: Clip Details */}
          <div className="border-t border-[var(--border)] pt-6">
            <h2 className="mb-4 text-[14px] font-semibold text-[var(--text)]">
              2. Creator &amp; clip details
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="block text-sm font-medium text-[var(--text)]">
                  Creator handle *
                </span>
                <input
                  type="text"
                  required
                  placeholder="@sofia.ugc"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  name="creatorHandle"
                  value={creatorHandle}
                  onChange={(e) => setCreatorHandle(e.target.value)}
                  className="cr-input mt-1.5 w-full"
                />
              </label>

              <label className="block">
                <span className="block text-sm font-medium text-[var(--text)]">
                  Posting / burner handle
                </span>
                <input
                  type="text"
                  placeholder="@sofia.macros"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={socialHandle}
                  onChange={(e) => setSocialHandle(e.target.value)}
                  className="cr-input mt-1.5 w-full"
                />
              </label>

              <label className="block">
                <span className="block text-sm font-medium text-[var(--text)]">
                  Client campaign *
                </span>
                <input
                  type="text"
                  required
                  placeholder="Field Notes"
                  name="clientName"
                  readOnly={locked}
                  maxLength={120}
                  autoComplete="off"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="cr-input mt-1.5 w-full"
                />
              </label>

              <label className="block">
                <span className="block text-sm font-medium text-[var(--text)]">
                  Brief reference
                </span>
                <input
                  type="text"
                  placeholder="Brief #FN-104"
                  value={briefRef}
                  onChange={(e) => setBriefRef(e.target.value)}
                  className="cr-input mt-1.5 w-full"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="block text-sm font-medium text-[var(--text)]">
                  Clip title *
                </span>
                <input
                  type="text"
                  required
                  placeholder="Field Notes · Hook Variant C"
                  value={clipTitle}
                  onChange={(e) => setClipTitle(e.target.value)}
                  className="cr-input mt-1.5 w-full"
                />
              </label>

              <label className="block">
                <span className="block text-sm font-medium text-[var(--text)]">
                  Duration (seconds)
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={3}
                  max={600}
                  value={durationSeconds}
                  onChange={(e) => setDurationSeconds(e.target.value)}
                  className="cr-input mt-1.5 w-full"
                />
              </label>

              <div className="flex items-end text-[12px] text-[var(--text-2)]">
                Script keyword check reviews your notes below for restricted claims before the clip reaches your agency.
              </div>

              <label className="block sm:col-span-2">
                <span className="block text-sm font-medium text-[var(--text)]">
                  Spoken hook / script transcript *
                </span>
                <textarea
                  rows={4}
                  required
                  placeholder="Paste the spoken script or opening hook caption…"
                  value={transcriptSnippet}
                  onChange={(e) => setTranscriptSnippet(e.target.value)}
                  className="cr-input mt-1.5 min-h-[120px] w-full"
                />
              </label>
            </div>
          </div>

          {/* Live Upload Progress Bar */}
          {submitting && (
            <div
              role="status"
              aria-live="polite"
              className="mt-5 rounded-xl bg-[var(--bg)] p-4"
            >
              <div className="flex flex-wrap items-center justify-between text-[12px] font-semibold text-[var(--text)]">
                <span>{stage || "Submitting…"}</span>
                <span className="font-mono">{progressPct}%</span>
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--surface-2)]">
                <div
                  className="h-full rounded-full bg-[var(--text)]"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-5">
            <span className="text-[12px] text-[var(--text-2)]">
              {mode === "file"
                ? "Keep this tab open until your upload finishes."
                : "Make sure link sharing is enabled so your agency can open the clip."}
            </span>
            {mode === "file" && (
              <span className="hidden text-xs text-[var(--text-2)] pointer-coarse:block">On iPhone, keep Safari open and the screen on until it finishes.</span>
            )}
            <p className="w-full text-[13px] text-[var(--text-2)]">
              By submitting, you agree to the{" "}
              <Link href="/terms" className="inline-flex min-h-11 min-w-11 items-center justify-center underline pointer-fine:hover:text-[var(--text)]">Terms</Link> and{" "}
              <Link href="/privacy" className="inline-flex min-h-11 items-center underline pointer-fine:hover:text-[var(--text)]">Privacy policy</Link>.
            </p>
            <button
              type="submit"
              disabled={submitting || !configured}
              className="cr-btn w-full text-sm sm:w-auto"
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
