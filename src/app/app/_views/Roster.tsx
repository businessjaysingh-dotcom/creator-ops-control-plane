import Link from "next/link";
import IntegrationMark from "@/components/IntegrationMark";
import CopyIntakeLinkBar from "@/components/CopyIntakeLinkBar";
import { workspace } from "@/lib/session";
import { intakePath } from "@/lib/intake";
import { orgConnections } from "@/lib/org-connections";
import { readPages } from "@/lib/read-pages";
import { missingTargetColumns, rosterRows, weekStart, type Creator, type Campaign } from "@/lib/roster";
import RosterWorkspace from "./RosterWorkspace";

export default async function Roster() {
  const { db, orgId } = await workspace();
  const now = new Date();
  const profiles = (targets: boolean) => Promise.all([
    readPages<Creator>((a, b) => {
      const table = db.from("creators");
      const query = targets
        ? table.select("id,display_name,handle,email,w9_status,payout_rail,weekly_clip_target,default_campaign_id", { count: "exact" })
        : table.select("id,display_name,handle,email,w9_status,payout_rail", { count: "exact" });
      return query.eq("org_id", orgId).order("display_name").order("id").range(a, b);
    }),
    readPages<Campaign>((a, b) => {
      const table = db.from("campaigns");
      const query = targets
        ? table.select("id,client_name,monthly_retainer_cents,base_rate_cents,streak_bonus_cents,weekly_clip_target", { count: "exact" })
        : table.select("id,client_name,monthly_retainer_cents,base_rate_cents,streak_bonus_cents", { count: "exact" });
      return query.eq("org_id", orgId).order("client_name").order("id").range(a, b);
    }),
  ]);
  const results = await Promise.all([
    profiles(true).catch(async error => {
      if (!missingTargetColumns(error.cause)) throw error;
      const [creators, campaigns] = await profiles(false);
      return [
        creators.map(row => ({ ...row, weekly_clip_target: null, default_campaign_id: null })),
        campaigns.map(row => ({ ...row, weekly_clip_target: 0 })),
      ] as const;
    }),
    readPages((a, b) => db.from("video_submissions")
      .select("creator_id,campaign_id,qa_status,submitted_at,reviewed_at,live_post_url", { count: "exact" })
      .eq("org_id", orgId).gte("submitted_at", weekStart(now).toISOString()).lte("submitted_at", now.toISOString())
      .order("submitted_at", { ascending: false }).order("id").range(a, b)),
    readPages((a, b) => db.from("ledger_entries")
      .select("creator_id,amount_cents,status", { count: "exact" })
      .eq("org_id", orgId).neq("status", "paid").order("id").range(a, b)),
    orgConnections(),
  ]).catch(() => null);
  if (!results) return <p role="alert" className="cr-card p-5">The roster could not be loaded in full. Refresh to try again.</p>;
  const [[creators, campaigns], clips, ledger, tools] = results;
  return (
    <div className="roster">
      <div className="roster-tools">
        <Link href="/app?view=connections" className="roster-integrations">
          <span>Connected tools</span>
          {tools.summaries.map(({ provider, connected }) => (
            <span key={provider} data-connected={connected}>
              <IntegrationMark name={provider} />
              <span className="capitalize">{provider}</span>
              <span className="text-[var(--text-muted)]">{connected ? "On" : tools.available ? "Off" : "Unavailable"}</span>
            </span>
          ))}
        </Link>
        <CopyIntakeLinkBar intakePath={intakePath(orgId)} compact />
      </div>
      <RosterWorkspace creators={rosterRows(creators, clips, ledger, campaigns, now)} campaigns={campaigns} />
    </div>
  );
}
