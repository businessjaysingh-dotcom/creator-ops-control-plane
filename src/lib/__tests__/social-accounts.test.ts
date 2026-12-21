import { randomUUID } from "node:crypto";
import { beforeEach, expect, it, vi } from "vitest";
import { addCreatorHandle, removeCreatorHandle } from "@/app/app/social-account-actions";
import { isStalled, normalizeHandle, showStall, socialPlatform, summarizeHandles } from "../social-accounts";

vi.mock("../session", () => ({ workspace: async () => ({ db, orgId, user: { id: owner } }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const orgId = randomUUID(), owner = randomUUID(), creatorId = randomUUID(), accountId = randomUUID();
const creator = { id: creatorId, handle: "@kai", display_name: "Kai Lee", payout_rail: "wise", w9_status: "pending" };
const input = { creatorId, platform: "tiktok" as const, handle: " @Studio_Kai " };
const account = { id: accountId, creator_id: creatorId };
const table = () => ({
  select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
  is: vi.fn().mockReturnThis(), ilike: vi.fn().mockReturnThis(), update: vi.fn().mockReturnThis(),
  delete: vi.fn().mockReturnThis(), insert: vi.fn(), range: vi.fn(), maybeSingle: vi.fn(),
});
const creators = table(), legal_payees = table(), social_accounts = table();
const tables = { creators, legal_payees, social_accounts };
const db = { from: (name: keyof typeof tables) => tables[name] };

beforeEach(() => {
  vi.clearAllMocks();
  creators.maybeSingle.mockResolvedValue({ data: creator });
  legal_payees.range.mockResolvedValue({ data: [], count: 0 });
  legal_payees.insert.mockResolvedValue({ error: null });
  social_accounts.maybeSingle.mockResolvedValue({ data: null });
  social_accounts.insert.mockResolvedValue({ error: null });
});

it("normalizes handles and accepts only profile links on the selected platform", () => {
  expect(normalizeHandle("tiktok", "  @Kai.Studio  ")).toBe("kai.studio");
  expect(normalizeHandle("youtube", "https://www.youtube.com/@Kai-Studio")).toBe("kai-studio");
  expect(normalizeHandle("instagram", "https://instagram.com/Kai_Lee/?ref=profile")).toBe("kai_lee");
  expect(normalizeHandle("tiktok", "www.tiktok.com/@Kai")).toBe("kai");
  for (const bad of ["", "@", "kai lee", "@@kai", "a\nb", "https://instagram.com/kai",
    "https://tiktok.com.example.org/@kai", "https://tiktok.com/@kai/video/1", "https://tiktok.com/@kai%20lee"])
    expect(normalizeHandle("tiktok", bad)).toBeNull();
  expect(socialPlatform.safeParse("facebook").success).toBe(false);
});

it("counts only attached accounts and honors the stored stall flag within the inclusive range", () => {
  expect([null, -1, 0, 200, 201].map(isStalled)).toEqual([false, false, true, true, false]);
  expect(showStall({ last_post_views: 200, stall_flagged: false })).toBe(false);
  expect(showStall({ last_post_views: null, stall_flagged: true })).toBe(false);
  const row = { creator_id: creatorId, last_post_views: 0, stall_flagged: true };
  expect(summarizeHandles([row, { ...row, last_post_views: 201 }, { ...row, creator_id: null }]))
    .toEqual({ [creatorId]: { count: 2, stalled: true } });
});

it("creates the shared-ID payee when missing, with no stall or health writes", async () => {
  expect((await addCreatorHandle(input)).ok).toBe(true);
  expect(legal_payees.insert).toHaveBeenCalledWith({
    id: creatorId, org_id: orgId, primary_handle: "@kai", legal_name: "Kai Lee",
    tax_form_type: "w9", tax_form_status: "pending", payout_rail: "wise",
  });
  expect(social_accounts.insert).toHaveBeenCalledWith({
    org_id: orgId, creator_id: creatorId, legal_payee_id: creatorId,
    account_owner: "creator", platform: "tiktok", handle: "studio_kai",
  });
  expect(social_accounts.ilike.mock.calls).toEqual([["handle", "studio\\_kai"], ["handle", "@studio\\_kai"]]);
});

it("reuses a legacy payee and claims an unlinked @handle only while it is still unlinked", async () => {
  const legacy = randomUUID();
  legal_payees.range.mockResolvedValue({ data: [{ id: legacy, primary_handle: "@kai" }], count: 1 });
  social_accounts.maybeSingle.mockResolvedValueOnce({ data: null })
    .mockResolvedValueOnce({ data: { id: accountId, creator_id: null } })
    .mockResolvedValueOnce({ data: { id: accountId } });
  expect((await addCreatorHandle(input)).ok).toBe(true);
  expect(legal_payees.insert).not.toHaveBeenCalled();
  expect(social_accounts.insert).not.toHaveBeenCalled();
  expect(social_accounts.update).toHaveBeenCalledWith({
    creator_id: creatorId, legal_payee_id: legacy, account_owner: "creator",
  });
  expect(social_accounts.eq.mock.calls.slice(-2)).toEqual([["org_id", orgId], ["id", accountId]]);
  expect(social_accounts.is).toHaveBeenCalledWith("creator_id", null);
});

it.each([
  [creatorId, "That handle is already linked to this creator."],
  [randomUUID(), "That handle is already linked to another creator."],
])("rejects a duplicate assigned to %s without changing either record", async (id, message) => {
  social_accounts.maybeSingle.mockResolvedValueOnce({ data: { ...account, creator_id: id } });
  expect(await addCreatorHandle(input)).toEqual({ ok: false, message });
  expect(legal_payees.insert).not.toHaveBeenCalled();
  expect(social_accounts.insert).not.toHaveBeenCalled();
  expect(social_accounts.update).not.toHaveBeenCalled();
});

it("rejects another organization's creator before account or payee access", async () => {
  creators.maybeSingle.mockResolvedValueOnce({ data: null });
  expect((await addCreatorHandle(input)).ok).toBe(false);
  expect(creators.eq.mock.calls).toEqual([["org_id", orgId], ["owner_user_id", owner], ["id", creatorId]]);
  expect(legal_payees.select).not.toHaveBeenCalled();
  expect(social_accounts.select).not.toHaveBeenCalled();
});

it("deletes an unused handle only within the workspace and its original assignment", async () => {
  social_accounts.maybeSingle.mockResolvedValue({ data: account });
  expect((await removeCreatorHandle({ accountId })).ok).toBe(true);
  expect(social_accounts.delete).toHaveBeenCalledOnce();
  expect(social_accounts.eq.mock.calls.slice(-3)).toEqual([["org_id", orgId], ["id", accountId], ["creator_id", creatorId]]);
  expect(social_accounts.update).not.toHaveBeenCalled();
});

it("unlinks instead of deleting when the live post foreign key restricts deletion", async () => {
  social_accounts.maybeSingle.mockResolvedValueOnce({ data: account })
    .mockResolvedValueOnce({ error: { code: "23503" } }).mockResolvedValueOnce({ data: account });
  expect(await removeCreatorHandle({ accountId })).toEqual({ ok: true, message: "Unlinked. Past posts keep this handle." });
  expect(social_accounts.update).toHaveBeenCalledWith({ creator_id: null });
  expect(social_accounts.eq.mock.calls.slice(-3)).toEqual([["org_id", orgId], ["id", accountId], ["creator_id", creatorId]]);
});

it("never unlinks on permission failures or removes an unassigned account", async () => {
  social_accounts.maybeSingle.mockResolvedValueOnce({ data: { creator_id: null } });
  expect((await removeCreatorHandle({ accountId })).ok).toBe(false);
  expect(social_accounts.delete).not.toHaveBeenCalled();
  social_accounts.maybeSingle.mockResolvedValueOnce({ data: account })
    .mockResolvedValueOnce({ error: { code: "42501" } });
  expect((await removeCreatorHandle({ accountId })).ok).toBe(false);
  expect(social_accounts.update).not.toHaveBeenCalled();
});
