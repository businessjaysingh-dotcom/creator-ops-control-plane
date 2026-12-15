import s from "../Features.module.css";

export default function SparkRadar() {
  return (
    <div className={s.rows}>
      <div>@maya.ugc <span className={s.expiry}>Expires in 3 days</span></div>
      <div>@ari.ugc <span>9 days</span></div>
      <div>@kai.creates <span>14 days</span></div>
    </div>
  );
}
