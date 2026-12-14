import Image from "next/image";
import { CalendarDays, Check, Clock3, Eye, Film, Info, Layers, Sparkles, Users, Wallet } from "lucide-react";
import s from "./ProofStage.module.css";

const sections = [
  ["Daily QA", Film], ["Friday close", Wallet], ["Watchlist", Eye],
  ["Spark codes", Sparkles], ["Roster", Users],
] as const;

const rows = [
  ["@maya.ugc", "base video", "Ready", "QA approved · W-9 verified"],
  ["@devon.ugc", "2 videos", "Held", "Missing W-9. Stays out of the CSV"],
  ["@tessa.ugc", "view milestone", "Held", "Hold for audit before bonus pays"],
  ["@kai.creates", "post", "Held", "On watchlist · No live post link yet"],
  ["@lena.films", "renamed.mp4", "Blocked", "Blocked at upload · Same SHA-256"],
  ["@ari.ugc", "base video", "Ready", "QA approved · W-9 verified"],
] as const;
const icons = { Ready: Check, Held: Clock3, Blocked: Layers };

export default function ProofStage() {
  return (
    <div className={s.track}>
      <section className={s.stage} aria-labelledby="sample-label">
        <p className={s.label} id="sample-label">Sample data</p>
        <div className={s.window}>
          <ul className={s.sidebar}>
            {sections.map(([title, Icon]) => (
              <li key={title} data-current={title === "Friday close"}>
                <Icon size={17} aria-hidden />{title}
              </li>
            ))}
          </ul>
          <figure className={s.clip}>
            <video poster="/demo/sample.jpg" muted playsInline loop preload="none"
              aria-label="Silent sample clip of a creator showing a skincare product">
              <source src="/demo/sample.webm" type="video/webm" />
              <source src="/demo/sample.mp4" type="video/mp4" />
            </video>
            <figcaption>
              <strong>Serum hook, take 2</strong>
              @maya.ugc · Sample skincare campaign
            </figcaption>
          </figure>
          <div className={s.close}>
            <div className={s.week}>
              <h2><CalendarDays size={17} aria-hidden />Week of Dec 7</h2>
              <span>Draft batch</span>
            </div>
            <div className={s.summary}>
              <span><b>$2,140</b>Ready</span>
              <span><b>$1,490</b>Held</span>
              <span><b>1</b>Duplicate blocked this week</span>
            </div>
            <ul className={s.rows}>
              {rows.map(([handle, item, status, reason], index) => {
                const Icon = icons[status];
                return (
                  <li key={handle} className={s.row} data-active={index === 1}>
                    {index === 0 && <Image className={s.thumb} src="/demo/sample.jpg" alt="" width={720} height={1280} unoptimized />}
                    <span className={s.detail}>
                      <span><strong>{handle}</strong> · {item}</span>
                      <span className={s.reason}>{reason}</span>
                    </span>
                    <span className={s.chip} data-status={status}><Icon size={13} aria-hidden />{status}</span>
                  </li>
                );
              })}
            </ul>
            <div className={s.inspector}>
              <Info size={16} aria-hidden />
              <p><strong>Why held?</strong> No verified W-9 on file. Approved clips wait until it is.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
