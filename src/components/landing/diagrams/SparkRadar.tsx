import { codes } from "../samplePayouts";
import s from "../Features.module.css";

export default function SparkRadar() {
  return (
    <div className={s.radar}>
      {codes.slice(0, 3).map(({ handle, days }) => (
        <div key={handle} className={s.metric}>
          <strong>{handle}</strong>
          <span className={s.expiry}>Expires in {days} days</span>
        </div>
      ))}
    </div>
  );
}
