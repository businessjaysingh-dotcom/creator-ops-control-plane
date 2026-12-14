import s from "../Features.module.css";

export default function BatchToCsv() {
  return (
    <div className={s.batch}>
      <span>Friday batch</span>
      <svg viewBox="0 0 100 80" preserveAspectRatio="none" fill="none" stroke="currentColor">
        <path d="M0 40 H36 Q50 40 50 26 V24 Q50 10 64 10 H100 M0 40 H36 Q50 40 50 54 V56 Q50 70 64 70 H100" />
      </svg>
      <div><span>Wise.csv</span><span>Dots.csv</span></div>
    </div>
  );
}
