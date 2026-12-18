import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST as review } from "@/app/api/qa/feedback/route";
import { POST as approve } from "@/app/api/payouts/approve/route";
import { POST as simulate } from "@/app/api/webhooks/simulate/route";
import { qaMessage, payoutMessage } from "../slack-delivery";
import type { Line } from "../payout-close";

const mocks = vi.hoisted(() => ({
  after: vi.fn(), read: vi.fn(), fetch: vi.fn(), insert: vi.fn(), parent: vi.fn(), claim: vi.fn(),
  save: vi.fn(), load: vi.fn(), rpc: vi.fn(), buildLines: vi.fn(),
  connection: vi.fn(), batch: vi.fn(),
}));
vi.mock("next/server", async original => ({ ...await original<typeof import("next/server")>(), after: mocks.after }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("../session", () => ({
  workspace: async () => ({
    orgId: "owned", agency: false, user: { id: "owner" },
    db: { from: () => ({ select: () => {
      const query = { eq: () => query, single: mocks.batch };
      return query;
    } }) },
  }),
}));
vi.mock("../supabase-admin", () => ({
  getSupabaseAdmin: () => ({
    from: (table: string) => ({ select: () => {
      const check = { eq: () => check, maybeSingle: mocks.read };
      return table === "video_submissions" ? check : { eq: mocks.connection };
    } }), rpc: mocks.rpc,
  }),
}));
vi.mock("../submissions-store", () => ({
  pendingCount: async () => 0, isUuid: (id: string) => !!id, insertWebhookDeliveryLog: mocks.insert,
  getWebhookDeliveryById: mocks.parent, markWebhookDeliveryReplayed: mocks.claim,
  getLiveSubmissionById: mocks.load, updateLiveSubmissionDecision: mocks.save,
}));
vi.mock("../audit", () => ({ weeklyAudit: async () => ({ summary: { periodLabel: "Week of 2025-01-06" } }) }));
vi.mock("../payout-close", async importOriginal => ({
  ...await importOriginal<typeof import("../payout-close")>(),
  buildLines: mocks.buildLines, fingerprint: () => "a".repeat(64),
}));

const webhook = "https://hooks.slack.com/services/TFake/BFake/fixtureOnly";
const id = "11111111-1111-4111-8111-111111111111";
const clip = { id, clip_title: "Hook & cut", creator_handle: "@kai", client_name: "Field Notes" };
const request = (body: unknown) => new Request("https://example.test/api", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
});
const decision = (action: string) => request({
  clipId: id, clipTitle: "Spoof", creatorHandle: "@spoof", action, message: "Trim <@here> at 0:03",
});
const confirmation = () => request({ batchId: id, digest: "a".repeat(64), confirmed: "yes" });
const base: Line = {
  creator_id: id, submission_id: id, campaign_id: id, amount_cents: 1045,
  name: "Private", email: "private@example.test", status: "approved", rail: "wise", entry_type: "base_video",
};
const lines: Line[] = [
  base, { ...base, amount_cents: 200, entry_type: "streak_bonus" },
  { ...base, creator_id: "second" }, { ...base, creator_id: "second", status: "hold_for_audit" },
  { ...base, creator_id: "third", status: "missing_w9" },
];

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", mocks.fetch);
  mocks.fetch.mockImplementation(async () => new Response("ok"));
  mocks.connection.mockResolvedValue({ data: [{ provider: "slack", enabled: true, webhook_url: webhook }] });
  mocks.load.mockResolvedValue(clip);
  mocks.save.mockResolvedValue({ updated: true });
  mocks.insert.mockImplementation(async row => row);
  mocks.batch.mockResolvedValue({ data: { status: "draft", period_label: "Week of 2025-01-06" } });
  mocks.rpc.mockResolvedValue({ data: "posted" });
  mocks.buildLines.mockReturnValue(lines);
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

async function flushReview(response: Response) {
  const body = await response.clone().json();
  mocks.read.mockResolvedValue({ data: { qa_status: body.action === "approve" ? "approved" : "revision_requested",
    reviewed_at: body.reviewedAt } });
  vi.useFakeTimers();
  const promise = mocks.after.mock.calls.at(-1)![0]();
  await vi.advanceTimersByTimeAsync(8500);
  await promise;
  vi.useRealTimers();
}

it.each([200, 500])("logs HTTP %i without changing the saved QA result", async status => {
  mocks.fetch.mockResolvedValueOnce(new Response("ignored", { status }));
  const response = await review(decision("request_fix"));
  expect(mocks.fetch).not.toHaveBeenCalled();
  await flushReview(response);
  const body = await response.json();
  expect(body).toMatchObject({ ok: true, dbUpdated: true });
  expect(mocks.save.mock.invocationCallOrder[0]).toBeLessThan(mocks.fetch.mock.invocationCallOrder[0]);
  const [url, options] = mocks.fetch.mock.calls[0];
  expect(url).toBe(webhook);
  expect(options).toMatchObject({ method: "POST", redirect: "error" });
  const { text } = JSON.parse(options.body);
  expect(text).toBe("Daily QA · Fix requested\nHook &amp; cut · @kai · Field Notes\nRequested change: Trim &lt;@here&gt; at 0:03");
  expect(mocks.insert.mock.calls[0][0]).toEqual(expect.objectContaining({
    submissionId: id, provider: "slack", eventType: "qa.request_fix",
    idempotencyKey: expect.stringMatching(/^[a-f0-9]+$/), httpStatus: status,
    status: status === 200 ? "delivered" : "failed", requestPayload: { text },
  }));
  expect(JSON.stringify([body, mocks.insert.mock.calls])).not.toContain(webhook);
});
it("keeps approval notes private and handles absent fix notes", async () => {
  await flushReview(await review(decision("approve")));
  expect(JSON.parse(mocks.fetch.mock.calls[0][1].body).text).toBe("Daily QA · Approved\nHook &amp; cut · @kai · Field Notes");
  expect(qaMessage(clip, "request_fix").text).not.toContain("Requested change");
});
it("skips failed writes and disconnected destinations", async () => {
  mocks.save.mockResolvedValueOnce({ updated: false });
  expect((await review(decision("approve"))).status).toBe(409);
  mocks.connection.mockResolvedValueOnce({ data: [] });
  await review(decision("approve"));
  expect(mocks.after).not.toHaveBeenCalled();
  expect(mocks.fetch).not.toHaveBeenCalled();
});
it("handles network and log failures after a successful review without exposing errors", async () => {
  mocks.fetch.mockRejectedValue(new Error(webhook));
  await flushReview(await review(decision("approve")));
  expect(mocks.insert.mock.calls[0][0]).toMatchObject({ httpStatus: 503, status: "failed" });
  mocks.insert.mockRejectedValueOnce(new Error(webhook));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const response = await review(decision("request_fix"));
  await flushReview(response);
  const body = await response.json();
  expect(body).toMatchObject({ ok: true, dbUpdated: true, syncPending: true });
  expect(JSON.stringify(log.mock.calls)).not.toContain(webhook);
  expect(JSON.stringify(body)).not.toContain(webhook);
});
it("counts creators once and excludes recipients with any holds from the ready amount", () => {
  const { text } = payoutMessage("Week of 2025-01-06", lines);
  expect(text).toContain("Week of 2025-01-06");
  expect(text).toContain("1 creator ready for $12.45 USD. 2 with held earnings.");
  expect(text).toContain("export the CSV");
  expect(text).not.toMatch(/Private|@|\u2014/);
});
it("only notifies for a newly committed batch and preserves approval on Slack 500", async () => {
  mocks.rpc.mockResolvedValueOnce({ data: "already_posted" }).mockResolvedValueOnce({ error: { code: "23505" } });
  await approve(confirmation());
  await approve(confirmation());
  expect(mocks.fetch).not.toHaveBeenCalled();
  mocks.fetch.mockResolvedValueOnce(new Response("", { status: 500 }));
  expect(await (await approve(confirmation())).json()).toMatchObject({
    ok: true, result: "posted", deliveryWarning: expect.stringContaining("Retry Slack"),
  });
  expect(mocks.rpc.mock.invocationCallOrder[2]).toBeLessThan(mocks.fetch.mock.invocationCallOrder[0]);
  expect(mocks.insert.mock.calls[0][0]).toMatchObject({ eventType: "payout.approved", status: "failed", httpStatus: 500 });
});
it("logs a test and retries only the stored text through the current destination", async () => {
  mocks.fetch.mockResolvedValueOnce(new Response("", { status: 500 }));
  const first = await (await simulate(request({ provider: "slack" }))).json();
  expect(first.delivery.status).toBe("failed");
  mocks.parent.mockResolvedValue({
    id, status: "failed", provider: "slack", event_type: "connection.test", attempt_count: 1,
    request_payload: first.delivery.requestPayload, payload_summary: first.delivery.summary,
  });
  const retry = await (await simulate(request({ provider: "slack", action: "replay", originalId: id, text: "ignored" }))).json();
  expect(mocks.claim).toHaveBeenCalledWith(id);
  expect(mocks.fetch.mock.calls[1][1].body).toEqual(mocks.fetch.mock.calls[0][1].body);
  expect(retry.delivery).toMatchObject({ retriedFromId: id, attempt: 2, eventType: "connection.test", status: "replayed", httpStatus: 200 });
  expect(retry.delivery.idempotencyKey).not.toBe(first.delivery.idempotencyKey);
});
it.each([null, { provider: "discord", status: "failed" }, { provider: "slack", status: "delivered" }])(
  "refuses missing, mismatched and successful replay parents", async parent => {
    mocks.parent.mockResolvedValueOnce(parent);
    expect((await simulate(request({ provider: "slack", action: "replay", originalId: id }))).status).toBe(404);
    expect(mocks.fetch).not.toHaveBeenCalled();
  },
);

it("keeps a failed retry available as a new attempt and refuses a concurrent replay", async () => {
  mocks.parent.mockResolvedValue({
    id, status: "failed", provider: "slack", event_type: "qa.request_fix", attempt_count: 2,
    request_payload: { text: "Original message" }, payload_summary: "Fix requested",
  });
  const replay = () => simulate(request({ provider: "slack", action: "replay", originalId: id }));
  mocks.fetch.mockResolvedValueOnce(new Response("", { status: 500 }));
  expect(await (await replay()).json()).toMatchObject({
    ok: false, delivery: { status: "failed", httpStatus: 500, attempt: 3, retriedFromId: id },
  });
  mocks.claim.mockRejectedValueOnce(new Error("Already claimed"));
  expect((await replay()).status).toBe(500);
  expect(mocks.fetch).toHaveBeenCalledTimes(1);
});

it("does not turn a connection lookup failure into an unsaved review", async () => {
  mocks.connection.mockRejectedValue(new Error("Storage offline"));
  expect(await (await review(decision("approve"))).json()).toMatchObject({
    ok: true, dbUpdated: true, deliveryWarning: expect.stringContaining("Review saved"),
  });
  expect(mocks.fetch).not.toHaveBeenCalled();
});
