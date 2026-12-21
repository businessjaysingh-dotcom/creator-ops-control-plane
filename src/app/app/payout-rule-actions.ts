"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { payoutRuleSchema } from "@/lib/performance-payout";
import { workspace } from "@/lib/session";

const campaignId = z.string().uuid();
const change = z.object({ campaignId, rule: payoutRuleSchema.strict().nullable() }).strict();

export async function loadCampaignPayoutRule(id: string) {
  const { db, orgId } = await workspace();
  const failure = { ok: false } as const;
  if (!campaignId.safeParse(id).success) return failure;
  const { data, error } = await db.from("campaign_payout_rules")
    .select("base_per_clip_cents,min_view_floor,cpm_cents_per_1k,cpm_cap_cents,payout_window_days,milestones_json")
    .eq("org_id", orgId).eq("campaign_id", id).maybeSingle();
  if (error) return failure;
  const parsed = payoutRuleSchema.nullable().safeParse(data);
  return parsed.success ? { ok: true, rule: parsed.data } as const : failure;
}

export async function saveCampaignPayoutRule(input: unknown) {
  const { db, orgId, user } = await workspace();
  const parsed = change.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Check the performance payout rules." };
  const { campaignId: id, rule } = parsed.data;
  const { data, error } = await db.from("campaigns").select("id")
    .eq("org_id", orgId).eq("owner_user_id", user.id).eq("id", id).maybeSingle();
  if (error || !data) return { ok: false, message: "Couldn’t confirm this campaign. Refresh and try again." };

  const table = db.from("campaign_payout_rules");
  const result = rule === null
    ? await table.delete().eq("org_id", orgId).eq("campaign_id", id)
    : await table.upsert({
        org_id: orgId, campaign_id: id, ...rule, updated_at: new Date().toISOString(),
      }, { onConflict: "org_id,campaign_id" });
  if (result.error) return { ok: false, message: "Couldn’t save payout rules. Try again." };
  revalidatePath("/app", "layout");
  return { ok: true, message: rule ? "Performance rules saved." : "Flat rate restored." };
}
