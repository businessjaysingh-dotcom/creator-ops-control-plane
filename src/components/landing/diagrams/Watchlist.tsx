import { Clock3, Link2Off, Pause } from "lucide-react";
import s from "../Features.module.css";

export default function Watchlist() {
  return (
    <div className={s.rows}>
      <div><span><Clock3 size={16} />Awaiting publication</span></div>
      <div><span><Link2Off size={16} />Missing proof link</span></div>
      <div><span><Pause size={16} />View milestone on hold</span></div>
    </div>
  );
}
