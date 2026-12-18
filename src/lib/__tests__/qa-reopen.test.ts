import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/qa/reopen/route";
import ReviewDetails from "@/app/app/_views/ReviewDetails";
import { batchLockMessage } from "../qa-queue";
import { batchedSubmissionIds } from "../submissions-store";

const { workspace } = vi.hoisted(() => ({ workspace: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("../session", () => ({ workspace }));
vi.mock("@/app/app/actions", () => ({ assignClip: vi.fn() }));

const id = "1129bffd-24fc-45df-9c66-41c6666cb35e";
const orgId = "agency";
const reviewed_at = new Date().toISOString();
const current = { qa_status: "approved", reviewed_at };
const empty = { data: [], count: 0, error: null };
const db = {
  from: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
  order: vi.fn().mockReturnThis(), contains: vi.fn().mockReturnThis(), range: vi.fn(),
  count: 2, gte: vi.fn().mockReturnValue({ count: 0 }), maybeSingle: vi.fn(), update: vi.fn().mockReturnThis(),
};
const reopen = (fields = {}) => POST(new Request("https://example.org/api/qa/reopen", {
  method: "POST", body: JSON.stringify({ clipId: id, expectedStatus: "approved", ...fields }),
}));
beforeEach(() => {
  vi.stubGlobal("React", React);
  workspace.mockResolvedValue({ db, orgId });
  db.maybeSingle.mockResolvedValue({ data: current });
  db.range.mockResolvedValue(empty);
});
afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it("restores a prior review and its exact note without contacting delivery services", async () => {
  const restoreNote = "  Fix this\ncaption. ";
  const res = await reopen({ restoreStatus: "revision_requested", restoreNote, expectedReviewedAt: reviewed_at });
  expect(res.status).toBe(200);
  expect(db.update).toHaveBeenCalledWith({ qa_status: "revision_requested", review_note: restoreNote });
  expect(db.eq.mock.calls).toContainEqual(["reviewed_at", reviewed_at]);
  expect(db.from.mock.calls.flat()).toEqual(["video_submissions", "payout_batches", "ledger_entries", "video_submissions", "video_submissions", "webhook_deliveries"]);
});
it("manually reopens to Needs review with a guarded update and clears review time", async () => {
  const res = await reopen();
  expect(res.status).toBe(200);
  expect(await res.json()).toMatchObject({ clipId: id, qaStatus: "pending_qa", reviewNote: null, pendingCount: 2, alreadyDelivered: false });
  expect(db.update).toHaveBeenCalledWith({ qa_status: "pending_qa", review_note: null, reviewed_at: null });
  expect(db.eq.mock.calls.slice(-8, -4)).toEqual([["org_id", orgId], ["id", id],
    ["qa_status", "approved"], ["reviewed_at", reviewed_at]]);
});
it.each(["approved", "paid", "missing_w9", "hold_for_audit"])("locks any %s ledger line", async status => {
  db.range.mockResolvedValueOnce(empty).mockResolvedValueOnce({ data: [{ submission_id: id, status }], count: 1 });
  const res = await reopen();
  expect(res.status).toBe(409);
  expect(await res.json()).toEqual({ error: batchLockMessage });
  expect(db.eq.mock.calls.slice(-2)).toEqual([["org_id", orgId], ["submission_id", id]]);
  expect(db.update).not.toHaveBeenCalled();
});
it("locks draft posting lines before the first ledger entry", async () => {
  db.range.mockResolvedValueOnce({ data: [{ posting_lines: [{ submission_id: id }] }], count: 1 });
  expect((await reopen()).status).toBe(409);
  expect(db.update).not.toHaveBeenCalled();
});
it("combines draft and posted clip IDs for the queue, ignoring unlinked bonuses", async () => {
  db.range.mockResolvedValueOnce({ data: [{ posting_lines: [{ submission_id: id }] }], count: 1 })
    .mockResolvedValueOnce({ data: [{ submission_id: "posted" }, { submission_id: null }], count: 2 });
  const { db: client } = await workspace();
  expect(await batchedSubmissionIds(client, orgId)).toEqual(new Set([id, "posted"]));
});
it("never writes on unreadable payout data", async () => {
  db.range.mockResolvedValueOnce(empty).mockResolvedValueOnce({ error: { code: "42501" } });
  expect((await reopen()).status).toBe(503);
  expect(db.update).not.toHaveBeenCalled();
});
it("returns 404 across agencies and 409 for a stale status", async () => {
  db.maybeSingle.mockResolvedValueOnce({ data: null });
  expect((await reopen()).status).toBe(404);
  expect(db.eq.mock.calls).toEqual([["org_id", orgId], ["id", id]]);
  expect((await reopen({ expectedStatus: "revision_requested" })).status).toBe(409);
  expect(db.update).not.toHaveBeenCalled();
});
it("reports a conflict if another tab wins after the initial check", async () => {
  db.maybeSingle.mockResolvedValueOnce({ data: current }).mockResolvedValueOnce({ data: null });
  expect((await reopen()).status).toBe(409);
});
it.each([{ clipId: "bad" }, { expectedStatus: "pending_qa" }, { restoreStatus: "paid" },
  { restoreNote: "a".repeat(1201) }, { orgId: "other" }])("rejects invalid fields", async fields => {
  expect((await reopen(fields)).status).toBe(400);
  expect(db.from).not.toHaveBeenCalled();
});
it.each(["approved", "revision_requested", "rejected_duplicate"] as const)("offers Reopen only for unbatched %s clips", qaStatus => {
  function render(batched: boolean) {
    return renderToStaticMarkup(React.createElement(ReviewDetails, {
      clip: {
        id, qaStatus, batched, clipTitle: "Draft", creatorId: "", campaignId: null,
        creatorHandle: "@kai", clientName: "Studio", proof: null, durationLabel: "", reviewNote: null,
        duplicateMatchRef: undefined, isDuplicateHash: false, transcriptSnippet: "", submittedAt: "",
        poster: null, playback: null, external: null,
        qaResult: { checks: [], totalChecks: 0, passedCount: 0, hasBlockingFlag: false, suggestedDiscordReply: "" },
      },
      connected: ["Slack", "Discord"], creators: [], campaigns: [], busy: false, setBusy: vi.fn(), feedback: { current: null },
      message: "", feedbackError: "", onMessage: vi.fn(), onDecision: vi.fn(), onReopen: vi.fn(), onAssign: vi.fn(), back: vi.fn(),
    }));
  }
  expect(render(false)).toContain("Reopen for review");
  expect(render(false)).toContain("Syncs to Slack, Discord");
  expect(render(true)).not.toContain("Syncs to");
  expect(render(true)).toContain("Included in a payout batch");
  expect(render(true)).not.toMatch(/Reopen for review|>Approve<|>Reject duplicate<|>Request fix</);
});

it("reports earlier deliveries for the current agency and review version", async () => {
  db.gte.mockReturnValueOnce({ count: 1 });
  expect(await (await reopen()).json()).toMatchObject({ alreadyDelivered: true, pendingCount: 2 });
  expect(db.eq.mock.calls.slice(-2)).toEqual([["org_id", orgId], ["submission_id", id]]);
  expect(db.gte).toHaveBeenCalledWith("created_at", reviewed_at);
});
