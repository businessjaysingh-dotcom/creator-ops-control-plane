import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/qa/feedback/route";
import ReviewDetails from "@/app/app/_views/ReviewDetails";
import { feedbackHint, validFeedback } from "../qa-queue";

const { update, slack, discord, airtable } = vi.hoisted(() => ({
  update: vi.fn(), slack: vi.fn(), discord: vi.fn(), airtable: vi.fn(),
}));
const { schedule, read } = vi.hoisted(() => ({ schedule: vi.fn(), read: vi.fn() }));
vi.mock("next/server", () => ({ after: schedule, NextResponse: Response }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("../supabase-admin", () => ({ getSupabaseAdmin: () => db }));
vi.mock("server-only", () => ({}));
vi.mock("@/app/app/actions", () => ({ assignClip: vi.fn() }));
vi.mock("../org-connections", () => ({ orgConnections: async () => ({ slack, discord, airtable }) }));
vi.mock("../session", () => ({ workspace: async () => ({ orgId: "owned", db }) }));

const clipId = "11111111-1111-4111-8111-111111111111";
const clip = { id: clipId, qa_status: "pending_qa", review_note: null, clip_title: "Morning routine", creator_handle: "@kai", video_url: "https://example.org" };
const db = {
  from: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
  order: vi.fn().mockReturnThis(), contains: vi.fn().mockReturnThis(),
  range: vi.fn().mockResolvedValue({ data: [], count: 0 }),
  count: 3, maybeSingle: read, update, insert: vi.fn().mockReturnThis(), single: vi.fn().mockResolvedValue({ data: clip }),
};
beforeEach(() => {
  vi.stubGlobal("React", React);
  update.mockReturnValue(db);
  for (const send of [slack, discord, airtable])
    send.mockResolvedValue({ ok: true, httpStatus: 200, latencyMs: 1, summary: "Delivered" });
});
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

async function runScheduled(status: string, time: string) {
  read.mockResolvedValueOnce({ data: { qa_status: status, reviewed_at: time } });
  vi.useFakeTimers();
  const run = schedule.mock.calls[0][0]();
  await vi.advanceTimersByTimeAsync(8499);
  expect(read).not.toHaveBeenCalled();
  expect(db.insert).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  await run;
}

const review = (action: string, message?: string) => POST(new Request("https://example.org/api/qa/feedback", {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ clipId, creatorHandle: "@kai", clipTitle: clip.clip_title, action, message }),
}));

it.each([undefined, "", " \t\n "])("approves with %j, writes null and sends clean summaries", async message => {
  const response = await review("approve", message);
  expect(response.status).toBe(200);
  const body = await response.json();
  expect(body).toMatchObject({ ok: true, dbUpdated: true, pendingCount: 3, syncPending: true });
  expect(schedule).toHaveBeenCalledOnce();
  for (const send of [slack, discord, airtable]) expect(send).not.toHaveBeenCalled();
  await runScheduled("approved", body.reviewedAt.replace("Z", "+00:00"));
  expect(db.eq.mock.calls).toContainEqual(["org_id", "owned"]);
  expect(db.eq.mock.calls).toContainEqual(["id", clipId]);
  expect(update).toHaveBeenCalledWith(expect.objectContaining({ qa_status: "approved", review_note: null }));
  expect(slack).toHaveBeenCalledWith("Daily QA · Approved\nMorning routine · @kai · Unassigned campaign");
  expect(discord).toHaveBeenCalledWith(expect.objectContaining({ message: "Clip approved." }));
  expect(airtable).toHaveBeenCalledWith(expect.objectContaining({ reviewNote: "Clip approved." }));
});

it.each(["approve", "request_fix", "reject_duplicate"])("trims the saved %s note", async action => {
  const message = action === "approve" ? "OK" : "A B CD";
  expect((await review(action, "  " + message + "\n")).status).toBe(200);
  expect(update).toHaveBeenCalledWith(expect.objectContaining({ review_note: message }));
});

it.each(["request_fix", "reject_duplicate"])("blocks missing or short %s feedback and shows the inline error", async action => {
  for (const message of [undefined, "", "   ", "abc", " a b\nc "]) {
    const response = await review(action, message);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: feedbackHint });
    expect(validFeedback(action, message ?? "")).toBe(false);
  }
  expect(db.from).not.toHaveBeenCalled();
  expect(slack).not.toHaveBeenCalled();
  expect(discord).not.toHaveBeenCalled();
  expect(airtable).not.toHaveBeenCalled();

  const html = renderToStaticMarkup(React.createElement(ReviewDetails, {
    clip: {
      id: clipId, clipTitle: clip.clip_title, qaStatus: "pending_qa", creatorId: "", campaignId: null,
      creatorHandle: "@kai", clientName: "Studio", proof: null, durationLabel: "0:10", reviewNote: null,
      duplicateMatchRef: undefined, isDuplicateHash: false, transcriptSnippet: "", submittedAt: "",
      batched: false, poster: null, playback: null, external: clip.video_url,
      qaResult: { checks: [], totalChecks: 0, passedCount: 0, hasBlockingFlag: false, suggestedDiscordReply: "" },
    },
    connected: ["Slack", "Discord"], creators: [], campaigns: [], busy: false, setBusy: vi.fn(), feedback: { current: null },
    message: "", feedbackError: feedbackHint, onMessage: vi.fn(), onDecision: vi.fn(), onReopen: vi.fn(), onAssign: vi.fn(), back: vi.fn(),
  }));
  expect(html).toContain('placeholder="Add feedback (required for fixes or duplicates)"');
  expect(html).not.toContain("Optional for Approve");
  expect(html).toContain('aria-invalid="true"');
  expect(html).toContain('aria-describedby="review-error"');
  expect(html).toMatch(/id="review-error" aria-live="polite"[^>]*>Enter at least 4 characters/);
});

it("blocks a direct decision on a batched clip before notifications", async () => {
  db.range.mockResolvedValueOnce({ data: [], count: 0 })
    .mockResolvedValueOnce({ data: [{ submission_id: clipId }], count: 1 });
  expect((await review("request_fix", "Trim clip")).status).toBe(409);
  expect(update).not.toHaveBeenCalled();
  for (const send of [slack, discord, airtable]) expect(send).not.toHaveBeenCalled();
});

it.each([["pending_qa", false], ["approved", true]])("cancels replaced approval (%s, changed time %s)", async (status, changed) => {
  const { reviewedAt } = await (await review("approve")).json();
  await runScheduled(status, changed ? "2000-01-01T00:00:00Z" : reviewedAt);
  for (const fn of [discord, slack, airtable, db.insert]) expect(fn).not.toHaveBeenCalled();
});

it.each([["approve","approved"], ["request_fix","revision_requested"], ["reject_duplicate","rejected_duplicate"]])(
  "sends and logs each connected provider once for a current %s", async (action, status) => {
    const body = await (await review(action, "Please check")).json();
    expect(body.newWebhookLogs).toBeUndefined();
    expect(schedule).toHaveBeenCalledOnce();
    await runScheduled(status, body.reviewedAt);
    for (const send of [discord, slack, airtable]) expect(send).toHaveBeenCalledOnce();
    expect(db.insert.mock.calls.map(([row]) => row.provider).sort()).toEqual(["airtable", "discord", "slack"]);
    for (const [row] of db.insert.mock.calls) expect(row).toMatchObject({ org_id: "owned", submission_id: clipId });
  });
