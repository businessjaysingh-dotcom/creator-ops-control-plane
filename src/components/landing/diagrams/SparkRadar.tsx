import s from "../Features.module.css";

export default function SparkRadar() {
  return (
    <div className={s.rows}>
      <div>Serum <span className={s.expiry} style={{ color: "var(--warning)", background: "var(--warning-soft)" }}>Expires in 3 days</span></div>
      <div>Cleanser <span>9 days</span></div>
      <div>Moisturizer <span>14 days</span></div>
    </div>
  );
}
