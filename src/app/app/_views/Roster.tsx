import Link from "next/link";
import IntegrationMark from "@/components/IntegrationMark";
import CopyIntakeLinkBar from "@/components/CopyIntakeLinkBar";
import { workspace } from "@/lib/session";
import { intakePath } from "@/lib/intake";
import { orgConnections } from "@/lib/org-connections";
import { readPages } from "@/lib/read-pages";
import { rosterRows, rosterState, weekStart, type RosterQuery } from "@/lib/roster";
import { rosterProfiles } from "./roster-profiles";
import RosterWorkspace from "./RosterWorkspace";

export default async function Roster(query: RosterQuery = {}) {
  const context = await workspace();
  const { db, orgId } = context;
  const initial = rosterState(query);
  const now = new Date();
  const results = await Promise.all([
    rosterProfiles(context),
    readPages((a, b) => db.from("video_submissions")
      .select("creator_id,campaign_id,qa_status,submitted_at,reviewed_at,live_post_url,analytics_proof_url", { count: "exact" })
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
      <RosterWorkspace key={JSON.stringify(initial)} initial={initial} creators={rosterRows(creators, clips, ledger, campaigns, now)} campaigns={campaigns} />
    </div>
  );
}
