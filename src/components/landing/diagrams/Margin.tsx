import s from "../Features.module.css";

export default function Margin() {
  return (
    <div className={s.margin}>
      <div>Retainer <span>$2,000</span></div>
      <div className={s.bar}><span /></div>
      <div>Creator cost <span>$1,200</span></div>
    </div>
  );
}
