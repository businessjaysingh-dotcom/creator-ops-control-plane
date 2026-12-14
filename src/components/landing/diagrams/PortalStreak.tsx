import s from "../Features.module.css";

export default function PortalStreak() {
  return (
    <div className={s.streak}>
      <div>Posting streak <span>14 / 21 days</span></div>
      <div className={s.squares}>
        {Array.from({ length: 21 }, (_, i) => <span key={i} data-filled={i < 14} />)}
      </div>
    </div>
  );
}
