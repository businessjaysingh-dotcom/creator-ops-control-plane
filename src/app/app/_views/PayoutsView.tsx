import BatchClose from "@/components/BatchClose";
import OperatorAction from "@/components/OperatorAction";
import Link from "next/link";
import EmptyStateCard from "./EmptyStateCard";
import { Check } from "lucide-react";
import { readPages } from "@/lib/read-pages";
import { payoutPreflight, type PreflightItem } from "@/lib/payout-preflight";
import { Money, money } from "@/components/WorkspaceHeader";
import { workspace } from "@/lib/session";
import ChaseQueue from "./ChaseQueue";
import { buildChaseQueue, type ChaseHistory } from "@/lib/chase-queue";
import { snapshot } from "@/lib/payout-close";
import { payeeForms } from "@/lib/payee-forms";
import { weeklyAudit } from "@/lib/audit";

function FridayPreflight({ items, saved, hasEarnings }: {
  items: PreflightItem[]; saved: boolean; hasEarnings: boolean;
}) {
  return (
    <section className="payout-preflight cr-card px-4 py-2" aria-labelledby="preflight">
      <h2 id="preflight" className="py-1 text-sm font-semibold">Friday preflight</h2>
      {items.length === 0 ? (
        <div className="flex items-center gap-2 py-1 text-sm">
          <Check size={18} aria-hidden className="mt-0.5 shrink-0 text-[var(--success)]" />
          <div className="flex flex-wrap gap-x-2">
            <p className="font-medium">Nothing to fix</p>
            <p className="text-[var(--text-2)]">{saved ? "This week’s batch is already saved." :
              hasEarnings ? "Ready to save this week's draft batch." : "No approved earnings this week."}</p>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-[var(--border)] text-sm tabular-nums">
          {items.map(item => (
            <li key={item.title + item.href}
              className="grid items-center gap-x-4 pt-1 sm:grid-cols-[1fr_auto] sm:py-1">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-medium">{item.title}</h3>
                  <span className={item.badge === "Held" ? "cr-pill-held" :
                    "rounded-full bg-[var(--surface-2)] px-2.5 py-1 text-xs " +
                    (item.badge === "Blocking" ? "font-semibold" : "text-[var(--text-2)]")}>{item.badge}</span>
                </div>
                <p className="mt-0.5 max-w-[70ch] text-[13px] text-[var(--text-2)]">{item.reason}</p>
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
  const { db, orgId, org } = await workspace();
  const [audit, data, ledger, history] = await Promise.all([
    weeklyAudit().catch(() => null),
    readPages((a, b) => db.from("payout_batches")
      .select("id,org_id,period_label,status,posting_lines,ready_cents,held_cents,total_cents,approved_at", { count: "exact" })
      .eq("org_id", orgId).order("created_at", { ascending: false }).order("id").range(a, b)),
    readPages((a, b) => db.from("ledger_entries")
      .select("org_id,batch_id,creator_id,submission_id,amount_cents,status", { count: "exact" })
      .eq("org_id", orgId).order("id").range(a, b)),
    readPages<ChaseHistory>((a, b) => db.from("payout_chases")
      .select("org_id,creator_id,reason,attempt_count,last_chased_at,next_chase_at", { count: "exact" })
      .eq("org_id", orgId).order("id").range(a, b)).catch(() => null),
  ]);
  if (!audit) return <p className="cr-card p-5" role="alert">Couldn’t verify payout data. Refresh before saving a draft.</p>;
  const { summary, unlinked } = audit;
  const performanceIds = new Set(audit.clips?.filter(clip => clip.performance).map(clip => clip.id));
  const items = payoutPreflight(orgId, audit, data, ledger);
  const saved = data.some(b => b.period_label === summary.periodLabel);
  const batches = data.map(batch => ({
    ...batch, draft: batch.status === "draft" ? snapshot.safeParse(batch.posting_lines).data : [],
  }));
  // A historical hold may belong to someone with no approvals in the live week.
  const active = new Set(summary.creators.map(c => c.creatorId));
  const historicalTax = (line: { status: string; creator_id: string }) =>
    line.status === "missing_w9" && !active.has(line.creator_id);
  const forms = ledger.some(historicalTax) || batches.some(b => b.draft?.some(historicalTax))
    ? await payeeForms({ db, orgId }) : null;
  const queue = history && batches.every(b => b.draft) ? buildChaseQueue({
    orgId, history, period: summary.periodLabel, live: summary.creators, ledger,
    batches: batches.map(b => ({ ...b, draft: b.draft ?? [] })),
    roster: audit.roster.map(c => ({ ...c, tax_form_type: forms?.type(c) })),
  }) : null;
  const preflight = <>
    <FridayPreflight items={items} saved={saved} hasEarnings={summary.totalBatchCents > 0} />
    {queue ? <ChaseQueue items={queue} agency={org.name} asOf={Date.now()} /> :
      <p role="alert" className="cr-card p-4 text-sm">The chase queue couldn’t load. Refresh to try again.</p>}
  </>;
  const totalHeld = summary.taxHeldCents + summary.fraudHeldCents;
  const hasAnyPayoutData =
    summary.creatorCount > 0 || unlinked > 0 || data.length > 0;

  if (!hasAnyPayoutData) {
    return (
      <div className="space-y-4">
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
    <div className="space-y-4">
      {!audit.trackingIssue && <dl className="payout-totals cr-card grid divide-y divide-[var(--border)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="min-w-0 px-4 py-3">
          <dt className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-2)]">
            <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-[var(--success)]" />Ready total
          </dt>
          <dd className="cr-money text-2xl"><Money cents={summary.verifiedReadyCents} /></dd>
          <dd className="mt-1 text-xs text-[var(--text-2)]">
            {summary.approvedVideoCount} linked {summary.approvedVideoCount === 1 ? "approval" : "approvals"} this week
          </dd>
        </div>
        <div className="min-w-0 px-4 py-3">
          <dt className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-2)]">
            <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-[var(--warning)]" />Held for review
          </dt>
          <dd className="cr-money text-2xl"><Money cents={totalHeld} /></dd>
          <dd className="mt-1 text-xs text-[var(--text-2)]">
            {totalHeld === 0 && data.some(batch => batch.held_cents > 0)
              ? <a href="#saved-batches" className="underline underline-offset-4 pointer-fine:hover:no-underline">Saved batches below still have holds.</a>
              : "Creators with holds stay out of CSV exports."}
          </dd>
        </div>
        <div className="min-w-0 px-4 py-3">
          <dt className="text-[13px] font-medium text-[var(--text-2)]">Creators in batch</dt>
          <dd className="cr-money text-2xl">{summary.creatorCount}</dd>
          <dd className="mt-1 text-xs text-[var(--text-2)]">{summary.periodLabel}. Live estimates can change.</dd>
        </div>
      </dl>}

      {preflight}

      {!audit.trackingIssue && <div className="cr-card overflow-hidden bg-[var(--surface)]">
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
              <div key={c.creatorId} className="px-5 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium">{c.handle}</span>
                      {c.status === "READY" ? <span className="cr-pill-ok">Ready</span> : <span className="cr-pill-held">Held</span>}
                    </div>
                    {c.taxHeldCents + c.fraudHeldCents > 0 && (
                      <p className="mt-1 text-xs tabular-nums text-[var(--text-2)]">{money(c.taxHeldCents + c.fraudHeldCents)} held</p>
                    )}
                  </div>
                  {c.readyToPayCents === 0 && c.status !== "READY" ? (
                    <span className="text-sm text-[var(--text-muted)]">Held</span>
                  ) : (
                    <div className="text-right tabular-nums">
                      <div className="font-semibold">{money(c.readyToPayCents)}</div>
                      <div className="text-xs text-[var(--text-2)]">ready</div>
                    </div>
                  )}
                </div>

                {c.videos.length > 0 && (
                  <div className="mt-2 divide-y divide-[var(--border)] border-t border-[var(--border)]">
                    {c.videos.map((v) => (
                      <div
                        key={v.videoId}
                        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 text-xs text-[var(--text-2)] last:pb-0"
                      >
                        <span>{v.clipTitle}</span>
                        <span className="tabular-nums text-[var(--text-2)]">
                          {v.views > 0 && `${v.views.toLocaleString("en-US")} views · `}
                          {money(v.baseCents)} base
                          {v.milestoneCents > 0 && ` · ${money(v.milestoneCents)} ${performanceIds.has(v.videoId) ? "performance" : "milestone"}`}
                          {v.lockStatus === "missing_or_privated" && " · Post unavailable"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>}

      {/* Saved batches */}
      <div id="saved-batches" className="cr-card overflow-hidden bg-[var(--surface)]">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-[var(--border)] bg-[var(--surface-2)] px-5 py-3">
          <h2 className="text-sm font-semibold">Saved payout batches</h2>
          <p className="text-xs text-[var(--text-2)]">No transfers are sent automatically.</p>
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
                <span className="font-semibold tabular-nums text-[var(--text)]">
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
