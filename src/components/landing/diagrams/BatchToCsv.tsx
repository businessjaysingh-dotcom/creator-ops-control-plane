import { rows } from "../samplePayouts";
import s from "../Features.module.css";

const reasons = {
  "@maya.ugc": "W-9 verified",
  "@devon.ugc": "Missing W-9",
  "@tessa.ugc": "Audit hold",
  "@ari.ugc": "W-9 verified",
} as const;

export function BatchSummary() {
  return (
    <div className={s.summary}>
      <div className={s.totals}>
        <span className={s.approved}>Ready <b>$2,140</b></span>
        <span className={s.held}>Held <b>$1,490</b></span>
      </div>
      {rows.map(([creator, , status]) => creator in reasons && (
        <div key={creator} className={s.line}>
          <span>{creator}</span>
          <span className={status === "Ready" ? s.approved : s.held}>{status}</span>
          <span>{reasons[creator as keyof typeof reasons]}</span>
        </div>
      ))}
    </div>
  );
}

export default function BatchToCsv() {
  return (
    <div className={s.payout}>
      <BatchSummary />
      <div className={s.batch}>
        <span>Friday batch</span>
        <svg viewBox="0 0 100 80" preserveAspectRatio="none" fill="none" stroke="currentColor">
          {["M0 40 H36 Q50 40 50 26 V24 Q50 10 64 10 H100", "M0 40 H36 Q50 40 50 54 V56 Q50 70 64 70 H100"].map(d => (
            <g key={d}>
              <path d={d} />
              <path d={d} className={s.trail} pathLength="1" strokeDasharray=".18 1" strokeDashoffset=".18" />
            </g>
          ))}
        </svg>
        <div><span>Wise.csv</span><span>Dots.csv</span></div>
      </div>
    </div>
  );
}
