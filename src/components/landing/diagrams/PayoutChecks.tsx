import { Check, CircleUserRound, Files, FileText, TrendingUp } from "lucide-react";
import IntegrationMark from "@/components/IntegrationMark";
import { creator, hook, status } from "../samplePayouts";
import s from "../Features.module.css";

const holds = [
  [FileText, creator.devon, status.missing],
  [Files, creator.lena, "Repeat file"],
  [TrendingUp, creator.tessa, "View spike under audit"],
] as const;

export function HeldLines() {
  return (
    <div className={s.report}>
      <div className={s.heading}>Friday payout file <span className={s.held}>Held</span></div>
      <ul>
        {holds.map(([Icon, handle, reason]) => (
          <li key={handle}>
            <Icon size={17} aria-hidden />
            <span>{handle}</span>
            <span>{reason}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DecisionUpdates() {
  return (
    <div className={s.report}>
      <div className={s.heading}>{hook.file} <span className={s.approved}>{status.approved}</span></div>
      <ul>
        {(["slack", "discord", "airtable"] as const).map(name => (
          <li key={name}>
            <IntegrationMark name={name} />
            <span className={s.provider} translate="no">{name}</span>
            <span><Check size={15} aria-hidden />{name === "airtable" ? "Record updated" : "Sent"}</span>
          </li>
        ))}
        <li><CircleUserRound size={17} aria-hidden />Creator portal<span className={s.approved}>{status.paid}</span></li>
      </ul>
    </div>
  );
}

const views = "M0 60L22 53 40 58 62 50 84 54 101 51 120 55 144 44 166 52 196 46 210 49 228 39 245 42 264 35 280 41 297 32 312 36 330 6 345 19 361 17 380 24 400 15";

export function BonusHold() {
  return (
    <div className={s.bonus}>
      <div className={s.heading}>View milestone <span className={s.held}>Held for audit</span></div>
      <svg viewBox="0 0 400 72" preserveAspectRatio="none" role="img" aria-label="A sharp spike in views triggers a bonus review">
        <defs>
          <linearGradient id="views-fill" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".32" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M0 18H400M0 40H400M0 62H400" stroke="var(--border)" />
        <path d={views + "V72H0Z"} fill="url(#views-fill)" />
        <path d={views} stroke="currentColor" strokeWidth="2" fill="none" />
        <path d="M330 12V70" stroke="currentColor" strokeDasharray="3 4" />
        <circle cx="330" cy="6" r="4" fill="var(--bg)" stroke="currentColor" strokeWidth="2" />
      </svg>
    </div>
  );
}
