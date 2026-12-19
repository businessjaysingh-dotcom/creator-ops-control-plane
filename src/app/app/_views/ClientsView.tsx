import { money } from "@/components/WorkspaceHeader";
import PostStatus from "@/components/PostStatus";
import { parseBrief } from "@/lib/brief";
import { approvalWeek, reportPath, serializeReport, weeklyApprovals, weekLabel } from "@/lib/client-report";
import { readPages } from "@/lib/read-pages";
import { missingTargetColumns, type Campaign } from "@/lib/roster";
import { workspace } from "@/lib/session";
import ClientActions from "./ClientActions";
import EmptyStateCard from "./EmptyStateCard";

export default async function ClientsView() {
  const { db, orgId } = await workspace();
  const now = new Date();
  const weekStart = approvalWeek(now);
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  const campaigns = (targets: boolean) => readPages<Campaign>((from, to) => {
    const fields = "id,client_name,brief_rules_json,monthly_retainer_cents,base_rate_cents,streak_bonus_cents";
    const query = targets
      ? db.from("campaigns").select(`${fields},weekly_clip_target`, { count: "exact" })
      : db.from("campaigns").select(fields, { count: "exact" });
    return query.eq("org_id", orgId).order("client_name").order("id").range(from, to);
  });
  const result = await Promise.all([
    campaigns(true).catch(error => {
      if (!missingTargetColumns(error.cause)) throw error;
      return campaigns(false);
    }),
    weeklyApprovals(db, orgId, weekStart),
    readPages((from, to) => db.from("ledger_entries")
      .select("amount_cents,video_submissions(campaign_id)", { count: "exact" })
      .eq("org_id", orgId).gte("created_at", month.toISOString()).order("id").range(from, to)),
  ]).catch(() => null);
  if (!result) return <p className="cr-card p-5" role="alert">Couldn’t load all campaign activity. Refresh to try again.</p>;
  const [clients, approvals, costs] = result;
  if (!clients.length) {
    return <EmptyStateCard title="No client campaigns yet"
      description="Add a campaign to share a brief and track approved clips."
      primaryHref="/app?view=roster#campaigns" primaryLabel="Add a campaign" />;
  }

  const spend = new Map<string, number>();
  for (const entry of costs) {
    const linked = entry.video_submissions;
    const id = (Array.isArray(linked) ? linked[0] : linked)?.campaign_id;
    if (id) spend.set(id, (spend.get(id) ?? 0) + entry.amount_cents);
  }

  return (
    <div className="space-y-4 [overflow-wrap:anywhere]">
      <p className="text-sm text-[var(--text-2)]">{weekLabel(weekStart)} · Monday to Sunday UTC · Posted counts reflect saved links for this week’s approvals.</p>
      {clients.map(client => {
        const scope = { orgId, campaignId: client.id, weekStart };
        const clips = serializeReport(scope, approvals);
        const posted = clips.filter(clip => clip.post).length;
        const brief = parseBrief(client.brief_rules_json);
        const cost = spend.get(client.id) ?? 0;
        const remaining = client.monthly_retainer_cents - cost;
        return (
          <article key={client.id} className="cr-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 translate="no" className="text-lg font-semibold tracking-tight">{client.client_name}</h2>
                <p className="mt-1 text-sm tabular-nums text-[var(--text-2)]">
                  {clips.length} approved · {posted} posted this week
                  {!!client.weekly_clip_target && <span> · Weekly goal {client.weekly_clip_target}</span>}
                </p>
              </div>
              <ClientActions campaign={client} path={reportPath(scope)} />
            </div>
            <p className="mt-3 line-clamp-2 max-w-[70ch] text-sm text-[var(--text-2)]">
              <span className="mr-2 font-medium text-[var(--text)]">Brief</span>
              {brief.summary || brief.hook || brief.keyPoints || (brief.avoid && "Avoid " + brief.avoid) || "No brief yet"}
            </p>
            {!!clips.length && (
              <ul className="mt-4 divide-y divide-[var(--border)] border-t border-[var(--border)] text-sm">
                {clips.map(clip => (
                  <li key={clip.id} className="flex min-h-12 items-center justify-between gap-3">
                    <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 py-2">
                      <span>{clip.title}</span>
                      <span translate="no" className="text-[var(--text-muted)]">{clip.handle}</span>
                    </div>
                    <div className="shrink-0"><PostStatus href={clip.post} title={clip.handle ?? clip.title} /></div>
                  </li>
                ))}
              </ul>
            )}
            <footer className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-[var(--border)] pt-3 text-xs tabular-nums text-[var(--text-muted)]">
              <span>Monthly retainer {money(client.monthly_retainer_cents)}</span>
              <span>Linked creator pay this month {money(cost)}</span>
              <span className={remaining < 0 ? "text-[var(--danger)]" : undefined}>Remaining {money(remaining)}</span>
            </footer>
          </article>
        );
      })}
    </div>
  );
}
