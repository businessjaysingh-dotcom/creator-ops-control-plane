import { beforeEach, describe, it, expect, vi } from "vitest";
import { saveRecord } from "@/app/app/roster-actions";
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
const db = {
  from: vi.fn().mockReturnThis(),
  insert: vi.fn().mockReturnThis(),
  update: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  select: vi.fn().mockReturnThis(),
  single: vi.fn(),
};
beforeEach(() => {
  vi.clearAllMocks();
  workspace.mockResolvedValue({ db, user: { id: "owner" }, orgId: "agency" });
  db.single.mockResolvedValue({ data: { id } });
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
      expect(db.eq.mock.calls).toEqual([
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
    { ...campaign, base_rate_cents: "2.2" },
    { ...campaign, streak_bonus_cents: "-1" },
    { ...creator, id: "bad" },
  ])("rejects invalid fields before persistence", async (fields) => {
    expect((await save(fields)).ok).toBe(false);
    expect(db.from).not.toHaveBeenCalled();
  });
});
