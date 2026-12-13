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
    <div className="mt-3 w-full space-y-3 text-[12px] text-[#475569]">
      {/* Payable / Held Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <span className="inline-flex items-center gap-1 rounded-full border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-0.5 font-semibold text-[#15803D]">
            <CheckIcon className="h-3 w-3" />
            <span>{money(b.ready_cents)} unheld earnings</span>
          </span>
          {b.held_cents > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-0.5 font-semibold text-[#B45309]">
              <AlertIcon className="h-3 w-3" />
              <span>{money(b.held_cents)} held</span>
            </span>
          )}
          {b.approved_at && (
            <span className="text-[#475569]">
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
              className="press-btn rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#0F172A] hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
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
          className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]"
          key={fingerprint(parsed.data)}
        >
          <summary className="cursor-pointer px-4 py-2.5 text-[12px] font-semibold text-[#1D4ED8] hover:bg-white/60">
            {draft ? "Review recipients & approve batch" : "View posted earnings"} ·{" "}
            {rows.length} recipient{rows.length === 1 ? "" : "s"}
          </summary>

          <div className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0] bg-white">
            {rows.map((r) => (
              <div className="px-4 py-3" key={r.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#0F172A]">{r.name}</span>
                    <span className="text-[#475569]">{r.email}</span>
                    <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#334155]">
                      {r.rail}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-mono tabular-nums">
                    <span className="font-semibold text-[#15803D]">
                      {money(r.ready)} unheld
                    </span>
                    {r.held > 0 && (
                      <span className="font-semibold text-[#B45309]">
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
                        className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#475569]"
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
                                ? "text-[#15803D]"
                                : "text-[#B45309]"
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
            <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <div className="mb-2.5 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-[#1D4ED8]">
                <LockIcon className="h-3.5 w-3.5" />
                <span>Final weekly close confirmation</span>
              </div>
              <OperatorAction
                endpoint="payouts/approve"
                payload={{ batchId: b.id, digest: fingerprint(parsed.data) }}
              >
                <label className="flex w-full cursor-pointer items-start gap-2.5 rounded-lg border border-[#E2E8F0] bg-white p-3 text-[12px] leading-[1.45] text-[#334155]">
                  <input
                    type="checkbox"
                    required
                    name="confirmed"
                    value="yes"
                    className="mt-0.5 accent-[#1D4ED8]"
                  />
                  <span>
                    I verified recipients, payout emails, providers, and amounts. Post this batch
                    permanently to creator earnings. No money will be sent automatically.
                  </span>
                </label>
                <button
                  type="submit"
                  className="press-btn rounded-lg bg-[#1D4ED8] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
                >
                  Approve Batch &amp; Post Ledger Entries
                </button>
              </OperatorAction>
            </div>
          )}
        </details>
      )}

      {/* Provider CSV Downloads (Approved Batches Only) */}
      {b.status === "approved" && rails.length > 0 && (
        <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-3.5">
          <div className="flex flex-wrap items-center gap-2">
            {rails.map((rail) => (
              <a
                className="press-btn inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-[12px] font-semibold text-white hover:bg-[#1E40AF]"
                key={rail}
                download
                href={"/api/payouts/" + b.id + "/export?rail=" + rail}
              >
                <span>
                  Download {rail === "wise" ? "Wise" : "Dots"} CSV ·{" "}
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
                className="press-btn inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#0F172A] hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
                download
                href={"/api/payouts/" + b.id + "/export"}
              >
                <span>
                  Download Combined CSV ·{" "}
                  {money(
                    eligibleRows
                      .filter((r) => ["wise", "dots"].includes(r.rail))
                      .reduce((s, r) => s + r.ready, 0),
                  )}
                </span>
              </a>
            )}
          </div>
          <p className="mt-2 text-[11px] leading-[1.5] text-[#334155]">
            USD · Any hold excludes the entire creator. Verify emails and names against your
            provider template.
            {rails.includes("dots") &&
              " Check Dots column names and amount units before import."}{" "}
            Repeated downloads contain the same payments. Import each file only once.
          </p>
        </div>
      )}

      {hasHeldPayee && (
        <p className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[11px] text-[#78350F]">
          Payees with any held line item are excluded from CSV exports until their hold is cleared.
        </p>
      )}

      {hasManualRails && (
        <p className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[11px] text-[#78350F]">
          PayPal and Trolley amounts require manual handling and are excluded from CSV exports.
        </p>
      )}
    </div>
  );
}
