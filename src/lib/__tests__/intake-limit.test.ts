import { afterEach, expect, it, vi } from "vitest";
import { intakeLimit } from "../intake-limit";
import { POST as presign } from "@/app/api/submissions/presign/route";
import { POST as submit } from "@/app/api/submissions/route";
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("../supabase-admin", () => ({ getSupabaseAdmin: () => ({ rpc }) }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  rpc.mockReset();
});
function request(ip: string) {
  return new Request("https://example.org", {
    method: "POST",
    headers: { "x-vercel-forwarded-for": ip },
    body: "{}",
  });
}
it("separates route and address limits and resets at the next minute even during a DB outage", async () => {
  vi.stubEnv("VERCEL", "1");
  const time = vi.spyOn(Date, "now").mockReturnValue(120000);
  rpc.mockRejectedValue(new Error("offline"));
  for (let i = 0; i < 10; i++)
    expect(await intakeLimit(request("192.0.2.1"), "presign")).toBeNull();
  expect((await presign(request("192.0.2.1"))).status).toBe(429);
  expect(await intakeLimit(request("192.0.2.2"), "presign")).toBeNull();
  for (let i = 0; i < 20; i++)
    expect(await intakeLimit(request("192.0.2.1"), "submit")).toBeNull();
  const blocked = await submit(request("192.0.2.1"));
  expect(blocked.status).toBe(429);
  expect(blocked.headers.get("retry-after")).toBe("60");
  time.mockReturnValue(180000);
  expect(await intakeLimit(request("192.0.2.1"), "submit")).toBeNull();
});
it("honors the shared database counter before parsing public requests", async () => {
  vi.stubEnv("VERCEL", "1");
  rpc.mockResolvedValue({ data: 37 });
  const r = await submit(request("192.0.2.3"));
  expect(r.status).toBe(429);
  expect(r.headers.get("retry-after")).toBe("37");
  expect(rpc.mock.calls[0][1].p_bucket).toMatch(/^[a-f0-9]{64}$/);
});
