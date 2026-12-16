import { portal, streak } from "../samplePayouts";
import s from "../Features.module.css";

export default function PortalStreak() {
  return (
    <>
      <div className={s.metric}>Pending pay <span>{portal.pending}</span></div>
      <div className={s.metric}>Posting streak <span>Day {streak.day} of {streak.length}</span></div>
      <div className={s.squares} aria-hidden>
        {Array.from({ length: streak.length }, (_, i) => <span key={i} data-filled={i < streak.day} />)}
      </div>
    </>
  );
}
