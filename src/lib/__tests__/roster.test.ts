import { beforeEach, describe, it, expect, vi } from "vitest";
import { columns, previewCreators } from "../creator-csv";
import { rosterRows } from "../roster";
import { readPages } from "../read-pages";
import { importCreators, toggleW9, saveRecord } from "@/app/app/roster-actions";
const { workspace } = vi.hoisted(() => ({ workspace: vi.fn() }));
vi.mock("../session", () => ({ workspace }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const creator = {
  kind: "creator",
  display_name: "Alex",
  handle: "Alex",
  email: "ALEx@example.org",
  w9_status: "pending",
};
const campaign = {
  kind: "campaign",
  client_name: "Client",
  base_rate_cents: "123",
  monthly_retainer_cents: "55000",
  streak_bonus_cents: "0",
};
const id = "1129bffd-24fc-45df-9c66-41c6666cb35e";
const payees = {
  select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
  range: vi.fn(), upsert: vi.fn(),
};
const db = {
  from: vi.fn().mockReturnThis(),
  upsert: vi.fn((rows: { handle: string }[], _options: unknown) => ({
    select: async () => ({ error: null, data: rows.map((row, i) => ({ handle: row.handle, id: String(i) })) }),
  })),
  in: vi.fn((_: string, ids: string[]) => ({ select: async () => ({ data: ids.map(id => ({ id })) }) })),
  insert: vi.fn().mockReturnThis(),
  update: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  select: vi.fn().mockReturnThis(),
  single: vi.fn(),
};
beforeEach(() => {
  vi.clearAllMocks();
  workspace.mockResolvedValue({ db, user: { id: "owner" }, orgId: "agency" });
  db.from.mockImplementation(table => table === "legal_payees" ? payees : db);
  db.single.mockResolvedValue({ data: { id, handle: "@alex", display_name: "Alex" } });
  payees.range.mockResolvedValue({ data: [], count: 0 });
  payees.upsert.mockResolvedValue({ error: null });
});
function save(fields: Record<string, string>) {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  return saveRecord({ ok: false, message: "" }, form);
}
describe("authenticated agency record actions", () => {
  it("creates normalized portal profiles under the session owner", async () => {
    expect((await save(creator)).ok).toBe(true);
    expect(db.from).toHaveBeenCalledWith("creators");
    expect(db.insert).toHaveBeenCalledWith({
      handle: "@alex",
      email: "alex@example.org",
      display_name: "Alex",
      w9_status: "pending",
      org_id: "agency",
      owner_user_id: "owner",
    });
  });
  it("saves only trimmed brief fields, clears blank briefs and rejects overlong input", async () => {
    expect((await save({ ...campaign, summary: " One shot ", hook: "", avoid: "Logos" })).ok).toBe(true);
    expect(db.insert).toHaveBeenCalledWith(expect.objectContaining({ brief_rules_json: { summary: "One shot", avoid: "Logos" } }));
    expect((await save({ ...campaign, id, summary: " " })).ok).toBe(true);
    expect(db.update).toHaveBeenCalledWith(expect.objectContaining({ brief_rules_json: {} }));
    expect((await save({ ...campaign, id, hook: "x".repeat(201) })).ok).toBe(false);
    expect(db.update).toHaveBeenCalledTimes(1);
  });
  it("stores integer campaign rates", async () => {
    expect((await save(campaign)).ok).toBe(true);
    expect(db.from).toHaveBeenCalledWith("campaigns");
    expect(db.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        org_id: "agency",
        owner_user_id: "owner",
        base_rate_cents: 123,
        monthly_retainer_cents: 55000,
        streak_bonus_cents: 0,
      }),
    );
  });
  it.each([creator, campaign])(
    "restricts edits to the owner and organization and handles missing records",
    async (fields) => {
      expect((await save({ ...fields, id })).ok).toBe(true);
      expect(db.eq.mock.calls.slice(-3)).toEqual([
        ["org_id", "agency"],
        ["owner_user_id", "owner"],
        ["id", id],
      ]);
      expect(db.insert).not.toHaveBeenCalled();
      db.single.mockResolvedValueOnce({
        data: null,
        error: { code: "PGRST116" },
      });
      expect((await save({ ...fields, id })).ok).toBe(false);
    },
  );
  it.each([
    { ...creator, org_id: "outside" },
    { ...campaign, owner_user_id: "other" },
    { ...creator, email: "bad" },
    { ...creator, w9_status: "unknown" },
    { ...creator, tax_form_type: "none" },
    { ...campaign, base_rate_cents: "2.2" },
    { ...campaign, streak_bonus_cents: "-1" },
    { ...creator, id: "bad" },
  ])("rejects invalid fields before persistence", async (fields) => {
    expect((await save(fields)).ok).toBe(false);
    expect(db.from).not.toHaveBeenCalled();
  });
});

const csv = 'Kai,"Lee, ""Kai""",KAI@EXAMPLE.COM,Wise,verified';
describe("creator imports", () => {
  it("handles headers, quoting, escaped quotes, case and line endings", () => {
    const rows = previewCreators("\uFEFF" + columns.join(",") + "\r\n" + csv + "\r\n");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ line: 2, errors: [], creator: {
      handle: "@kai", display_name: 'Lee, "Kai"', email: "kai@example.com",
      payout_rail: "wise", w9_status: "verified",
    } });
  });
  it.each([
    ["kai,Kai,invalid,wise,pending", /email/i],
    ["kai,Kai,kai@example.org,bank,verified", /Wise or Dots/],
    ["kai,Kai,kai@example.org,dots,yes", /verified/],
    ['kai,"Kai', /quoted/], ["kai,short", /columns/],
  ] as const)("reports row errors and rejects the entire import for %s", async (bad, pattern) => {
    const source = csv + "\n" + bad;
    expect(previewCreators(source)[1].errors.join(" ")).toMatch(pattern);
    expect((await importCreators(source)).ok).toBe(false);
    expect(db.upsert).not.toHaveBeenCalled();
  });
  it("rejects duplicate normalized handles", () => {
    expect(previewCreators(csv + "\n@KAI,Kai,k@x.org,dots,missing")[1].errors[0]).toContain("line 1");
  });
  it("enforces the server cap and scopes every row in one upsert", async () => {
    const source = Array.from({ length: 200 }, (_, i) => `user${i},Name,user${i}@example.org,dots,pending`).join("\n");
    expect((await importCreators(source + "\n" + csv)).ok).toBe(false);
    expect(db.upsert).not.toHaveBeenCalled();
    expect((await importCreators(source)).ok).toBe(true);
    expect(db.upsert).toHaveBeenCalledTimes(1);
    const [rows, options] = db.upsert.mock.calls[0];
    expect(options).toEqual({ onConflict: "org_id,handle" });
    expect(rows).toHaveLength(200);
    for (const row of rows) expect(row).toMatchObject({ owner_user_id: "owner", org_id: "agency" });
  });
});

it.each([["verified", "missing"], ["verified", "pending"], ["pending", "verified"], ["missing", "verified"]])("guards %s to %s by owner, org and current status", async (previous, next) => {
  expect((await toggleW9({ id, previous, next, previousForm: "w9", nextForm: "w9" })).ok).toBe(true);
  expect(db.update).toHaveBeenCalledWith({ w9_status: next });
  expect(db.eq.mock.calls.slice(4, 8)).toEqual([["org_id", "agency"], ["owner_user_id", "owner"], ["id", id], ["w9_status", previous]]);
});
it.each([{ id: "bad" }, { next: "pending" }, { next: "missing" }, { org_id: "other" }])("refuses invalid W-9 input %o", async change => {
  expect((await toggleW9({ id, previous: "missing", next: "verified", previousForm: "w9", nextForm: "w9", ...change })).ok).toBe(false);
  expect(db.update).not.toHaveBeenCalled();
});
it("keeps unpaid and held balances distinct and ignores unrelated rows", () => {
  const now = new Date();
  const clip = { submitted_at: now.toISOString(), reviewed_at: now.toISOString(), campaign_id: null, live_post_url: null };
  const rows = rosterRows([{ ...creator, id, payout_rail: "wise", w9_status: "verified" }],
    [{ ...clip, creator_id: id, qa_status: "approved" }, { ...clip, creator_id: id, qa_status: "pending_qa" },
      { ...clip, creator_id: null, qa_status: "approved" }],
    ["paid","approved","ready","hold_for_audit","missing_w9"].map(status => ({ creator_id: id, status, amount_cents: 250 })), [], now);
  expect(rows[0]).toMatchObject({ portal: true, approved: 1, pending: 1, unpaid: 1000, held: 500 });
});
it("reads capped pages and refuses partial totals", async () => {
  const rows = await readPages(async offset => ({ data: [offset], count: 3, error: null }));
  expect(rows).toEqual([0, 1, 2]);
  await expect(readPages(async () => ({ data: [], count: 2, error: null }))).rejects.toThrow(/Incomplete/);
});

describe("weekly clip targets", () => {
  it("saves campaign rates and the target together", async () => {
    const result = await save({ ...campaign, id, weekly_clip_target: "4" });
    expect(result.ok).toBe(true);
    expect(db.update).toHaveBeenCalledWith({
      client_name: "Client", base_rate_cents: 123, monthly_retainer_cents: 55000,
      streak_bonus_cents: 0, weekly_clip_target: 4,
    });
  });
  it.each(["-1", "51", "2.5", "1e1"])("rejects %s on both editors", async weekly_clip_target => {
    for (const record of [campaign, creator]) {
      expect((await save({ ...record, weekly_clip_target })).ok).toBe(false);
    }
    expect(db.from).not.toHaveBeenCalled();
  });
  it("rejects a campaign outside the current agency before writing", async () => {
    db.single.mockResolvedValueOnce({ data: null, error: { code: "PGRST116" } });
    expect((await save({ ...creator, default_campaign_id: id })).ok).toBe(false);
    expect(db.from).toHaveBeenCalledWith("campaigns");
    expect(db.eq.mock.calls).toEqual([["org_id", "agency"], ["owner_user_id", "owner"], ["id", id]]);
    expect(db.insert).not.toHaveBeenCalled();
  });
  it.each([["", null], ["0", 0], ["50", 50]])("distinguishes an override of %s from inheritance", async (input, expected) => {
    const result = await save({ ...creator, default_campaign_id: id, weekly_clip_target: String(input) });
    expect(result.ok).toBe(true);
    expect(db.insert).toHaveBeenCalledWith(expect.objectContaining({ default_campaign_id: id, weekly_clip_target: expected }));
  });
  it.each(["42703", "PGRST204"])("keeps rates editable before 010 without dropping requested targets (%s)", async code => {
    db.single.mockResolvedValueOnce({ error: { code } });
    expect((await save({ ...campaign, id, weekly_clip_target: "0" })).ok).toBe(true);
    expect(db.update.mock.calls[1][0]).not.toHaveProperty("weekly_clip_target");
    expect(db.update.mock.calls[1][0]).toHaveProperty("base_rate_cents", 123);
    db.single.mockResolvedValueOnce({ data: { handle: "@alex" } }).mockResolvedValueOnce({ error: { code } });
    expect(await save({ ...creator, id, weekly_clip_target: "0" }))
      .toMatchObject({ ok: false, message: expect.stringContaining("aren’t available yet") });
    expect(db.update).toHaveBeenCalledTimes(3);
  });
});

it("persists the chosen form on the payee, keeping the creator gate on w9_status", async () => {
  const result = await save({ ...creator, tax_form_type: "w8ben", w9_status: "verified" });
  expect(result).toMatchObject({ ok: true, saved: { tax_form_type: "w8ben", w9_status: "verified" } });
  expect(db.insert.mock.calls[0][0]).not.toHaveProperty("tax_form_type");
  expect(payees.upsert).toHaveBeenCalledWith([expect.objectContaining({
    id, org_id: "agency", primary_handle: "@alex", tax_form_type: "w8ben", tax_form_status: "verified",
  })], { onConflict: "id" });
  expect(db.update).toHaveBeenCalledWith({ w9_status: "verified" });
});

it("keeps a legacy payee and legal name across handle edits", async () => {
  payees.range.mockResolvedValue({ count: 1, data: [
    { id: "legacy", legal_name: "Original", primary_handle: "@alex", tax_form_type: "w8bene" },
  ] });
  expect((await save({ ...creator, id, handle: "new", tax_form_type: "w8bene" })).ok).toBe(true);
  expect(payees.upsert.mock.calls[0][0][0]).toMatchObject({
    id: "legacy", legal_name: "Original", primary_handle: "@new", tax_form_type: "w8bene",
  });
});

it("keeps failed form writes out of verified payouts", async () => {
  payees.upsert.mockResolvedValueOnce({ error: { code: "42501" } });
  expect((await save({ ...creator, tax_form_type: "w8bene", w9_status: "verified" })).ok).toBe(false);
  expect(db.insert.mock.calls[0][0].w9_status).toBe("missing");
  expect(db.update).not.toHaveBeenCalled();
});

it("previews and imports optional form types including reordered headers", async () => {
  expect(previewCreators(csv)[0].creator?.tax_form_type).toBe("w9");
  expect(previewCreators(csv + ",")[0].creator?.tax_form_type).toBe("w9");
  expect(previewCreators(csv + ",none")[0].errors).toHaveLength(1);
  expect(previewCreators(csv + ",w8ben,extra")[0].errors).toHaveLength(1);
  const source = "tax_form_type," + columns.join(",") + "\nW-8BEN-E," + csv;
  expect((await importCreators(source))).toMatchObject({ ok: true, saved: [{ tax_form_type: "w8bene" }] });
  expect(payees.upsert.mock.calls[0][0][0]).toMatchObject({ tax_form_type: "w8bene" });
  expect(db.upsert.mock.calls[0][0][0]).not.toHaveProperty("tax_form_type");
});

it("refuses to verify a stale form after a different form was selected", async () => {
  payees.range.mockResolvedValue({ count: 1, data: [{ id, primary_handle: "@alex", tax_form_type: "w8ben" }] });
  expect((await toggleW9({ id, previousForm: "w9", nextForm: "w9", previous: "missing", next: "verified" })).ok).toBe(false);
  expect(db.update).not.toHaveBeenCalled();
  expect(payees.upsert).not.toHaveBeenCalled();
});

it("does not interrupt a verified creator when unrelated fields change", async () => {
  db.single.mockResolvedValueOnce({ data: { handle: "@alex", w9_status: "verified" } });
  payees.range.mockResolvedValue({ count: 1, data: [{ id, primary_handle: "@alex", tax_form_type: "w8ben" }] });
  const result = await save({ ...creator, id, display_name: "Alex Lee", w9_status: "verified", tax_form_type: "w8ben" });
  expect(result.ok).toBe(true);
  expect(db.update).toHaveBeenCalledTimes(1);
  expect(db.update.mock.calls[0][0].w9_status).toBe("verified");
});
