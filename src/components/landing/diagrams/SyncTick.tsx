import IntegrationMark from "@/components/IntegrationMark";
import s from "../Features.module.css";

export default function SyncTick() {
  return (
    <div className={s.rows}>
      {(["discord", "airtable"] as const).map(name => (
        <div key={name}>
          <span><IntegrationMark name={name} />{name === "discord" ? "Discord #submissions" : "Airtable row"}</span>
          <svg width="16" height="16" viewBox="0 0 16 16" stroke="var(--success)" strokeWidth="1.5" fill="none">
            <circle pathLength="1" strokeDasharray="1" cx="8" cy="8" r="6" />
            <path pathLength="1" strokeDasharray="1" d="M5 8l2 2 4-4" />
          </svg>
        </div>
      ))}
    </div>
  );
}
