import { intakePath, onboardPath } from "@/lib/intake";
import { workspace } from "@/lib/session";
import { summarizeHandles } from "@/lib/social-accounts";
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
    readPages((a, b) => db.from("social_accounts")
      .select("creator_id,last_post_views,stall_flagged", { count: "exact" })
      .eq("org_id", orgId).not("creator_id", "is", null).order("id").range(a, b))
      .then(summarizeHandles).catch(() => null),
    readPages((a, b) => db.from("video_submissions")
      .select("creator_id,campaign_id,qa_status,submitted_at,reviewed_at,live_post_url,analytics_proof_url", { count: "exact" })
      .eq("org_id", orgId).gte("submitted_at", weekStart(now).toISOString()).lte("submitted_at", now.toISOString())
      .order("submitted_at", { ascending: false }).order("id").range(a, b)),
    readPages((a, b) => db.from("ledger_entries")
      .select("creator_id,amount_cents,status", { count: "exact" })
      .eq("org_id", orgId).neq("status", "paid").order("id").range(a, b)),
  ]).catch(() => null);
  if (!results) return <p role="alert" className="cr-card p-5">The roster could not be loaded in full. Refresh to try again.</p>;
  const [[creators, campaigns], handles, clips, ledger] = results;
  return (
    <div className="roster">
      {handles === null && <p role="alert" className="mb-3 text-sm text-[var(--text-2)]">Handle counts couldn’t load. Refresh to try again.</p>}
      <RosterWorkspace handles={handles} submitPath={intakePath(orgId)} onboarding={onboardPath(orgId)} key={JSON.stringify(initial)} initial={initial} creators={rosterRows(creators, clips, ledger, campaigns, now)} campaigns={campaigns} />
    </div>
  );
}
