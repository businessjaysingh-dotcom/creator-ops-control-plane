import EmptyStateCard from "./EmptyStateCard";
import { money } from "@/components/WorkspaceHeader";
import { workspace } from "@/lib/session";
import { updateCampaign } from "../actions";

export default async function ClientsView({
  edit = false,
}: {
  edit?: boolean;
}) {
  const { db, orgId } = await workspace();
  const start = new Date();
  start.setUTCDate(1);
  start.setUTCHours(0, 0, 0, 0);

  const clients = await db
    .from("campaigns")
    .select("*")
    .eq("org_id", orgId)
    .throwOnError();

  if (!clients.data.length) {
    if (edit) {
      return (
        <div className="cr-card bg-[var(--surface)] p-5 text-[13px] text-[var(--text-2)]">
          No client campaigns configured yet. Once a campaign is created, its monthly retainer, base
          rate, and streak bonus rules can be edited here.
        </div>
      );
    }
    return (
      <EmptyStateCard
        title="No client campaigns yet"
        description="Add a client campaign to track monthly retainer vs. creator ledger spend, or load a starter sample workspace to explore margins."
        primaryHref="/app?view=roster"
        primaryLabel="Add a campaign"
      />
    );
  }

  const costs = edit ? { count: 0, data: [] } : await db
    .from("ledger_entries")
    .select("amount_cents,video_submissions(campaign_id)", { count: "exact" })
    .eq("org_id", orgId)
    .gte("created_at", start.toISOString())
    .throwOnError();

  if (costs.count !== costs.data.length) {
    return (
      <div className="rounded-xl border border-[var(--border)] bg-[var(--warning-soft)] p-5 text-[13px] text-[var(--text-2)]">
        Incomplete ledger query returned. Client margins are temporarily unavailable.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {clients.data.map((c) => {
        const cost = costs.data.reduce<number>(
          (sum, l) =>
            sum +
            ((Array.isArray(l.video_submissions)
              ? l.video_submissions[0]
              : l.video_submissions
            )?.campaign_id === c.id
              ? l.amount_cents
              : 0),
          0,
        );
        const remaining = c.monthly_retainer_cents - cost;
        const marginPct =
          c.monthly_retainer_cents > 0
            ? ((remaining / c.monthly_retainer_cents) * 100).toFixed(1)
            : "0.0";

        return (
          <article key={c.id} className="cr-card min-h-14 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[15px] font-semibold text-[var(--text)]">{c.client_name}</h3>
              {!edit && (
                <span className={`font-mono text-sm tabular-nums ${remaining < 0 ? "text-[var(--danger)]" : "text-[var(--text)]"}`}>
                  {marginPct}% margin
                </span>
              )}
            </div>

            {edit ? (
              <form
                action={updateCampaign}
                className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-4 sm:items-end"
              >
                <input type="hidden" name="id" value={c.id} />
                <label className="block">
                  <span className="block font-mono text-xs text-[var(--text-muted)]">
                    Monthly retainer (cents)
                  </span>
                  <input
                    required
                    type="number"
                    min="0"
                    name="retainer"
                    defaultValue={c.monthly_retainer_cents}
                    className="cr-input mt-1 block w-full font-mono tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="block font-mono text-xs text-[var(--text-muted)]">
                    Base clip rate (cents)
                  </span>
                  <input
                    required
                    type="number"
                    min="0"
                    name="base"
                    defaultValue={c.base_rate_cents}
                    className="cr-input mt-1 block w-full font-mono tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="block font-mono text-xs text-[var(--text-muted)]">
                    Streak bonus (cents)
                  </span>
                  <input
                    required
                    type="number"
                    min="0"
                    name="bonus"
                    defaultValue={c.streak_bonus_cents}
                    className="cr-input mt-1 block w-full font-mono tabular-nums"
                  />
                </label>
                <button
                  type="submit"
                  className="cr-btn text-sm"
                >
                  Save rates
                </button>
              </form>
            ) : (
              <div className="mt-3.5 grid grid-cols-1 gap-3 border-t border-[var(--border)] pt-3.5 sm:grid-cols-3">
                <div>
                  <div className="font-mono text-xs text-[var(--text-muted)]">Monthly retainer</div>
                  <div className="mt-0.5 font-mono text-[16px] font-semibold tabular-nums text-[var(--text)]">
                    {money(c.monthly_retainer_cents)}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-xs text-[var(--text-muted)]">
                    Linked ledger costs (since {start.toISOString().slice(0, 10)} UTC)
                  </div>
                  <div className="mt-0.5 font-mono text-[16px] font-semibold tabular-nums text-[var(--text-2)]">
                    {money(cost)}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-xs text-[var(--text-muted)]">
                    Remaining this month
                  </div>
                  <div className={`mt-1 font-mono tabular-nums ${remaining < 0 ? "text-[var(--danger)]" : "text-[var(--text)]"}`}>
                    {money(remaining)}
                  </div>
                </div>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
