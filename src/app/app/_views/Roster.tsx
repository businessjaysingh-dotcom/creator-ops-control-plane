import Link from "next/link";
import CopyIntakeLinkBar from "@/components/CopyIntakeLinkBar";
import { workspace } from "@/lib/session";
import { intakePath } from "@/lib/intake";
import { orgConnections } from "@/lib/org-connections";
import { readPages } from "@/lib/read-pages";
import { rosterRows, type Creator, type Campaign } from "@/lib/roster";
import RosterWorkspace from "./RosterWorkspace";

export default async function Roster() {
  const { db, orgId } = await workspace();
  const monday = new Date();
  monday.setUTCHours(0, 0, 0, 0);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const start = monday.toISOString();
  const end = new Date(monday.getTime() + 7 * 86400000).toISOString();
  const weekly = (status: "approved" | "pending_qa", field: "submitted_at" | "reviewed_at") =>
    readPages((a, b) => db.from("video_submissions")
      .select("creator_id,qa_status", { count: "exact" }).eq("org_id", orgId)
      .eq("qa_status", status).gte(field, start).lt(field, end).order("id").range(a, b));

  const results = await Promise.all([
    readPages<Creator>((a, b) => db.from("creators")
      .select("id,display_name,handle,email,w9_status,payout_rail", { count: "exact" })
      .eq("org_id", orgId).order("display_name").order("id").range(a, b)),
    readPages<Campaign>((a, b) => db.from("campaigns")
      .select("id,client_name,monthly_retainer_cents,base_rate_cents,streak_bonus_cents", { count: "exact" })
      .eq("org_id", orgId).order("client_name").order("id").range(a, b)),
    weekly("approved", "reviewed_at"), weekly("pending_qa", "submitted_at"),
    readPages((a, b) => db.from("ledger_entries")
      .select("creator_id,amount_cents,status", { count: "exact" })
      .eq("org_id", orgId).neq("status", "paid").order("id").range(a, b)),
    orgConnections(),
  ]).catch(() => null);
  if (!results) return <p role="alert" className="cr-card p-5">The roster could not be loaded in full. Refresh to try again.</p>;
  const [creators, campaigns, approved, pending, ledger, tools] = results;
  return (
    <div className="space-y-4">
      <div className="cr-card flex flex-wrap items-center justify-between gap-2 px-4 py-2">
        <CopyIntakeLinkBar intakePath={intakePath(orgId)} compact />
        <Link href="/app?view=connections" className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[var(--text-2)]">Connected tools</span>
          {tools.summaries.map(({ provider, connected }) => (
            <span key={provider} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-control)] px-2 py-1">
              <span className={connected ? "size-2 rounded-full bg-[#7B8CFF]" : "size-2 rounded-full border border-[var(--text-muted)]"} />
              <span className="capitalize">{provider}</span>
              <span className="text-[var(--text-2)]">{connected ? "On" : tools.available ? "Off" : "Unavailable"}</span>
            </span>
          ))}
        </Link>
      </div>
      <RosterWorkspace creators={rosterRows(creators, [...approved, ...pending], ledger)} campaigns={campaigns} />
    </div>
  );
}
