import s from "../Features.module.css";

const codes = [
  ["@maya.ugc", 3],
  ["@ari.ugc", 9],
  ["@kai.creates", 14],
] as const;

export default function SparkRadar() {
  return (
    <div className={s.radar}>
      {codes.map(([handle, days]) => (
        <div key={handle} className={s.metric}>
          <strong>{handle}</strong>
          <span className={s.expiry}>Expires in {days} days</span>
        </div>
      ))}
    </div>
  );
}
