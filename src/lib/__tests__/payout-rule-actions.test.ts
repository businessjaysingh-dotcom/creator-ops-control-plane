import { randomUUID } from "node:crypto";
import { beforeEach, expect, it, vi } from "vitest";
import { loadCampaignPayoutRule, saveCampaignPayoutRule } from "@/app/app/payout-rule-actions";
import { validateRuleDraft } from "@/components/PayoutRuleFields";

vi.mock("../session", () => ({ workspace: async () => ({ db, orgId, user: { id: owner } }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const orgId = randomUUID(), owner = randomUUID(), campaignId = randomUUID();
const rule = { base_per_clip_cents: 3025, min_view_floor: 0, cpm_cap_cents: null,
  cpm_cents_per_1k: 29, payout_window_days: 14, milestones_json: [{ views: 1000, bonus_cents: 101 }] };
const table = () => ({
  select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn(),
  delete: vi.fn().mockReturnThis(), upsert: vi.fn(),
});
const campaigns = table(), rules = table();
const db = { from: (name: string) => name === "campaigns" ? campaigns : rules };

beforeEach(() => {
  vi.clearAllMocks();
  campaigns.maybeSingle.mockResolvedValue({ data: { id: campaignId } });
  rules.upsert.mockResolvedValue({ error: null });
});

it("converts exact user-entered dollars, defaults to campaign cents and distinguishes a blank cap from zero", () => {
  const draft = { floor: "0", cpm: "0.29", cap: "", days: "14", tiers: [{ id: 4, views: "1000", bonus: "1.01" }] };
  expect(validateRuleDraft(draft, "3025")).toEqual({ success: true, data: rule });
  expect(validateRuleDraft({ ...draft, base: "20.1", cap: "0.00" }, "3025"))
    .toEqual({ success: true, data: { ...rule, base_per_clip_cents: 2010, cpm_cap_cents: 0 } });
  for (const cpm of ["-1", "1.001", "1e3", "", "1,000.00"]) {
    expect(validateRuleDraft({ ...draft, cpm }, "3025").success).toBe(false);
  }
});

it("loads only this workspace’s rule and distinguishes an unavailable rule from flat rate", async () => {
  rules.maybeSingle.mockResolvedValueOnce({ data: rule }).mockResolvedValueOnce({ data: null })
    .mockResolvedValueOnce({ error: {} }).mockResolvedValueOnce({ data: { ...rule, payout_window_days: 0 } });
  expect(await loadCampaignPayoutRule(campaignId)).toEqual({ ok: true, rule });
  expect(rules.eq.mock.calls).toEqual([["org_id", orgId], ["campaign_id", campaignId]]);
  expect(await loadCampaignPayoutRule(campaignId)).toEqual({ ok: true, rule: null });
  expect((await loadCampaignPayoutRule(campaignId)).ok).toBe(false);
  expect((await loadCampaignPayoutRule(campaignId)).ok).toBe(false);
});

it("scopes a rule upsert to the owner’s campaign and supplies a fresh timestamp", async () => {
  expect((await saveCampaignPayoutRule({ campaignId, rule })).ok).toBe(true);
  expect(campaigns.eq.mock.calls).toEqual([["org_id", orgId], ["owner_user_id", owner], ["id", campaignId]]);
  expect(rules.upsert).toHaveBeenCalledWith({ ...rule, campaign_id: campaignId, org_id: orgId,
    updated_at: expect.stringMatching(/^\d{4}-\d\d-\d\dT/) }, { onConflict: "org_id,campaign_id" });
  rules.upsert.mockResolvedValueOnce({ error: { code: "42501" } });
  expect((await saveCampaignPayoutRule({ campaignId, rule })).ok).toBe(false);
});

it("deletes only the requested rule when switching to flat rate", async () => {
  expect((await saveCampaignPayoutRule({ campaignId, rule: null })).ok).toBe(true);
  expect(rules.delete).toHaveBeenCalledOnce();
  expect(rules.eq.mock.calls).toEqual([["org_id", orgId], ["campaign_id", campaignId]]);
  expect(rules.upsert).not.toHaveBeenCalled();
});

it("blocks invalid payloads, client-supplied scope, foreign writes and foreign deletes", async () => {
  for (const input of [{ campaignId }, { campaignId, rule: { ...rule, cpm_cap_cents: -1 } },
    { campaignId, rule, orgId }, { campaignId, rule: { ...rule, org_id: orgId } }]) {
    expect((await saveCampaignPayoutRule(input)).ok).toBe(false);
  }
  expect(campaigns.select).not.toHaveBeenCalled();
  campaigns.maybeSingle.mockResolvedValue({ data: null });
  for (const value of [rule, null]) expect((await saveCampaignPayoutRule({ campaignId, rule: value })).ok).toBe(false);
  expect(rules.delete).not.toHaveBeenCalled();
  expect(rules.upsert).not.toHaveBeenCalled();
});
