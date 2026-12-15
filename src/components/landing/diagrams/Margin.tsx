import { costs, margin, money, retainer } from "../samplePayouts";
import s from "../Features.module.css";

export default function Margin() {
  return (
    <div className={s.margin}>
      <div className={s.metric}>Brand retainer <span>{money(retainer)}</span></div>
      <div>
        <strong>{Math.round(margin / retainer * 100)}% margin</strong>
        <div className={s.bar} aria-hidden>
          <span style={{ width: `${costs / retainer * 100}%` }} />
        </div>
      </div>
      <div className={s.legend}>
        <div className={s.metric}>Creator payouts <span>{money(costs)}</span></div>
        <div className={s.metric}>Margin <span>{money(margin)}</span></div>
      </div>
    </div>
  );
}
