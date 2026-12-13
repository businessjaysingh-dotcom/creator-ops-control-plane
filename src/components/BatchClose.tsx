import OperatorAction from "./OperatorAction";
import { money } from "./WorkspaceHeader";
import { fingerprint, recipients, snapshot, week } from "@/lib/payout-close";

const button =
  "press-btn rounded-lg bg-[#1D4ED8] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50";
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
  const rails = ["wise", "dots"].filter((rail) =>
    rows.some((r) => r.ready > 0 && r.held === 0 && r.rail === rail),
  );
  return (
    <div className="w-full space-y-3 text-xs text-slate-600">
      <div className="flex flex-wrap items-center gap-3">
        <strong className="text-green-800">
          {money(b.ready_cents)} unheld earnings
        </strong>
        <span>{money(b.held_cents)} held</span>
        {b.approved_at && (
          <span>
            Posted{" "}
            {new Date(b.approved_at)
              .toISOString()
              .slice(0, 16)
              .replace("T", " ")}{" "}
            UTC
          </span>
        )}
        {draft && monday.success && (
          <OperatorAction
            endpoint="payouts/audit"
            payload={{ refresh: b.id, monday: monday.data }}
          >
            <button className="rounded-lg border border-slate-300 px-3 py-2 font-semibold">
              {parsed.success ? "Refresh draft" : "Rebuild draft for review"}
            </button>
          </OperatorAction>
        )}
      </div>
      {parsed.success && (
        <details
          className="rounded-lg border border-slate-200 p-3"
          key={fingerprint(parsed.data)}
        >
          <summary className="cursor-pointer font-semibold text-[#1D4ED8]">
            {draft ? "Review & approve" : "View posted earnings"} ·{" "}
            {rows.length} recipients
          </summary>
          {rows.map((r) => (
            <div className="mt-3 border-t border-slate-200 pt-2" key={r.id}>
              <p className="break-words">
                <strong>{r.name}</strong> · {r.email} · {r.rail} ·{" "}
                {money(r.ready)} unheld · {money(r.held)} held
              </p>
              {parsed.data
                .filter((l) => l.creator_id === r.id)
                .map((l) => (
                  <p key={l.entry_type + l.submission_id}>
                    {l.entry_type.replaceAll("_", " ")}{" "}
                    {l.submission_id?.slice(0, 8)} · {money(l.amount_cents)} ·{" "}
                    {l.status === "approved"
                      ? "unheld"
                      : l.status.replaceAll("_", " ")}
                  </p>
                ))}
            </div>
          ))}
          {draft && (
            <div className="mt-4 border-t border-slate-200 pt-4">
              <OperatorAction
                endpoint="payouts/approve"
                payload={{ batchId: b.id, digest: fingerprint(parsed.data) }}
              >
                <label className="w-full flex items-start gap-2">
                  <input
                    type="checkbox"
                    required
                    name="confirmed"
                    value="yes"
                  />
                  I verified recipients, payout emails, providers and amounts.
                  Post this batch permanently to creator earnings. No money will
                  be sent.
                </label>
                <button className={button}>
                  Approve Batch &amp; Post Ledger Entries
                </button>
              </OperatorAction>
            </div>
          )}
        </details>
      )}
      {b.status === "approved" && rails.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {rails.map((rail) => (
              <a
                className={button}
                key={rail}
                download
                href={"/api/payouts/" + b.id + "/export?rail=" + rail}
              >
                Download {rail === "wise" ? "Wise" : "Dots"} CSV ·{" "}
                {money(
                  rows
                    .filter((r) => r.held === 0 && r.rail === rail)
                    .reduce((s, r) => s + r.ready, 0),
                )}
              </a>
            ))}
          </div>
          <p>
            USD · Any hold excludes the entire creator. Verify emails and names against your
            provider template.
            {rails.includes("dots") &&
              " Check Dots column names and amount units before import."}{" "}
            Repeated downloads contain the same payments. Import only once.
          </p>
        </div>
      )}
      {rows.some((r) => r.ready > 0 && !["wise", "dots"].includes(r.rail)) && (
        <p>
          PayPal and Trolley amounts require manual handling and are excluded
          from CSV files.
        </p>
      )}
    </div>
  );
}
