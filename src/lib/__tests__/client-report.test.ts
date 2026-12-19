import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/report/[token]/video/[clipId]/route";
import { approvalWeek, loadReport, reportPath, serializeReport, verifyReportToken } from "../client-report";
import { signIntake } from "../intake";

const admin = vi.hoisted(() => vi.fn());
const signVideo = vi.hoisted(() => vi.fn());
const signPoster = vi.hoisted(() => vi.fn());
vi.mock("../supabase-admin", () => ({ getSupabaseAdmin: admin }));
vi.mock("../r2", () => ({ previewUrl: signVideo, posterPreviewUrl: signPoster }));

const orgId = "11111111-1111-4111-8111-111111111111";
const campaignId = "22222222-2222-4222-8222-222222222222";
const id = "33333333-3333-4333-8333-333333333333";
const scope = { orgId, campaignId, weekStart: "2026-12-14" };
const row = {
  id, org_id: orgId, campaign_id: campaignId, qa_status: "approved", clip_title: "First look",
  creator_handle: "@kai", live_post_url: null, analytics_proof_url: "https://example.org/live",
  video_url: "r2://videos/" + orgId + "/" + "a".repeat(64), poster_url: "r2://" + orgId + "/posters/" + id + ".jpg",
  submitted_at: "2026-12-13T23:59:59Z", reviewed_at: "2026-12-14T00:00:00Z",
  creator_email: "private@example.org", email: "private@example.org", review_note: "private",
  w9_status: "private", margin: 999, base_rate_cents: 900, payout_total: 500, owner_user_id: "private",
};
const exclusions = [
  { org_id: campaignId }, { campaign_id: orgId }, { qa_status: "pending_qa" },
  { qa_status: "revision_requested" }, { qa_status: "rejected_duplicate" },
  { reviewed_at: "2026-12-13T23:59:59.999Z" }, { reviewed_at: "2026-12-21T00:00:00Z" },
  { reviewed_at: null },
];

function token() { return reportPath(scope)!.slice("/report/".length); }
function request(value = token(), clipId = id, poster = false) {
  return GET(new Request("https://example.test/" + (poster ? "?poster=1" : "")),
    { params: Promise.resolve({ token: value, clipId }) });
}

// Deliberately return unfiltered rows to exercise defense beyond the database predicates.
function fixture(clip: object = row) {
  const query = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(), lt: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: clip }),
    range: vi.fn().mockResolvedValue({ data: [row, ...exclusions.map(fields => ({ ...row, ...fields }))], count: exclusions.length + 1 }),
  };
  const db = { from: vi.fn((table: string) => {
    if (table === "video_submissions") return query;
    const data = table === "campaigns" ? { client_name: "Brand", ...row } : { name: "Agency", ...row };
    return { ...query, maybeSingle: async () => ({ data }) };
  }) };
  admin.mockReturnValue(db);
  return query;
}

beforeEach(() => {
  vi.stubEnv("CADENCE_INTAKE_SECRET", "test".repeat(12));
  signVideo.mockResolvedValue("https://storage.example.test/video");
  signPoster.mockResolvedValue("https://storage.example.test/poster");
});
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

it("round trips a signed Monday scope and rejects tampering, truncation and domain confusion", async () => {
  const value = token();
  const [payload, sig] = value.split(".");
  expect(verifyReportToken(value)).toEqual(scope);
  for (const bad of ["", payload, "bad", value + ".extra", value.slice(1), payload + "." + signIntake("agency:" + payload),
    payload + "." + (sig[0] === "a" ? "b" : "a") + sig.slice(1)]) {
    expect(verifyReportToken(bad)).toBeNull();
    expect((await request(bad)).status).toBe(404);
  }
  expect(admin).not.toHaveBeenCalled();
  vi.stubEnv("CADENCE_INTAKE_SECRET", "");
  expect(verifyReportToken(value)).toBeNull();
  expect(reportPath(scope)).toBeNull();
});

it("rejects malformed signed payloads, invalid dates and non-Mondays", () => {
  for (const input of ["{", JSON.stringify({ ...scope, orgId: "bad" }),
    JSON.stringify({ ...scope, weekStart: "2026-02-30" }), JSON.stringify({ ...scope, weekStart: "2026-12-15" })]) {
    const payload = Buffer.from(input).toString("base64url");
    expect(verifyReportToken(payload + "." + signIntake("client-report:v1:" + payload))).toBeNull();
  }
});

it("uses approval time, including Monday and the last instant of Sunday UTC", () => {
  expect(approvalWeek(new Date("2026-12-13T19:00:00-05:00"))).toBe(scope.weekStart);
  expect(serializeReport(scope, [row, { ...row, reviewed_at: "2026-12-20T23:59:59.999Z" }])).toHaveLength(2);
  expect(serializeReport(scope, [{ ...row, creator_handle: "private@example.org", live_post_url: "javascript:bad" }])[0])
    .toMatchObject({ handle: null, post: null });
});

it("allowlists public report fields, omitting pay, private URLs, tax data, notes and emails", async () => {
  const query = fixture();
  const report = await loadReport(admin(), scope);
  expect(report).toEqual({ agency: "Agency", client: "Brand", clips: [{
    id, title: "First look", handle: "@kai", post: "https://example.org/live", playable: true, poster: true,
  }] });
  expect(query.eq).toHaveBeenCalledWith("org_id", orgId);
  expect(query.eq).toHaveBeenCalledWith("campaign_id", campaignId);
  expect(query.eq).toHaveBeenCalledWith("qa_status", "approved");
  expect(query.gte).toHaveBeenCalledWith("reviewed_at", "2026-12-14T00:00:00.000Z");
  expect(query.lt).toHaveBeenCalledWith("reviewed_at", "2026-12-21T00:00:00.000Z");
  expect(JSON.stringify(query.select.mock.calls)).not.toMatch(/email|retainer|rate|pay|note|w9|margin|tax/);
});

it.each([...exclusions, { id: orgId }])("denies both media types outside the exact approval scope %o", async fields => {
  fixture({ ...row, ...fields });
  for (const poster of [true, false]) {
    const res = await request(token(), id, poster);
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(await res.text()).toBe("");
  }
  expect(signVideo).not.toHaveBeenCalled();
  expect(signPoster).not.toHaveBeenCalled();
});

it("scopes all playback reads and returns only a private short-lived redirect", async () => {
  const query = fixture();
  const res = await request();
  expect(query.eq.mock.calls).toEqual([["org_id", orgId], ["qa_status", "approved"], ["campaign_id", campaignId], ["id", id]]);
  expect(signVideo).toHaveBeenCalledWith(orgId, row.video_url, 120);
  expect(res.status).toBe(302);
  expect(res.headers.get("referrer-policy")).toBe("no-referrer");
  expect(res.headers.get("cache-control")).toBe("private, no-store");
  expect(await res.text()).toBe("");
  expect((await request(token(), id, true)).status).toBe(302);
  expect(signPoster).toHaveBeenCalledWith(orgId, row.poster_url);
});
