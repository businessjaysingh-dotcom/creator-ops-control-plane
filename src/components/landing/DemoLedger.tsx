import { Check, Download, LockKeyhole } from "lucide-react";
import { creator, money, status } from "./samplePayouts";
import s from "./DemoLedger.module.css";

export type Review = "Needs review" | "Approved" | "Held";

const lines = [
  { handle: creator.kai, name: "Kai", amount: 1240, rail: "Wise" },
  { handle: creator.ari, name: "Ari", amount: 900, rail: "Dots" },
  { handle: creator.devon, name: "Devon", amount: 1490, rail: "Wise" },
];

export function DemoLedger({ decision = status.approved, checks = false }: { decision?: Review; checks?: boolean }) {
  const rows = lines.map((line, index) => ({
    ...line,
    state: index === 2 ? status.held : index === 0 && decision !== status.approved ? decision : status.ready,
    reason: index === 2 ? status.missing : index === 0 && decision === status.held ? "QA hold" : status.verified,
  }));
  const sum = (state: string) => money(rows.reduce((total, row) => total + (row.state === state ? row.amount : 0), 0));
  return (
    <div className={s.ledger}>
      <dl>
        <div><dt>Ready total</dt><dd>{sum(status.ready)}</dd></div>
        <div><dt>Held</dt><dd>{sum(status.held)}</dd></div>
        <div><dt>Creators</dt><dd>{rows.length}</dd></div>
      </dl>
      {rows.map(row => (
        <div className={s.line} key={row.handle} data-state={row.state}>
          <span>{row.handle}<small>{row.reason}</small></span>
          <span>{row.state}</span>
          <b>{money(row.amount)}</b>
        </div>
      ))}
      {checks && <p><Check size={16} aria-hidden /> Only ready lines enter the export.</p>}
    </div>
  );
}

export function DemoExports() {
  return (
    <div className={s.exports}>
      <span><LockKeyhole size={16} aria-hidden /> Ready to export</span>
      <strong>{money(lines[0].amount + lines[1].amount)}</strong>
      <div>
        {lines.slice(0, 2).map(({ rail, name, amount }) => {
          const email = name.toLowerCase() + "@example.test";
          const csv = rail === "Wise"
            ? ["name,recipientEmail,paymentReference,amountCurrency,amount,sourceCurrency,targetCurrency",
              [name, email, "Sample data", "target", amount.toFixed(2), "USD", "USD"].join(",")]
            : ["email,amount,currency,idempotency_key", [email, amount.toFixed(2), "USD", "sample-dots"].join(",")];
          return (
            <a key={rail} href={"data:text/csv;charset=utf-8," + encodeURIComponent(csv.join("\r\n"))}
              download={"sample-" + rail.toLowerCase() + ".csv"}>
              <Download size={15} aria-hidden />{rail} CSV
            </a>
          );
        })}
      </div>
    </div>
  );
}
