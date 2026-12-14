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
  const parsed = snapshot.safeParse(b.posting_lines);
  const monday = week.safeParse(b.period_label.replace(/^Week of /, ""));
  const rows = parsed.success ? recipients(parsed.data) : [];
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
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <span className="cr-pill-ok inline-flex items-center gap-1">
            <CheckIcon className="h-3 w-3" />
            <span>{money(b.ready_cents)} unheld earnings</span>
          </span>
          {b.held_cents > 0 && (
            <span className="cr-pill-held inline-flex items-center gap-1">
              <AlertIcon className="h-3 w-3" />
              <span>{money(b.held_cents)} held</span>
            </span>
          )}
          {b.approved_at && (
            <span className="text-[var(--text-2)]">
              Posted{" "}
              {new Date(b.approved_at).toISOString().slice(0, 16).replace("T", " ")} UTC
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

      {/* Expandable Recipient Breakdown & Human-Confirmed Approval */}
      {parsed.success && (
        <details
          open={draft}
          className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-2)]"
          key={fingerprint(parsed.data)}
        >
          <summary className="cursor-pointer px-4 py-2.5 text-[12px] font-semibold text-[var(--text)] hover:bg-[var(--surface)]/60">
            {draft ? "Review recipients & approve batch" : "View posted earnings"} ·{" "}
            {rows.length} recipient{rows.length === 1 ? "" : "s"}
          </summary>

          <div className="divide-y divide-[var(--border)] border-t border-[var(--border)] bg-[var(--surface)]">
            {rows.map((r) => (
              <div className="px-4 py-3" key={r.id}>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="font-semibold text-[var(--text)]">{r.name}</span>
                    {r.held > 0 ? <span className="cr-pill-held">Held</span> : <span className="cr-pill-ok">Eligible</span>}
                    <span className="order-last w-full text-[var(--text-2)]">{r.email}</span>
                    <span className="rounded bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[var(--text-2)]">
                      {r.rail}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 font-mono tabular-nums sm:justify-end sm:text-right">
                    <span className="font-semibold text-[var(--text)]">
                      {money(r.ready)} unheld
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
                        className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[var(--text-2)]"
                      >
                        <span>
                          {l.entry_type.replaceAll("_", " ")}
                          {l.submission_id ? ` · ${l.submission_id.slice(0, 8)}` : ""}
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
                              ? "unheld"
                              : l.status.replaceAll("_", " ")}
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

      {/* Provider CSV Downloads (Approved Batches Only) */}
      {b.status === "approved" && rails.length > 0 && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/60 p-3.5">
          <div className="flex flex-wrap items-center gap-2">
            {rails.map((rail) => (
              <a
                className="cr-btn-secondary text-xs"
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
                className="cr-btn-secondary text-xs"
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
            USD · Any hold excludes the entire creator. Verify emails and names against your
            provider template.
            {rails.includes("dots") &&
              " Check Dots column names and amount units before import."}{" "}
            Repeated downloads contain the same payments. Import each file only once.
          </p>
        </div>
      )}

      {hasHeldPayee && (
        <p className="rounded-lg bg-[var(--warning-soft)] px-3 py-2 text-xs text-[var(--warning)]">
          Payees with any held line item are excluded from CSV exports until their hold is cleared.
        </p>
      )}

      {hasManualRails && (
        <p className="rounded-lg bg-[var(--surface-2)] px-3 py-2 text-xs text-[var(--text-2)]">
          PayPal and Trolley amounts require manual handling and are excluded from CSV exports.
        </p>
      )}
    </div>
  );
}
