import s from "../Features.module.css";

export default function SparkRadar() {
  return (
    <div className={s.rows}>
      <div>Serum <span className={s.expiry}>Expires in 3 days</span></div>
      <div>Cleanser <span>9 days</span></div>
      <div>Moisturizer <span>14 days</span></div>
    </div>
  );
}
