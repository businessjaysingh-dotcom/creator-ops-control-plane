import BatchClose from "@/components/BatchClose";
import OperatorAction from "@/components/OperatorAction";
import Link from "next/link";
import EmptyStateCard from "./EmptyStateCard";
import { AlertIcon } from "@/components/Icons";
import { money } from "@/components/WorkspaceHeader";
import { workspace } from "@/lib/session";
import { weeklyAudit } from "@/lib/audit";

export default async function PayoutsView() {
  const { db, orgId } = await workspace();
  const [{ summary, conflictingRates, unlinked }, { data }] = await Promise.all([
    weeklyAudit(),
    db
    .from("payout_batches")
    .select("*")
    .eq("org_id", orgId)
    .order("created_at", { ascending: false })
    .throwOnError(),
  ]);

  const totalHeld = summary.taxHeldCents + summary.fraudHeldCents;
  const hasAnyPayoutData =
    summary.creatorCount > 0 || unlinked > 0 || data.length > 0;

  if (!hasAnyPayoutData) {
    return (
      <EmptyStateCard
        title="No approved clips ready for Friday payout"
        description="Once you approve and link creator drafts in Daily QA, their weekly payout totals and tax holds appear here automatically."
        primaryHref="/app?view=qa"
        primaryLabel="Open Daily QA"
      />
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
            {summary.approvedVideoCount} linked approvals this week
          </div>
        </div>

        <div className="cr-card p-5">
          <div className="font-mono text-xs text-[var(--text-muted)]">Held for review / tax</div>
          <div className="mt-1 font-mono text-[28px] tabular-nums">
            {money(totalHeld)}
          </div>
          <div className="mt-1 text-[12px] text-[var(--text-2)]">
            {unlinked} approval{unlinked === 1 ? "" : "s"} awaiting creator/campaign link
          </div>
        </div>

        <div className="cr-card p-5">
          <div className="font-mono text-xs text-[var(--text-muted)]">Creators in batch</div>
          <div className="mt-1 font-mono text-[28px] tabular-nums">{summary.creatorCount}</div>
          <div className="mt-1.5 text-[12px] text-[var(--text-2)]">
            {summary.periodLabel} (UTC). Live estimates can change. Saved batches below show payment status. No transfers are sent.
          </div>
        </div>
      </div>

      {/* Weekly creator breakdown */}
      <div className="cr-card overflow-hidden bg-[var(--surface)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface-2)] px-5 py-3.5">
          <div>
            <h2 className="text-[14px] font-semibold text-[var(--text)]">
              Creator payout pre-flight
            </h2>
            <p className="text-[12px] text-[var(--text-2)]">
              {summary.creatorCount} creator{summary.creatorCount === 1 ? "" : "s"} with approved
              clips in this window.
            </p>
          </div>

          {summary.creatorCount > 0 &&
            !conflictingRates &&
            !unlinked &&
            summary.totalBatchCents>0 && !data.some((b) => b.period_label === summary.periodLabel) && (
              <OperatorAction endpoint="payouts/audit" payload={{}}>
                <button
                  type="submit"
                  className="cr-btn text-sm"
                >
                  Save draft batch
                </button>
              </OperatorAction>
            )}
        </div>

        {conflictingRates && (
          <div
            role="alert"
            className="mx-5 mt-4 flex items-center gap-2 rounded-lg border border-[var(--border)] p-3 text-sm text-[var(--text-2)]"
          >
            <AlertIcon className="h-4 w-4 shrink-0" />
            <span>
              A creator has conflicting streak bonuses. Match the rates before saving a draft.
              <Link href="/app?view=roster#campaigns" className="ml-2 inline-flex min-h-11 items-center text-[var(--text)] underline underline-offset-4 hover:no-underline">
                Edit rates in Roster
              </Link>
            </span>
          </div>
        )}

        {unlinked > 0 && (
          <div className="mx-5 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--surface-2)] px-3 text-sm">
            <span>
              <strong>{unlinked}</strong> approved draft{unlinked === 1 ? "" : "s"} still need a
              linked creator and campaign before saving a draft batch.
            </span>
            <Link
              href="/app?view=qa"
              className="font-medium hover:underline"
            >
              Link in Daily QA →
            </Link>
          </div>
        )}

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
                  <p className="mt-1 text-xs text-[var(--text-2)]">{c.holdSummary}</p>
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
