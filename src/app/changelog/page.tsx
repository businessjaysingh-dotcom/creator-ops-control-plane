import React from "react";
import type { Metadata } from "next";
import EditorialPage from "@/components/EditorialPage";

const title = "Changelog · Cadence Ops";
const description = "What we shipped in Cadence Ops for UGC and TikTok Shop agencies.";

export const metadata: Metadata = {
  title: { absolute: title }, description, alternates: { canonical: "/changelog" },
  openGraph: { title, description, url: "/changelog", type: "website", siteName: "Cadence Ops" },
};

const releases: { date: string; changes: { name: string; commits?: string; body: React.ReactNode }[] }[] = [
  {
    date: "December 17, 2026",
    changes: [
      {
        name: "W-9, W-8BEN & W-8BEN-E support",
        commits: "3e2191f",
        body: <>Added full tax form type selection (<code>W-9</code>, <code>W-8BEN</code>, and <code>W-8BEN-E</code>) across Roster, creator CSV import, Creator Detail, Friday Payout Preflight, and Creator Portal so agencies managing both US and international creators track the right paperwork status before export.</>,
      },
      {
        name: "Unified control feedback, focus & numerals",
        commits: "5dc6352",
        body: <>Standardized tactile button feedback, consistent keyboard focus rings, tabular currency/pacing numbers, and status pills across <code>/app</code>, <code>/portal</code>, <code>/submit</code>, and sign-in screens while keeping <code>J</code> / <code>K</code> Daily QA switching instant.</>,
      },
      {
        name: "Security sync, 10-character passwords & unified creator links",
        commits: "66b2484",
        body: <>Committed live security hardening (<code>012_security_hardening.sql</code>), raised signup and password-reset rules to 10 characters with letters and digits, unified creator-submitted links across Creator Portal, Roster, and Creator Detail, and replaced sample brand placeholders with <code>Field Notes</code>.</>,
      },
    ],
  },
  {
    date: "December 16, 2026",
    changes: [
      {
        name: "Connections cleanup & plain delivery logs",
        commits: "6564597",
        body: <>Renamed <code>Connections &amp; Rules</code> to <code>Connections</code>. Delivery rows now show plain outcomes (such as <code>Slack · Clip approved</code>) with local timestamps, while raw HTTP status, attempt count, and latency sit cleanly inside an expandable <code>Details</code> toggle. Failed deliveries keep their plain fix hint and one-click <code>Retry</code>.</>,
      },
      {
        name: "Published Privacy Policy & Terms of Service",
        commits: "029204a",
        body: <>Replaced draft placeholders with final plain-English Privacy Policy and Terms of Service for Cadence Ops (operated by Jasmeet (Jay) Singh in Ontario, Canada).</>,
      },
      {
        name: "Plain creator intake & workspace labels",
        commits: "2dd7e24",
        body: <>Removed technical terms from <code>/submit</code> upload steps and cleaned visible <code>UTC</code> date labels across Client Margin, Friday Payout Close, and Spark Expiry views.</>,
      },
      {
        name: "Friday Payout Preflight",
        commits: "437c255",
        body: <>Added one consolidated preflight checklist above Friday draft creation that catches conflicting campaign rates, unlinked approved clips, possible duplicate clips, missing W-9 holds, holds on clip earnings, and unusual amounts, with direct links to fix each item. Clean weeks show <code>Nothing to fix</code>.</>,
      },
      {
        name: "Creator Detail view",
        commits: "1c3bc7b",
        body: <>Clicking any creator in Roster now opens their dedicated agency-scoped page with weekly clip progress, unpaid/held/paid totals, full clip history with fix notes, payout history, W-9 controls, and <code>Back to Roster</code> returning to your exact filter and search.</>,
      },
      {
        name: "Daily QA 9:16 thumbnails & 8-second Undo",
        commits: "a29403e, ed4b9c5",
        body: <>Uploaded clips now generate private 9:16 poster thumbnails for fast visual queue scanning (with a clean fallback when no poster exists). After Approve, Request fix, or Reject duplicate, an 8-second Undo toast restores the prior state for unbatched clips; clips already inside a payout batch stay locked.</>,
      },
      {
        name: "Weekly creator pacing & centralized campaign rates",
        commits: "0666011, 2cc4a8d",
        body: <>Centralized all campaign rate editing inside Roster, added weekly clip targets per campaign (with optional per-creator overrides), added the <code>Clips this week</code> (<code>1 / 4</code>) column, and added a <code>Behind pace</code> filter with live counts.</>,
      },
      {
        name: "Split-screen sign-in & creator-first portal entry",
        commits: "510fc3d",
        body: <>Rebuilt <code>/login</code> and <code>/signup</code> into a 50/50 desktop layout with labeled sample previews, and routed signed-out <code>/portal</code> visitors straight to creator-specific sign-in copy that returns safely to <code>/portal</code>.</>,
      },
      {
        name: "Three-pane Daily QA desk & Linear-style Roster",
        commits: "17e7d1a, 4529f4e, c098796",
        body: <>Rebuilt Daily QA into a video-first three-pane layout with counted status tabs, honest creator-note keyword checks (removing fabricated seek timestamps), opaque mobile headers, and a flat hairline Roster list with an 8-second W-9 Undo toast.</>,
      },
    ],
  },
  {
    date: "December 15 to 16, 2026",
    changes: [
      {
        name: "Landing page outcome overhaul",
        commits: "1b9423a to 42d638b",
        body: <>Updated the landing page to highlight Slack and Mark as paid, lead Features with payout outcomes and held-line reasons, replace technical hash jargon with plain file fingerprint wording, and close with a calm single-CTA finish.</>,
      },
    ],
  },
  {
    date: "December 15, 2026",
    changes: [
      {
        name: "Mark batch as paid & optional approval notes",
        commits: "fb91605, 2836071",
        body: <>Added one-time <code>Mark as paid</code> recording for approved Friday batches (updating the Creator Portal from Pending to Paid live while keeping CSV exports downloadable), and made review notes optional when approving clips.</>,
      },
      {
        name: "Per-agency Slack, Discord & Airtable connections",
        commits: "04714e0, fb07436",
        body: <>Added isolated per-agency connection cards with test messages, Slack QA and payout notifications, delivery logging, and one-click retries.</>,
      },
      {
        name: "Roster CSV import & live portal QA refresh",
        commits: "49632ea, e4f790d",
        body: <>Added validated 200-row CSV creator import, keyboard shortcuts (<code>J</code>, <code>K</code>, <code>/</code>, <code>F</code>) in Daily QA, and live Creator Portal refreshes after review decisions.</>,
      },
      {
        name: "Password recovery & Creator Portal fix notes",
        commits: "d66266f, c3fea41",
        body: <>Added PKCE password reset flow and surfaced reviewer fix notes in <code>/portal</code> strictly for clips marked fix requested.</>,
      },
    ],
  },
  {
    date: "December 13 to 14, 2026",
    changes: [
      {
        name: "Private video storage, duplicate blocking & atomic Friday Payout Close",
        body: <>Launched private Cloudflare R2 uploads with signed playback, exact file fingerprint duplicate blocking, atomic payout batch locking with Wise and Dots CSV exports, and private Creator Portal access.</>,
      },
    ],
  },
];

export default function Changelog() {
  return (
    <EditorialPage title="Changelog" description={description}>
      {releases.map(release => (
        <section key={release.date}
          className="grid items-start gap-6 border-b border-[var(--border)] py-8 last:border-0 lg:grid-cols-[268px_minmax(0,1fr)] lg:gap-16 lg:py-10">
          <h2 className="text-lg font-semibold tracking-tight text-[var(--focus)] lg:sticky lg:top-6">{release.date}</h2>
          <ul className="max-w-[70ch] min-w-0 space-y-8">
            {release.changes.map(change => (
              <li key={change.name}>
                <h3 className="text-xl font-semibold tracking-tight text-balance">
                  {change.name}
                  {change.commits && <span className="text-sm font-normal tracking-normal text-[var(--text-muted)]"> (<code>{change.commits}</code>)</span>}:
                </h3>
                <p className="mt-2 leading-[1.7] text-pretty text-[var(--text-2)] [&_code]:text-[0.92em] [&_code]:text-[var(--text)]">
                  {change.body}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </EditorialPage>
  );
}
