import { campaignAgency } from "@/lib/intake";
import type { workspace } from "@/lib/session";
import { payeeForms } from "@/lib/payee-forms";
import { readPages } from "@/lib/read-pages";
import { missingTargetColumns, type Creator, type Campaign } from "@/lib/roster";

export async function rosterProfiles({ db, orgId }: Awaited<ReturnType<typeof workspace>>, creatorId?: string) {
  const profiles = (targets: boolean) => Promise.all([
    readPages<Creator>((a, b) => {
      const table = db.from("creators");
      const query = targets
        ? table.select("id,display_name,handle,email,w9_status,payout_rail,weekly_clip_target,default_campaign_id", { count: "exact" })
        : table.select("id,display_name,handle,email,w9_status,payout_rail", { count: "exact" });
      if (creatorId) query.eq("id", creatorId);
      return query.eq("org_id", orgId).order("display_name").order("id").range(a, b);
    }),
    readPages<Campaign>((a, b) => {
      const table = db.from("campaigns");
      const query = targets
        ? table.select("id,client_name,brief_rules_json,monthly_retainer_cents,base_rate_cents,streak_bonus_cents,weekly_clip_target", { count: "exact" })
        : table.select("id,client_name,brief_rules_json,monthly_retainer_cents,base_rate_cents,streak_bonus_cents", { count: "exact" });
      return query.eq("org_id", orgId).order("client_name").order("id").range(a, b);
    }),
  ]);
  const load = profiles(true).catch(async error => {
    if (!missingTargetColumns(error.cause)) throw error;
    const [creators, campaigns] = await profiles(false);
    return [
      creators.map(row => ({ ...row, weekly_clip_target: null, default_campaign_id: null })),
      campaigns.map(row => ({ ...row, weekly_clip_target: 0 })),
    ] as const;
  });
  const [[creators, campaigns], forms] = await Promise.all([load, payeeForms({ db, orgId })]);
  return [creators.map(c => ({ ...c, tax_form_type: forms.type(c) })),
    campaigns.map(c => ({ ...c, agencyToken: campaignAgency(orgId, c.client_name) }))] as const;
}
