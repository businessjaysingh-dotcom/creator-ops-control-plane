import { Check } from "lucide-react";
import s from "../Features.module.css";

export default function PortalStreak() {
  return (
    <div className={s.portal}>
      <dl>
        <div><dt>Pending</dt><dd>$420</dd></div>
        <div><dt>Paid</dt><dd>$1,680</dd></div>
      </dl>
      <div>
        <div className={s.metric}>Posting streak <span>Day 14 of 21</span></div>
        <div className={s.squares} aria-hidden>
          {Array.from({ length: 21 }, (_, i) => <span key={i} data-filled={i < 14} />)}
        </div>
      </div>
      <div className={s.metric}>Hook.mp4 <span className={s.approved}><Check size={14} aria-hidden />Approved</span></div>
    </div>
  );
}
