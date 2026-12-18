import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import { middleware } from "@/middleware";
import { GET as video } from "@/app/api/videos/[id]/route";
import { intakeOrgId, intakePath } from "../intake";
import { orgConnections, saveConnection } from "../org-connections";
import { payoutCsv } from "../payout-close";

const clip = "11111111-1111-4111-8111-111111111111";
const origin = "https://example.test";
const preview = vi.hoisted(() => vi.fn(async () => "https://example.test/preview"));
const connections = { select: vi.fn().mockReturnThis(), eq: vi.fn(), upsert: vi.fn() };
const db = { from: vi.fn() };
vi.mock("server-only", () => ({}));
vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }),
}));
vi.mock("../session", () => ({ workspace: async () => ({ db, orgId: "owned", agency: false }) }));
vi.mock("../r2", () => ({ previewUrl: preview }));
vi.mock("../supabase-admin", () => ({ getSupabaseAdmin: () => ({ from: () => connections }) }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it.each([
  ["GET", "/api/submissions"], ["POST", "/api/qa/feedback"], ["POST", "/api/qa/reopen"],
  ["POST", "/api/payouts/approve"], ["GET", "/api/videos/" + clip], ["POST", "/api/webhooks/simulate"],
])("requires sign-in for %s %s even with a forged internal header", async (method, path) => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", origin);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "fixture");
  for (const forged of [false, true]) {
    const request = new NextRequest(origin + path, {
      method, headers: forged ? { "x-middleware-subrequest": "src/middleware" } : {},
    });
    const response = await middleware(request);
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(origin + "/login");
  }
});

it("only signs a preview for a clip in the authenticated agency", async () => {
  const rows = [
    { org_id: "other", id: clip, video_url: "foreign" },
    { org_id: "owned", id: "22222222-2222-4222-8222-222222222222", video_url: "local" },
  ];
  db.from.mockImplementation(() => {
    let matches = rows;
    return {
      select() { return this; },
      eq(field: "id" | "org_id", value: string) {
        matches = matches.filter(row => row[field] === value);
        return this;
      },
      single: async () => ({ data: matches[0] }),
    };
  });
  const read = (id: string) => video(new Request(origin + "/api/videos/" + id), { params: Promise.resolve({ id }) });
  expect((await read(clip)).status).toBe(404);
  expect(preview).not.toHaveBeenCalled();
  expect((await read(rows[1].id)).status).toBe(302);
  expect(preview).toHaveBeenCalledWith("owned", "local");
});

it.each([
  "http://hooks.slack.com", "https://hooks.slack.com.evil.example",
  "https://169.254.169.254", "https://127.0.0.1",
])("refuses %s on both webhook save and dispatch", async host => {
  const webhook = host + "/services/T/B/fixture";
  const form = new FormData();
  form.set("provider", "slack");
  form.set("intent", "save");
  form.set("webhook", webhook);
  expect((await saveConnection(form)).error).toBeTruthy();
  expect(connections.upsert).not.toHaveBeenCalled();
  connections.eq.mockResolvedValueOnce({ data: [{ provider: "slack", enabled: true, webhook_url: webhook }] });
  expect((await orgConnections()).slack).toBeNull();
});

it("does not follow redirects from an allowed webhook", async () => {
  const send = vi.fn().mockResolvedValue(new Response("ok"));
  vi.stubGlobal("fetch", send);
  connections.eq.mockResolvedValueOnce({ data: [
    { provider: "slack", enabled: true, webhook_url: "https://hooks.slack.com/services/T/B/fixture" },
  ] });
  const { slack } = await orgConnections();
  await slack?.("Test");
  expect(send).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ redirect: "error" }));
});

it.each(["=1+2", "+SUM(A1)", "-cmd", "@evil", "   =1+2"])("rejects CSV formula %j", name => {
  expect(() => payoutCsv("batch", "wise", [{
    creator_id: clip, submission_id: null, campaign_id: null, entry_type: "base_video",
    amount_cents: 100, status: "approved", rail: "wise", name, email: "test@example.org",
  }])).toThrow("Unsafe recipient field");
});

it("rejects a tampered submit signature without falling back to the default agency", () => {
  vi.stubEnv("CADENCE_INTAKE_SECRET", "fixture".repeat(6));
  vi.stubEnv("CADENCE_AGENCY_ORG_ID", "default");
  const agency = new URL(intakePath(clip), origin).searchParams.get("agency")!;
  expect(intakeOrgId(agency)).toBe(clip);
  const altered = agency.slice(0, -1) + (agency.endsWith("A") ? "B" : "A");
  expect(intakeOrgId(altered)).toBeUndefined();
});
