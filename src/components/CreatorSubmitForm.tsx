"use client";

import Link from "next/link";
import React, { useState } from "react";
import { AlertIcon, ArrowRightIcon, CheckIcon } from "@/components/Icons";
import { videoSpec, videoTypes } from "@/lib/video-upload";
import type { SubmissionClip } from "@/lib/submissions-store";
export default function CreatorSubmitForm({
  configured,
  agency,
  uploads,
}: {
  configured: boolean;
  agency?: string;
  uploads: boolean;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState("");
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
        setStage("Preparing upload…");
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
        setStage("Uploading video…");
        const put = await fetch(signed.url, {
          method: "PUT",
          headers: { "Content-Type": file.type, "If-None-Match": "*" },
          body: file,
          referrerPolicy: "no-referrer",
        });
        if (!put.ok) {
          setErrorMsg("Upload failed. Retry or use a video link.");
          return;
        }
        receipt = signed.receipt;
      }
      setStage(receipt ? "Checking file and saving…" : "Saving…");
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
      setCreated({
        submission: data.submission,
        duplicateDetected: Boolean(data.duplicateDetected),
      });
    } catch {
      setErrorMsg("Network error submitting clip.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[920px] flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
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
              <span>Operator Queue (/app)</span>
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[920px] px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[28px] font-bold tracking-[-0.03em] text-[#0F172A]">
              Submit a Creator Draft Clip
            </h1>
            <p className="mt-1.5 text-[14px] text-[#334155]">
              {uploads
                ? "Upload a video or share a link"
                : "Share a video link"}{" "}
              and include your script for review.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fillSample("clean")}
              className="press-btn rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#0F172A] hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
            >
              Fill Clean Clip Sample
            </button>
            <button
              type="button"
              onClick={() => fillSample("flagged")}
              className="press-btn rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1.5 text-[12px] font-semibold text-[#B45309] hover:border-[#B45309]"
            >
              Fill Flagged Claim Sample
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
              Ask your agency for a current submission link.
            </p>
          </div>
        )}

        {created && (
          <div className="mb-6 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[14px] font-bold text-[#15803D]">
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
                <span>Review in Operator /app</span>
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
                className="text-[13px] font-medium text-[#15803D] hover:underline"
              >
                Submit another clip
              </button>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="mb-6 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-[13px] font-medium text-[#B91C1C]">
            {errorMsg}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          hidden={Boolean(created)}
          className="editorial-card bg-white p-6 sm:p-7"
        >
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <label className="block">
              <span className="block text-[12px] font-semibold text-[#0F172A]">
                Creator Handle *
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
                Posting / Burner Account Handle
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
                Client Campaign *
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
                Brief Ref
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
                Clip Title *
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

            <fieldset
              disabled={submitting}
              className="sm:col-span-2 grid gap-3"
            >
              <legend className="text-[12px] font-semibold mb-2">
                Draft video *
              </legend>
              {uploads && (
                <div className="flex gap-5 text-sm">
                  <label>
                    <input
                      type="radio"
                      checked={mode === "file"}
                      onChange={() => setMode("file")}
                    />{" "}
                    Upload video
                  </label>
                  <label>
                    <input
                      type="radio"
                      checked={mode === "link"}
                      onChange={() => {
                        setMode("link");
                        setFile(null);
                      }}
                    />{" "}
                    Use a link
                  </label>
                </div>
              )}
              {mode === "file" ? (
                <label className="grid gap-2 text-sm text-slate-600">
                  MP4, MOV or WebM · up to 250 MiB
                  <input
                    key={created?.submission.id ?? "new"}
                    type="file"
                    accept={videoTypes.join(",")}
                    required
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    className="w-full rounded-lg border border-slate-300 p-3 file:mr-4 file:text-[#1D4ED8] file:font-semibold"
                  />
                </label>
              ) : (
                <label className="text-sm text-slate-600">
                  HTTPS video link
                  <input
                    type="url"
                    pattern="https://.*"
                    required
                    placeholder="https://drive.google.com/file/d/..."
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </label>
              )}
            </fieldset>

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
              Pre-QA scans the spoken script below for FTC / banned wellness
              claims automatically on submit.
            </div>

            <label className="block sm:col-span-2">
              <span className="block text-[12px] font-semibold text-[#0F172A]">
                Spoken Hook / Script Transcript *
              </span>
              <textarea
                rows={4}
                required
                placeholder="Paste the spoken script or hook caption..."
                value={transcriptSnippet}
                onChange={(e) => setTranscriptSnippet(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white p-3 text-[13px] leading-[1.55] text-[#0F172A] focus:border-[#1D4ED8]"
              />
            </label>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-5">
            <span className="text-[12px] text-[#475569]">
              {mode === "file"
                ? "Keep this page open until verification finishes."
                : "Check that your agency can open the link."}
            </span>
            <button
              type="submit"
              disabled={submitting || !configured}
              className="press-btn inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
            >
              <span>{submitting ? stage : "Submit Draft Clip"}</span>
              <ArrowRightIcon className="h-4 w-4" />
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
