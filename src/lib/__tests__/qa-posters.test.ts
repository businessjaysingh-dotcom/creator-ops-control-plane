import React from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/videos/[id]/poster/route";
import QueueView from "@/app/app/_views/QueueView";
import { ClipThumbnail } from "@/app/app/_views/ClipThumbnail";
import { middleware } from "@/middleware";
import { NextRequest } from "next/server";

const { workspace } = vi.hoisted(() => ({ workspace: vi.fn() }));
vi.mock("../org-connections", () => ({ orgConnections: async () => ({ summaries: [] }) }));
vi.mock("../session", () => ({ workspace }));
vi.mock("@/app/app/actions", () => ({}));
vi.mock("@/app/app/roster-actions", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({}), useSearchParams: () => new URLSearchParams() }));
const orgId = "1129bffd-24fc-45df-9c66-41c6666cb35e";
const id = "11111111-1111-4111-8111-111111111111";
const uri = "r2://" + orgId + "/posters/" + id + ".jpg";
const path = "/api/videos/" + id + "/poster";
const request = new NextRequest("https://example.org" + path);
const get = () => GET(request, { params: Promise.resolve({ id }) });
const db = {
  from: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
  order: vi.fn().mockReturnThis(), not: vi.fn().mockReturnThis(), lte: vi.fn().mockReturnThis(),
  range: vi.fn(), single: vi.fn(),
};
beforeEach(() => {
  vi.stubGlobal("React", React);
  workspace.mockResolvedValue({ db, orgId });
  vi.stubEnv("CADENCE_INTAKE_SECRET", "x".repeat(32));
  for (const name of ["ACCOUNT_ID", "BUCKET_NAME", "ACCESS_KEY_ID", "SECRET_ACCESS_KEY"])
    vi.stubEnv("R2_" + name, "fixture");
});
afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("requires a workspace and signs only org-scoped poster objects", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  expect((await middleware(request)).status).toBe(303);
  db.single.mockResolvedValueOnce({ data: { poster_url: uri } });
  const response = await get();
  expect(workspace).toHaveBeenCalledOnce();
  expect(db.eq.mock.calls).toEqual([["org_id", orgId], ["id", id]]);
  expect(response.status).toBe(302);
  const url = new URL(response.headers.get("location")!);
  expect(url.pathname).toBe("/fixture/" + uri.slice(5));
  expect(url.searchParams.get("X-Amz-Expires")).toBe("300");
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(response.headers.get("referrer-policy")).toBe("no-referrer");
});
it.each([null, { poster_url: null }, { poster_url: uri.replace(orgId, id) },
  { poster_url: uri + "/../bad" }])("returns 404 for missing or unsafe posters", async data => {
  db.single.mockResolvedValueOnce({ data });
  expect((await get()).status).toBe(404);
});
it("retries the queue without 011 and renders a fallback without media downloads", async () => {
  db.range.mockResolvedValue({ data: [], count: 0 })
    .mockResolvedValueOnce({ error: { code: "42703" } });
  const view = await QueueView({});
  expect(db.select.mock.calls[0][0]).toContain("poster_url");
  expect(db.select.mock.calls.some(([fields]) => fields.includes("video_url") && !fields.includes("poster_url"))).toBe(true);
  expect(view.props.role).not.toBe("alert");
  const html = render(React.createElement(ClipThumbnail, {
    clip: { poster: null, external: "https://example.org", durationLabel: "0:12" },
  }));
  expect(html).toContain("0:12");
  expect(html).not.toMatch(/<video|<img|src=/);
});
it("renders a fixed size lazy image and no video source", () => {
  const html = render(React.createElement(ClipThumbnail, { clip: { poster: path, external: null, durationLabel: "" } }));
  for (const attr of ['width="40"', 'height="72"', 'loading="lazy"', 'decoding="async"', path]) expect(html).toContain(attr);
  expect(html).not.toMatch(/<video|\.mp4/);
});
