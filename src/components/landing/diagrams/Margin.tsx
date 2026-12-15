import { costs, margin, money, retainer } from "../samplePayouts";
import s from "../Features.module.css";

export default function Margin() {
  return (
    <div className={s.margin}>
      <div className={s.metric}>Brand retainer <span>{money(retainer)}</span></div>
      <div>
        <div className={s.metric}>Creator payouts <span>{money(costs)}</span></div>
        <div className={s.bar} aria-hidden><span /></div>
      </div>
      <div className={s.metric}>Remaining margin <strong>{money(margin)}</strong></div>
    </div>
  );
}
