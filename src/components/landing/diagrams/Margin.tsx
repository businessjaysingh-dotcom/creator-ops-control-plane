import s from "../Features.module.css";

export default function Margin() {
  return (
    <div className={s.margin}>
      <div className={s.metric}>Brand retainer <span>$2,000</span></div>
      <div>
        <div className={s.metric}>Creator payouts <span>$1,200</span></div>
        <div className={s.bar} aria-hidden><span /></div>
      </div>
      <div className={s.metric}>Remaining margin <strong>$800</strong></div>
    </div>
  );
}
