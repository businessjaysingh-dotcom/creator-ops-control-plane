import { hook, portal, status, streak } from "../samplePayouts";
import { Check } from "lucide-react";
import s from "../Features.module.css";

export default function PortalStreak() {
  return (
    <div className={s.portal}>
      <dl>
        <div><dt>Pending</dt><dd>{portal.pending}</dd></div>
        <div><dt>{status.paid}</dt><dd>{portal.paid}</dd></div>
      </dl>
      <div>
        <div className={s.metric}>Posting streak <span>Day {streak.day} of {streak.length}</span></div>
        <div className={s.squares} aria-hidden>
          {Array.from({ length: streak.length }, (_, i) => <span key={i} data-filled={i < streak.day} />)}
        </div>
      </div>
      <div className={s.metric}>{hook.file} <span className={s.approved}><Check size={14} aria-hidden />{status.approved}</span></div>
    </div>
  );
}
