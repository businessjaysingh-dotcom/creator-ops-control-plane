import { describe, expect, it, vi, afterEach } from "vitest";
import { randomUUID } from "node:crypto";
import {
  runWeeklyPayoutAudit,
  type CreatorPayoutInput,
} from "../payout-engine";
import {
  buildLines,
  fingerprint,
  payoutCsv,
  recipients,
} from "../payout-close";
import { POST as approve } from "@/app/api/payouts/approve/route";
import { GET as download } from "@/app/api/payouts/export/route";
const { workspace, admin, weeklyAudit } = vi.hoisted(() => ({
  workspace: vi.fn(),
  admin: vi.fn(),
  weeklyAudit: vi.fn(),
}));
vi.mock("../session", () => ({ workspace }));
vi.mock("../supabase-admin", () => ({ getSupabaseAdmin: admin }));
vi.mock("../audit", () => ({ weeklyAudit }));

const batch = randomUUID(),
  org = randomUUID(),
  owner = randomUUID();
function creator(rail: "wise" | "dots", blocked = false): CreatorPayoutInput {
  return {
    id: randomUUID(),
    handle: "@name",
    displayName: 'Alex, "Jay"',
    streakDays: 21,
    streakTarget: 21,
    streakBonusCents: 123,
    w9Status: blocked ? "missing" : "verified",
    payoutRail: rail,
    payoutLast4: "0000",
    baselineEngagementRate: 0.04,
    videos: [
      {
        id: randomUUID(),
        clipTitle: "Clip",
        clientName: "Client",
        qaStatus: "approved",
        baseRateCents: 1000,
        views: 600000,
        likes: 0,
        comments: 0,
        shares: 0,
      },
    ],
  };
}
const creators = [creator("wise"), creator("dots"), creator("wise", true)];
const roster = creators.map((c, i) => ({
  id: c.id,
  email: "test" + i + "@example.org",
}));
const clips = creators.map((c) => ({
  id: c.videos[0].id,
  campaign_id: randomUUID(),
}));
const summary = runWeeklyPayoutAudit({
  periodLabel: "Week of 2024-01-01",
  creators,
});
const lines = buildLines(summary, roster, clips);
afterEach(() => vi.clearAllMocks());
describe("approval and payout documents", () => {
  it("preserves separate fraud and tax holds while reconciling all earnings", () => {
    expect(recipients(lines).map((r) => r.ready)).toEqual(
      expect.arrayContaining([1123, 1123, 0]),
    );
    expect(lines.filter((l) => l.status === "hold_for_audit")).toHaveLength(3);
    expect(lines.filter((l) => l.status === "missing_w9")).toHaveLength(2);
    expect(lines.reduce((s, l) => s + l.amount_cents, 0)).toBe(
      summary.totalBatchCents,
    );
    expect(() =>
      buildLines({ ...summary, totalBatchCents: 1 }, roster, clips),
    ).toThrow();
  });
  it("exports one deterministic USD row per eligible creator, escaping names and excluding other rails", () => {
    const wise = payoutCsv(batch, "wise", lines),
      dots = payoutCsv(batch, "dots", lines);
    expect(wise).toContain('"Alex, ""Jay""",test0@example.org,CO');
    expect(wise).toContain(",target,11.23,USD,USD\r\n");
    expect(wise).not.toContain("test1@");
    expect(wise).not.toContain("test2@");
    expect(dots).toMatch(/test1@example.org,11\.23,USD,[a-f0-9]{64}\r\n$/);
    expect(dots).not.toContain("test0@");
    expect(payoutCsv(batch, "dots", lines)).toBe(dots);
  });
  it("refuses formula cells and empty payouts", () => {
    expect(() =>
      payoutCsv(
        batch,
        "wise",
        lines.map((l) => ({ ...l, name: "=1+1" })),
      ),
    ).toThrow();
    expect(() =>
      payoutCsv(
        batch,
        "dots",
        lines.filter((l) => l.status !== "approved"),
      ),
    ).toThrow();
  });
  it("rejects missing confirmation and injected amounts", async () => {
    workspace.mockResolvedValue({ db: {}, orgId: org, user: { id: owner } });
    const body = { batchId: batch, digest: fingerprint(lines) };
    for (const payload of [body, { ...body, confirmed: "yes", amount: 1 }]) {
      const res = await approve(
        new Request("https://example.org", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        }),
      );
      expect(res.status).toBe(400);
    }
    expect(admin).not.toHaveBeenCalled();
  });
  it("rejects changed payees with equal totals, posts only recomputed lines", async () => {
    const db = {
      from: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      single: vi
        .fn()
        .mockResolvedValue({
          data: { status: "draft", period_label: summary.periodLabel },
        }),
    };
    workspace.mockResolvedValue({ db, orgId: org, user: { id: owner } });
    const rpc = vi.fn().mockResolvedValue({ data: "posted" });
    admin.mockReturnValue({ rpc });
    const request = () =>
      new Request("https://example.org", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          batchId: batch,
          digest: fingerprint(lines),
          confirmed: "yes",
        }),
      });
    weeklyAudit.mockResolvedValueOnce({
      summary,
      clips,
      roster: roster.map((r) => ({ ...r, email: "different@example.org" })),
    });
    expect((await approve(request())).status).toBe(409);
    expect(rpc).not.toHaveBeenCalled();
    weeklyAudit.mockResolvedValueOnce({ summary, clips, roster });
    expect((await approve(request())).status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("cadence_post_batch", {
      p_org: org,
      p_owner: owner,
      p_batch: batch,
      p_period: summary.periodLabel,
      p_lines: lines,
    });
  });
  it("checks batch ownership, approval and exact ledger totals before download", async () => {
    const approved = lines.filter((l) => l.status === "approved");
    const ledger = { data: approved, count: approved.length };
    const db = {
      from: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn(),
      ...ledger,
    };
    workspace.mockResolvedValue({ db, orgId: org, user: { id: owner } });
    const get = () =>
      download(
        new Request("https://example.org?batch=" + batch + "&rail=wise"),
      );
    db.single.mockResolvedValueOnce({ data: null });
    expect((await get()).status).toBe(404);
    expect(db.eq.mock.calls).toContainEqual(["org_id", org]);
    expect(db.eq.mock.calls).toContainEqual(["status", "approved"]);
    db.single.mockResolvedValue({
      data: { posting_lines: lines, ready_cents: summary.verifiedReadyCents },
    });
    expect((await get()).headers.get("content-type")).toContain("text/csv");
    db.count++;
    expect((await get()).status).toBe(409);
  });
});
