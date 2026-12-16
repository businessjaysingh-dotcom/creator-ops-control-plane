import { costs, margin, money, retainer } from "../samplePayouts";
import s from "../Features.module.css";

export default function Margin() {
  return (
    <>
      <div className={s.metric}>Retainer <span>{money(retainer)}</span></div>
      <div className={s.metric}>Margin <span>{money(margin)} · {Math.round(margin / retainer * 100)}%</span></div>
      <div className={s.bar} aria-hidden>
        <span style={{ width: `${costs / retainer * 100}%` }} />
      </div>
    </>
  );
}
