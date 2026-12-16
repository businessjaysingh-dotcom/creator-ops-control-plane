import { beforeAll, afterAll, describe, expect, it, vi } from "vitest";
import { airtableHint, retryMetadata } from "../delivery";
import { evaluateVideoBriefCompliance } from "../video-qa";
import { middleware } from "@/middleware";
import { NextRequest } from "next/server";

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: { getUser: async () => ({ data: { user: null } }) },
  }),
}));

describe("Milestone 1", () => {
  beforeAll(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.org");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "fixture");
  });
  afterAll(() => {
    vi.unstubAllEnvs();
  });
  it.each([
    "/app",
    "/portal",
    "/api/submissions",
    "/api/qa/feedback",
    "/api/webhooks/simulate",
    "/api/payouts/audit",
    "/api/payouts/approve",
    "/api/payouts/export",
    "/api/payouts/1129bffd-24fc-45df-9c66-41c6666cb35e/export",
  ])("redirects unauthenticated %s", async (path) => {
    const res = await middleware(new NextRequest("https://example.org" + path));
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(
      path === "/portal" ? "https://example.org/login?for=creator" : "https://example.org/login",
    );
  });
  it("drops supplied destinations when sending signed-out creators to sign-in", async () => {
    const res = await middleware(new NextRequest("https://example.org/portal?next=https://evil.com"));
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("https://example.org/login?for=creator");
  });
  it("leaves intake POST public", async () => {
    const res = await middleware(
      new NextRequest("https://example.org/api/submissions", {
        method: "POST",
      }),
    );
    expect(res.status).toBe(200);
  });
  it("tracks immediate retry ancestry and preserves the base event", () => {
    const second = retryMetadata({
      id: "one",
      event_type: "qa.approve.retry.retry",
      attempt_count: 1,
    });
    expect(
      retryMetadata({
        id: "two",
        event_type: second.eventType,
        attempt_count: second.attempt,
      }),
    ).toEqual({
      eventType: "qa.approve",
      attempt: 3,
      retriedFromId: "two",
    });
  });
  it("distinguishes authentication from write permission errors", () => {
    expect(airtableHint(401)).toContain("token");
    expect(airtableHint(403)).toContain("data.records:write");
    expect(airtableHint(422)).toBe("");
  });
  it("does not invent audio or video observations for link-only intake", () => {
    const qa = evaluateVideoBriefCompliance({
      creatorHandle: "@example",
      clientName: "Example",
      transcriptSnippet: "A short clip",
      flaggedTimestamp: "0:01",
      flaggedSeconds: 1,
      hookLandedSeconds: null,
      appScreenVisibleSeconds: null,
      audioClear: true,
      transcriptOnly: true,
    });
    expect(qa.totalChecks).toBe(1);
    expect(qa.checks[0]).toMatchObject({
      title: "Script keyword check (from creator notes)", seconds: null, timestamp: "",
    });
  });
});
