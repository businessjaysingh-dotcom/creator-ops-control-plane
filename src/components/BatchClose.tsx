import Link from "next/link";
import LocalTime from "./LocalTime";
import MarkBatchPaid from "./MarkBatchPaid";
import OperatorAction from "./OperatorAction";
import { money } from "./WorkspaceHeader";
import { AlertIcon, CheckIcon, LockIcon } from "./Icons";
import { fingerprint, recipients, snapshot, week } from "@/lib/payout-close";

interface Batch {
  id: string;
  period_label: string;
  status: string;
  posting_lines?: unknown;
  ready_cents: number;
  held_cents: number;
  approved_at: string | null;
}

export default function BatchClose({ batch: b }: { batch: Batch }) {
  const draft = b.status === "draft";
  const paid = b.status === "disbursed";
  const posted = paid || b.status === "approved";
  const amountStatus = paid ? "Paid" : draft ? "Ready" : "Approved";
  const parsed = snapshot.safeParse(b.posting_lines);
  const monday = week.safeParse(b.period_label.replace(/^Week of /, ""));
  const rows = parsed.success ? recipients(parsed.data) : [];
  const held = rows.filter(r => r.held > 0);
  const eligibleRows = rows.filter((r) => r.ready > 0 && r.held === 0);
  const rails = ["wise", "dots"].filter((rail) =>
    eligibleRows.some((r) => r.rail === rail),
  );
  const hasHeldPayee = rows.some(
    (r) => r.ready > 0 && r.held > 0 && ["wise", "dots"].includes(r.rail),
  );
  const hasManualRails = rows.some(
    (r) => r.ready > 0 && !["wise", "dots"].includes(r.rail),
  );

  return (
    <div className="mt-3 w-full space-y-3 text-[12px] text-[var(--text-2)]">
      {/* Payable / Held Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
          <span className="cr-pill-ok inline-flex items-center gap-1">
            <CheckIcon className="h-3 w-3" />
            <span>{money(b.ready_cents)} {amountStatus}</span>
          </span>
          {b.held_cents > 0 && (
            <span className="cr-pill-held inline-flex items-center gap-1">
              <AlertIcon className="h-3 w-3" />
              <span>{money(b.held_cents)} held</span>
            </span>
          )}
          {b.approved_at && (
            <span className="text-[var(--text-2)]">
              Posted <LocalTime iso={b.approved_at} />
            </span>
          )}
        </div>

        {draft && monday.success && (
          <OperatorAction
            endpoint="payouts/audit"
            payload={{ refresh: b.id, monday: monday.data }}
          >
            <button
              type="submit"
              className="cr-btn-secondary text-sm"
            >
              {parsed.success ? "Refresh draft" : "Rebuild draft for review"}
            </button>
          </OperatorAction>
        )}
      </div>

      {b.held_cents > 0 && (
        <ul aria-label="Held recipients" className="tabular-nums">
          {held.map(person => {
            const reasons = new Set(parsed.data?.filter(line => line.creator_id === person.id).map(line => line.status));
            return (
              <li key={person.id} className="flex flex-wrap items-center gap-x-2">
                <Link href={"/app/creators/" + person.id} className="font-medium text-[var(--text)] underline underline-offset-4 pointer-fine:hover:no-underline">
                  {person.name}
                </Link>
                <span>{money(person.held)} held</span>
                {reasons.has("missing_w9") && <span>Tax form needed</span>}
                {reasons.has("hold_for_audit") && <span>Under review</span>}
              </li>
            );
          })}
          {!held.length && <li>Recipient details unavailable. <Link href="/app?view=roster&filter=Held" className="underline">Review holds in Roster</Link></li>}
        </ul>
      )}

      {/* Expandable Recipient Breakdown & Human-Confirmed Approval */}
      {parsed.success && (
        <details
          open={draft}
          className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-2)]"
          key={fingerprint(parsed.data)}
        >
          <summary className="cursor-pointer px-4 py-2.5 text-[12px] font-semibold text-[var(--text)] pointer-fine:hover:bg-[var(--surface)]/60">
            {draft ? "Review recipients & approve batch" : "View posted earnings"} ·{" "}
            {rows.length} recipient{rows.length === 1 ? "" : "s"}
          </summary>

          <div className="divide-y divide-[var(--border)] border-t border-[var(--border)] bg-[var(--surface)]">
            {rows.map((r) => (
              <div className="px-4 py-3" key={r.id}>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="font-semibold text-[var(--text)]">{r.name}</span>
                    {r.held > 0 ? <span className="cr-pill-held">Held</span> : <span className="cr-pill-ok">{amountStatus}</span>}
                    <span className="order-last w-full text-[var(--text-2)]">{r.email}</span>
                    <span className="rounded bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[var(--text-2)]">
                      {r.rail}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 font-mono tabular-nums sm:justify-end sm:text-right">
                    <span className="font-semibold text-[var(--text)]">
                      {money(r.ready)} {amountStatus}
                    </span>
                    {r.held > 0 && (
                      <span className="font-semibold text-[var(--warning)]">
                        {money(r.held)} held
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-2 space-y-1 pl-1">
                  {parsed.data
                    .filter((l) => l.creator_id === r.id)
                    .map((l) => (
                      <div
                        key={l.entry_type + l.submission_id}
                        className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums text-[var(--text-2)]"
                      >
                        <span>
                          {l.performance ? "Performance pay" : l.entry_type.replaceAll("_", " ")}
                          {l.submission_id ? ` · ${l.submission_id.slice(0, 8)}` : ""}
                          {l.performance && (
                            <span className="mt-1 block font-sans text-xs text-[var(--text-2)]">
                              {l.performance.views.toLocaleString("en-US")} {l.performance.unavailable
                                ? "last known views · Post unavailable" : "locked views"}
                              <span className="block">{money(l.performance.milestone_cents)} milestones · {money(l.performance.cpm_cents)} CPM</span>
                            </span>
                          )}
                        </span>
                        <span className="tabular-nums">
                          {money(l.amount_cents)} ·{" "}
                          <strong
                            className={
                              l.status === "approved"
                            ? "text-[var(--success)]"
                            : "text-[var(--warning)]"
                            }
                          >
                            {l.status === "approved"
                              ? amountStatus
                              : l.status === "missing_w9" ? "Held · Tax form needed" : "Held · Under review"}
                          </strong>
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            ))}
          </div>

          {draft && (
            <div className="border-t border-[var(--border)] bg-[var(--surface-2)] p-4">
              <div className="mb-2.5 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-[var(--text)]">
                <LockIcon className="h-3.5 w-3.5" />
                <span>Final weekly close confirmation</span>
              </div>
              <OperatorAction
                endpoint="payouts/approve"
                payload={{ batchId: b.id, digest: fingerprint(parsed.data) }}
              >
                <label className="flex w-full cursor-pointer items-start gap-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-[12px] leading-[1.45] text-[var(--text-2)]">
                  <input
                    type="checkbox"
                    required
                    name="confirmed"
                    value="yes"
                    className="size-11 shrink-0 cursor-pointer text-base accent-[var(--btn-bg)]"
                  />
                  <span>
                    I verified recipients, payout emails, providers, and amounts. Post this batch
                    permanently to creator earnings. No money will be sent automatically.
                  </span>
                </label>
                <button
                  type="submit"
                  className="cr-btn w-full border border-[var(--border-control)] text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Approve batch
                </button>
              </OperatorAction>
              <button type="button" disabled className="cr-btn-secondary mt-3 w-full text-sm">Export CSV</button>
              <p className="mt-2 text-xs">Approve the batch before exporting</p>
            </div>
          )}
        </details>
      )}

      {/* Keep the same CSV links after recording payment */}
      {posted && rails.length > 0 && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/60 p-3.5">
          <div className="flex flex-wrap items-center gap-2">
            {rails.map((rail) => (
              <a
                className="cr-btn-secondary cr-press text-xs tabular-nums"
                key={rail}
                download
                href={"/api/payouts/" + b.id + "/export?rail=" + rail}
              >
                <span>
                  Export CSV · {rail === "wise" ? "Wise" : "Dots"} ·{" "}
                  {money(
                    eligibleRows
                      .filter((r) => r.rail === rail)
                      .reduce((s, r) => s + r.ready, 0),
                  )}
                </span>
              </a>
            ))}
            {rails.length === 2 && (
              <a
                className="cr-btn-secondary cr-press text-xs tabular-nums"
                download
                href={"/api/payouts/" + b.id + "/export"}
              >
                <span>
                  Export CSV · Combined ·{" "}
                  {money(
                    eligibleRows
                      .filter((r) => ["wise", "dots"].includes(r.rail))
                      .reduce((s, r) => s + r.ready, 0),
                  )}
                </span>
              </a>
            )}
          </div>
          <p className="mt-2 text-[11px] leading-[1.5] text-[var(--text-2)]">
            {paid ? "For your records only. Do not import these payments again." : (
              <>
                USD · Verify names and emails before importing. Import each payment only once.
                {rails.includes("dots") && " Check Dots column names and amount units."}
              </>
            )}
          </p>
        </div>
      )}

      {hasHeldPayee && (
        <p className="rounded-lg bg-[var(--surface-2)] px-3 py-2 text-xs text-[var(--text-2)]">
          The CSV excludes creators with any hold. Their approved earnings still count toward the payment total.
        </p>
      )}

      {hasManualRails && (
        <p className="rounded-lg bg-[var(--surface-2)] px-3 py-2 text-xs text-[var(--text-2)]">
          The payment total includes PayPal or Trolley earnings outside the CSV. Verify those payments separately.
        </p>
      )}

      {b.status === "approved" && (
        <MarkBatchPaid batchId={b.id} amount={money(b.ready_cents)} />
      )}
    </div>
  );
}
