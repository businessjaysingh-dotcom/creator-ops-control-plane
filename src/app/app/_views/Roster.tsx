import CopyIntakeLinkBar from "@/components/CopyIntakeLinkBar";
import RecordEditor from "@/components/RecordEditor";
import { workspace } from "@/lib/session";
import { intakePath } from "@/lib/intake";

export default async function Roster() {
  const { db, orgId } = await workspace();
  const [creators, campaigns] = await Promise.all([
    db
      .from("creators")
      .select("id,display_name,handle,email,w9_status,payout_rail")
      .eq("org_id", orgId)
      .order("display_name"),
    db
      .from("campaigns")
      .select(
        "id,client_name,monthly_retainer_cents,base_rate_cents,streak_bonus_cents",
      )
      .eq("org_id", orgId)
      .order("client_name"),
  ]);

  const path = intakePath(orgId);
  const creatorList = creators.data ?? [];
  const campaignList = campaigns.data ?? [];

  return (
    <div className="space-y-6">
      {/* Copyable Agency Submit Link */}
      <CopyIntakeLinkBar intakePath={path} />

      {/* Client Campaigns */}
      <section
        id="campaigns"
        className="cr-card overflow-clip scroll-mt-32"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-5 py-3.5">
          <div>
            <h2 className="text-[14px] font-semibold text-[var(--text)]">
              Client campaigns &amp; payout rates
            </h2>
            <p className="text-[12px] text-[var(--text-2)]">
              Retainer budgets and per-clip rates used for weekly payouts and margin tracking.
            </p>
          </div>
          <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 font-mono text-xs tabular-nums font-semibold text-[var(--text-2)]">
            {campaignList.length} campaign{campaignList.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="p-4">
          <RecordEditor kind="campaign" />
        </div>

        {campaigns.error ? (
          <p
            role="alert"
            className="border-t border-[var(--border)] px-5 py-4 text-[13px] font-medium text-[var(--danger)]"
          >
            Could not load campaigns right now.
          </p>
        ) : campaignList.length > 0 ? (
          <div>
            {campaignList.map((row) => (
              <RecordEditor key={row.id} kind="campaign" record={row} />
            ))}
          </div>
        ) : (
          <div className="border-t border-[var(--border)] px-5 py-6 text-center text-[13px] text-[var(--text-2)]">
            No client campaigns yet. Click{" "}
            <strong className="text-[var(--text)]">+ Add campaign</strong> above to set your first
            retainer and clip rate.
          </div>
        )}
      </section>

      {/* Creators */}
      <section
        id="creators"
        className="cr-card overflow-clip scroll-mt-32"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-5 py-3.5">
          <div>
            <h2 className="text-[14px] font-semibold text-[var(--text)]">
              Creator roster &amp; portal access
            </h2>
            <p className="text-[12px] text-[var(--text-2)]">
              Link drafts to creators here and control which confirmed email unlocks{" "}
              <code className="font-mono">/portal</code>.
            </p>
          </div>
          <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 font-mono text-xs tabular-nums font-semibold text-[var(--text-2)]">
            {creatorList.length} creator{creatorList.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="p-4">
          <RecordEditor kind="creator" />
        </div>

        {creators.error ? (
          <p
            role="alert"
            className="border-t border-[var(--border)] px-5 py-4 text-[13px] font-medium text-[var(--danger)]"
          >
            Could not load creators right now.
          </p>
        ) : creatorList.length > 0 ? (
          <div>
            {creatorList.map((row) => (
              <RecordEditor key={row.id} kind="creator" record={row} />
            ))}
          </div>
        ) : (
          <div className="border-t border-[var(--border)] px-5 py-6 text-center text-[13px] text-[var(--text-2)]">
            No creators in your roster yet. Click{" "}
            <strong className="text-[var(--text)]">+ Add creator</strong> above so you can assign
            submitted drafts.
          </div>
        )}
      </section>
    </div>
  );
}
