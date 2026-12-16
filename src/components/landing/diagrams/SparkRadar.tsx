import { codes } from "../samplePayouts";
import s from "../Features.module.css";

export default function SparkRadar() {
  const next = codes[0];
  return (
    <>
      <div className={s.metric}>Next to expire <span>{next.handle}</span></div>
      <div className={s.metric}>{next.title} <span>In {next.days} days</span></div>
      <div className={s.squares} aria-hidden>
        {Array.from({ length: 21 }, (_, i) => <span key={i} data-filled={i < next.days} />)}
      </div>
    </>
  );
}
