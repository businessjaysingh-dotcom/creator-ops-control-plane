import { status } from "../samplePayouts";
import { Check, LockKeyhole, TriangleAlert } from "lucide-react";
import s from "../Features.module.css";

export default function W9Hold() {
  return (
    <div className={s.rows}>
      <div>Clip review <span className={s.approved}><Check size={14} /> {status.approved}</span></div>
      <div className={s.gate}><i className={s.rule} />Tax documents <span><TriangleAlert size={14} /> {status.missing}</span></div>
      <div>CSV export <span className={s.held}><LockKeyhole size={14} /> {status.held}</span></div>
    </div>
  );
}
