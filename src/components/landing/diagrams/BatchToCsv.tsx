import { payoutRows, status as labels, totals } from "../samplePayouts";
import s from "./BatchSummary.module.css";

export function BatchSummary() {
  return (
    <div className={s.summary}>
      <div className={s.totals}>
        <span className={s.approved}>{labels.ready} <b>{totals.ready}</b></span>
        <span className={s.held}>{labels.held} <b>{totals.held}</b></span>
      </div>
      {payoutRows.map(({ handle, status, detail }) => (
        <div key={handle} className={s.line}>
          <span>{handle}</span>
          <span className={status === labels.ready ? s.approved : s.held}>{status}</span>
          <span>{status === labels.ready ? labels.verified : detail}</span>
        </div>
      ))}
    </div>
  );
}
