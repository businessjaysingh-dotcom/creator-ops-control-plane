import BatchClose from "@/components/BatchClose";
import OperatorAction from "@/components/OperatorAction";
import Link from "next/link";
import EmptyStateCard from "./EmptyStateCard";
import { Check } from "lucide-react";
import { readPages } from "@/lib/read-pages";
import { payoutPreflight, type PreflightItem } from "@/lib/payout-preflight";
import { money } from "@/components/WorkspaceHeader";
import { workspace } from "@/lib/session";
import { weeklyAudit } from "@/lib/audit";

function FridayPreflight({ items, saved, hasEarnings }: {
  items: PreflightItem[]; saved: boolean; hasEarnings: boolean;
}) {
  return (
    <section className="cr-card px-4 sm:px-5" aria-labelledby="preflight">
      <h2 id="preflight" className="py-4 text-base font-semibold">Friday preflight</h2>
      {items.length === 0 ? (
        <div className="flex items-start gap-2 border-t border-[var(--border)] py-4 text-sm">
          <Check size={18} aria-hidden className="mt-0.5 shrink-0 text-[var(--success)]" />
          <div>
            <p className="font-medium">Nothing to fix</p>
            <p className="mt-1 text-[var(--text-2)]">{saved ? "This week’s batch is already saved." :
              hasEarnings ? "Ready to save this week's draft batch." : "No approved earnings this week."}</p>
          </div>
        </div>
      ) : (
        <ul className="text-sm tabular-nums">
          {items.map(item => (
            <li key={item.title + item.href}
              className="grid items-center gap-x-6 border-t border-[var(--border)] pt-4 pb-1 sm:grid-cols-[1fr_auto] sm:py-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-medium">{item.title}</h3>
                  <span className={item.badge === "Held" ? "cr-pill-held" :
                    "rounded-full bg-[var(--surface-2)] px-2.5 py-1 text-xs " +
                    (item.badge === "Blocking" ? "font-semibold" : "text-[var(--text-2)]")}>{item.badge}</span>
                </div>
                <p className="mt-1 max-w-[70ch] text-[13px] text-[var(--text-2)]">{item.reason}</p>
              </div>
              <Link href={item.href} className="inline-flex min-h-11 items-center justify-self-start font-medium underline underline-offset-4 pointer-fine:hover:no-underline">
                {item.action}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function PayoutsView() {
  const { db, orgId } = await workspace();
  const [audit, data, ledger] = await Promise.all([
    weeklyAudit(),
    readPages((a, b) => db.from("payout_batches")
      .select("id,org_id,period_label,status,posting_lines,ready_cents,held_cents,total_cents,approved_at", { count: "exact" })
      .eq("org_id", orgId).order("created_at", { ascending: false }).order("id").range(a, b)),
    readPages((a, b) => db.from("ledger_entries")
      .select("org_id,batch_id,creator_id,submission_id,amount_cents", { count: "exact" })
      .eq("org_id", orgId).order("id").range(a, b)),
  ]);
  const { summary, unlinked } = audit;
  const items = payoutPreflight(orgId, audit, data, ledger);
  const saved = data.some(b => b.period_label === summary.periodLabel);
  const preflight = <FridayPreflight items={items} saved={saved} hasEarnings={summary.totalBatchCents > 0} />;
  const totalHeld = summary.taxHeldCents + summary.fraudHeldCents;
  const hasAnyPayoutData =
    summary.creatorCount > 0 || unlinked > 0 || data.length > 0;

  if (!hasAnyPayoutData) {
    return (
      <div className="space-y-5">
        {preflight}
        <EmptyStateCard
          title="No approved clips ready for Friday payout"
          description="Approve clips and link them to a creator and campaign in Daily QA to see weekly totals."
          primaryHref="/app?view=qa"
          primaryLabel="Open Daily QA"
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* KPI summary strip */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="cr-card p-5">
          <div className="font-mono text-xs text-[var(--text-muted)]">Ready total</div>
          <div className="mt-1 font-mono text-[28px] tabular-nums">
            {money(summary.verifiedReadyCents)}
          </div>
          <div className="mt-1 text-[12px] text-[var(--text-2)]">
            {summary.approvedVideoCount} linked {summary.approvedVideoCount === 1 ? "approval" : "approvals"} this week
          </div>
        </div>

        <div className="cr-card p-5">
          <div className="font-mono text-xs text-[var(--text-muted)]">Held for review</div>
          <div className="mt-1 font-mono text-[28px] tabular-nums">
            {money(totalHeld)}
          </div>
          <div className="mt-1 text-[12px] text-[var(--text-2)]">
            Creators with holds stay out of CSV exports.
          </div>
        </div>

        <div className="cr-card p-5">
          <div className="font-mono text-xs text-[var(--text-muted)]">Creators in batch</div>
          <div className="mt-1 font-mono text-[28px] tabular-nums">{summary.creatorCount}</div>
          <div className="mt-1.5 text-[12px] text-[var(--text-2)]">
            {summary.periodLabel}. Live estimates can change. Saved batches below show payment status. No transfers are sent.
          </div>
        </div>
      </div>

      {preflight}

      <div className="cr-card overflow-hidden bg-[var(--surface)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface-2)] px-5 py-3.5">
          <h2 className="text-sm font-semibold">Creator payouts</h2>
          {summary.creatorCount > 0 && summary.totalBatchCents > 0 && !saved &&
            !items.some(item => item.badge === "Blocking") && (
              <OperatorAction endpoint="payouts/audit" payload={{}}>
                <button type="submit" className="cr-btn text-sm">Save draft batch</button>
              </OperatorAction>
            )}
        </div>

        <div className="divide-y divide-[var(--border)]">
          {!summary.creators.length ? (
            <div className="px-5 py-6 text-[13px] text-[var(--text-2)]">
              No linked creator approvals yet for {summary.periodLabel}.
            </div>
          ) : (
            summary.creators.map((c) => (
              <div key={c.creatorId} className="px-5 py-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-start">
                      <span className="font-mono text-sm font-medium">{c.handle}</span>
                      {c.status === "READY" ? <span className="cr-pill-ok">Ready</span> : <span className="cr-pill-held">Held</span>}
                    </div>
                    {c.taxHeldCents + c.fraudHeldCents > 0 && (
                      <p className="mt-1 text-xs tabular-nums text-[var(--text-2)]">{money(c.taxHeldCents + c.fraudHeldCents)} held</p>
                    )}
                  </div>
                  <div className="font-mono tabular-nums sm:text-right">
                    <div className="text-[16px] font-semibold text-[var(--text)]">
                      {money(c.readyToPayCents)}
                    </div>
                    <div className="text-[11px] text-[var(--text-2)]">ready</div>
                  </div>
                </div>

                {c.videos.length > 0 && (
                  <div className="mt-3 divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--surface-2)]">
                    {c.videos.map((v) => (
                      <div
                        key={v.videoId}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[12px]"
                      >
                        <span className="font-medium text-[var(--text)]">{v.clipTitle}</span>
                        <span className="font-mono tabular-nums text-[var(--text-2)]">
                          {v.views.toLocaleString("en-US")} views · {money(v.baseCents)} base ·{" "}
                          {money(v.milestoneCents)} milestone
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Saved batches */}
      <div className="cr-card overflow-hidden bg-[var(--surface)]">
        <div className="border-b border-[var(--border)] bg-[var(--surface-2)] px-5 py-3 text-[13px] font-semibold text-[var(--text)]">
          Saved payout batches
        </div>
        <div className="divide-y divide-[var(--border)]">
          {!data.length ? (
            <div className="px-5 py-5 text-[13px] text-[var(--text-2)]">
              No draft batches saved yet.
            </div>
          ) : (
            data.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-[13px]"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[var(--text)]">{b.period_label}</span>
                  <span aria-live="polite" className={b.status === "draft"
                    ? "rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 text-xs text-[var(--text-2)]"
                    : "cr-pill-ok"}>
                    {b.status === "disbursed" ? "Paid" : b.status === "approved" ? "Approved" : "Draft"}
                  </span>
                </div>
                <span className="font-mono font-semibold tabular-nums text-[var(--text)]">
                  <span className="font-sans text-xs font-normal text-[var(--text-2)]">Total </span>{money(b.total_cents)}
                </span>
                <BatchClose batch={b} />
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
