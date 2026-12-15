import { codes } from "../samplePayouts";
import s from "../Features.module.css";

export default function SparkRadar() {
  return (
    <div className={s.radar}>
      <p>21-day timeline</p>
      {codes.slice(0, 3).map(({ handle, days }) => (
        <div key={handle}>
          <div className={s.metric}>
            <strong>{handle}</strong>
            <span className={s.expiry} data-soon={days <= 7}>{days <= 7 && "Due soon · "}{days}d</span>
          </div>
          <div className={s.timeline} role="img" aria-label={`Expires in ${days} days on a 21-day timeline`}>
            {Array.from({ length: 21 }, (_, day) => (
              <i key={day} data-current={day + 1 === days} data-remaining={day < days} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
