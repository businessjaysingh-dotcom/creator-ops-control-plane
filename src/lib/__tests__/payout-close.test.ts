import { POST as markPaid } from "@/app/api/payouts/mark-paid/route";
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
import { GET as batchDownload } from "@/app/api/payouts/[batchId]/export/route";
import { GET as download } from "@/app/api/payouts/export/route";
const { workspace, admin, weeklyAudit } = vi.hoisted(() => ({
  workspace: vi.fn(),
  admin: vi.fn(),
  weeklyAudit: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("../org-connections", () => ({ orgConnections: async () => ({ slack: null }) }));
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
function readyCreator(rail: "wise" | "dots") {
  const c = creator(rail);
  c.videos[0].views = 100;
  return c;
}
const creators = [
  creator("wise"),
  creator("dots"),
  creator("wise", true),
  readyCreator("wise"),
  readyCreator("dots"),
];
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
    expect(wise).toContain('"Alex, ""Jay""",test3@example.org,CO');
    expect(wise).toContain(",target,11.23,USD,USD\r\n");
    expect(wise).not.toContain("test0@");
    expect(wise).not.toContain("test1@");
    expect(wise).not.toContain("test2@");
    expect(dots).toMatch(/test4@example.org,11\.23,USD,[a-f0-9]{64}\r\n$/);
    expect(dots).not.toContain("test0@");
    expect(dots).not.toContain("test1@");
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
      single: vi.fn().mockResolvedValue({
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
  function setupDownload(status = "approved") {
    const entries = lines.map((l) => ({
      ...l,
      status: status === "disbursed" && l.status === "approved" ? "paid" : l.status,
      creators: {
        org_id: org,
        email: l.email,
        display_name: l.name,
        w9_status: "verified",
        payout_rail: l.rail,
      },
      video_submissions: l.submission_id
        ? {
            creator_id: l.creator_id,
            org_id: org,
            fraud_status: "clean",
            qa_status: "approved",
          }
        : null,
    }));
    const db = {
      from: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      single: vi
        .fn()
        .mockResolvedValue({
          data: {
            status,
            posting_lines: lines,
            ready_cents: summary.verifiedReadyCents,
            total_cents: summary.totalBatchCents,
            held_cents: summary.totalBatchCents - summary.verifiedReadyCents,
          },
        }),
      data: entries,
      count: entries.length,
    };
    workspace.mockResolvedValue({ db, orgId: org, user: { id: owner } });
    return db;
  }
  const get = (query = "", batchId: string = batch) =>
    batchDownload(
      new Request(
        "https://example.org/api/payouts/" + batchId + "/export" + query,
      ),
      { params: Promise.resolve({ batchId }) },
    );

  it("checks batch ownership, approval and exact ledger lines before download", async () => {
    const db = setupDownload();
    db.single.mockResolvedValueOnce({ data: null });
    expect((await get()).status).toBe(404);
    for (const pair of [
      ["id", batch],
      ["org_id", org],
      ["owner_user_id", owner],

    ])
      expect(db.eq.mock.calls).toContainEqual(pair);
    expect(db.in).toHaveBeenCalledWith("status", ["approved", "disbursed"]);
    const res = await get();
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(res.headers.get("cache-control")).toContain("no-store");
    const csv = await res.text();
    expect(csv).toContain("test3@example.org");
    expect(csv).toContain("test4@example.org");
    expect(csv).not.toMatch(/test[012]@/);
    db.count++;
    expect((await get()).status).toBe(409);
    db.count--;
    db.data[0].amount_cents++;
    db.data[1].amount_cents--;
    expect((await get()).status).toBe(409);
  });

  it.each(["", "?rail=wise", "?rail=dots"])("re-downloads identical CSV after payment %s", async query => {
    setupDownload();
    const original = await (await get(query)).text();
    const db = setupDownload("disbursed");
    const paid = await get(query);
    expect(paid.status).toBe(200);
    expect(await paid.text()).toBe(original);
    expect(await (await download(new Request("https://example.org?batch=" + batch + query.replace("?", "&")))).text()).toBe(original);
    db.data.find(row => row.status === "paid")!.status = "approved";
    expect((await get(query)).status).toBe(409);
  });

  it.each(["missing", "pending", "expired"])(
    "excludes a now %s W-9 from the new and legacy routes",
    async (status) => {
      const db = setupDownload();
      for (const row of db.data)
        if (row.email === "test3@example.org") row.creators.w9_status = status;
      expect((await get("?rail=wise")).status).toBe(409);
      expect(
        (
          await download(
            new Request("https://example.org?batch=" + batch + "&rail=wise"),
          )
        ).status,
      ).toBe(409);
      const csv = await (await get()).text();
      expect(csv).not.toContain("test3@example.org");
      expect(csv).toContain("test4@example.org");
    },
  );
  it("blocks changed emails, held videos and invalid export parameters", async () => {
    const db = setupDownload();
    for (const row of db.data) {
      if (row.email === "test3@example.org")
        row.creators.email = "changed@example.org";
      if (row.email === "test4@example.org" && row.video_submissions)
        row.video_submissions.fraud_status = "hold_for_audit";
    }
    expect((await get()).status).toBe(409);
    expect((await get("?rail=other")).status).toBe(400);
    expect((await get("", "bad-id")).status).toBe(400);
  });
  it("serves the requested provider and never exports any part of a held creator", async () => {
    setupDownload();
    const res = await get("?rail=wise");
    expect(res.status).toBe(200);
    expect(await res.text()).toBe(payoutCsv(batch, "wise", lines));
    expect(await (await get("?rail=dots")).text()).toBe(
      payoutCsv(batch, "dots", lines),
    );
  });
});

describe("recording payment", () => {
  const submit = (body: unknown) => markPaid(new Request("https://example.org", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));
  const valid = { batchId: batch, confirmed: true };
  it("requires a UUID and true confirmation and rejects injected scope", async () => {
    workspace.mockResolvedValue({ orgId: org, user: { id: owner } });
    for (const body of [{ batchId: batch }, { ...valid, batchId: "bad" },
      { ...valid, confirmed: "true" }, { ...valid, confirmed: false }, { ...valid, orgId: org }])
      expect((await submit(body)).status).toBe(400);
    expect(admin).not.toHaveBeenCalled();
  });
  it("uses the session scope and reports repeat clicks without leaking RPC errors", async () => {
    workspace.mockResolvedValue({ orgId: org, user: { id: owner } });
    const rpc = vi.fn().mockResolvedValueOnce({ data: "paid" }).mockResolvedValueOnce({ data: "already_paid" });
    admin.mockReturnValue({ rpc });
    for (const alreadyPaid of [false, true])
      expect(await (await submit(valid)).json()).toEqual({ status: "paid", alreadyPaid });
    expect(rpc).toHaveBeenCalledWith("cadence_mark_batch_paid", { p_batch: batch, p_org: org, p_owner: owner });
    for (const [code, status] of [["P0002", 404], ["P0001", 409], ["unknown", 503]]) {
      rpc.mockResolvedValueOnce({ error: { code, message: "internal error details" } });
      const response = await submit(valid);
      expect(response.status).toBe(status);
      expect(await response.text()).not.toContain("internal error details");
    }
  });
});
