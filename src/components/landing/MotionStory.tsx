"use client";

import { useEffect, useRef, useState } from "react";
import { useInView, useMotionValueEvent, useScroll } from "motion/react";
import { ArrowRight, FileSpreadsheet, Files, FolderLock, Link2, MessagesSquare, UserRound } from "lucide-react";
import { BatchSummary } from "./diagrams/BatchToCsv";
import PortalStreak from "./diagrams/PortalStreak";
import AmbientLayer from "./AmbientLayer";
import s from "./MotionStory.module.css";

const beats = [
  ["The problem", "Every Friday, the same scramble.", "A clip in Drive. A question in Discord. A spreadsheet that still needs checking."],
  ["One link", "One link replaces the pile.", "Creators send a video or paste a Drive link. Each clip arrives with its creator and campaign attached."],
  ["How it works", "Follow one clip to Friday.", "Check the upload, review the clip and see which lines make the payout file."],
  ["The result", "A calm Friday for you. Clear status for creators.", "Your team closes the batch. Creators can see their own clip status and earnings."],
] as const;

const clutter = [
  [MessagesSquare, "Discord DMs", "where's my money?"],
  [FolderLock, "Drive", "Access requested"],
  [FileSpreadsheet, "Spreadsheet", "payouts_FINAL_v2"],
  [UserRound, "@devon.ugc", "W-9 missing"],
  [Files, "Duplicate files", "Hook.mp4 · Renamed.mp4"],
] as const;

function Scramble() {
  return (
    <ul className={s.pile}>
      {clutter.map(([Icon, label, detail]) => (
        <li key={label}>
          <div className={s.fragment}>
            <Icon size={19} aria-hidden />
            <div><span>{label}</span><strong>{detail}</strong></div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Intake() {
  return (
    <div className={s.linkScene}>
      <a className={s.intake} href="/submit">
        <Link2 size={22} aria-hidden />/submit<ArrowRight size={20} aria-hidden />
      </a>
      <span>One agency intake link</span>
    </div>
  );
}

function Stage({ index, active }: { index: number; active: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const near = useInView(ref, { margin: "96px 0px" });
  const visible = active && near;
  return (
    <div ref={ref} className={s.stage} data-beat={index + 1} data-visible={visible}>
      <div className={s.backdrop} aria-hidden>
        {visible && (index === 0 || index === 3) && <AmbientLayer scene={index === 0 ? "edit" : "studio"} />}
      </div>
      <div className={s.stageTop}>
        <span>0{index + 1} / 04</span><span className={s.sample}>Sample data</span>
      </div>
      {index === 0 && <Scramble />}
      {index === 1 && <Intake />}
      {index === 2 && <div><BatchSummary /></div>}
      {index === 3 && <PortalStreak />}
    </div>
  );
}

const desktop = "(min-width: 861px) and (prefers-reduced-motion: no-preference)";
const stops = [0, .2, .36, .8];

function beatAt(progress: number) {
  return stops.reduce((current, start, i) => progress >= start ? i : current, 0);
}

export default function MotionStory() {
  const track = useRef<HTMLElement>(null);
  const [pinned, setPinned] = useState(false);
  const [beat, setBeat] = useState(0);
  const { scrollYProgress } = useScroll({ target: track, offset: ["start 64px", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", value => setBeat(beatAt(value)));

  useEffect(() => {
    const media = matchMedia(desktop);
    const sync = () => {
      setPinned(media.matches);
      setBeat(beatAt(scrollYProgress.get()));
    };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [scrollYProgress]);

  function goTo(index: number) {
    const el = track.current;
    if (!el) return;
    const top = scrollY + el.getBoundingClientRect().top - 64;
    scrollTo(0, top + (el.offsetHeight - innerHeight + 64) * (stops[index] + .02));
  }

  return (
    <section ref={track} id="motion-story" className={s.story} data-current={beat + 1} aria-label="From upload to Friday close">
      <div className={s.pin} data-skip-reveal>
        <div className={s.layout}>
          <nav className={s.rail} aria-label="Friday workflow">
            {beats.map(([name], i) => (
              <button type="button" key={name} aria-current={beat === i ? "step" : undefined} onClick={() => goTo(i)}>
                <span>0{i + 1}</span>{name}
              </button>
            ))}
          </nav>
          {beats.map(([name, title, body], index) => (
            <article key={name} className={s.beat} data-active={beat === index} inert={pinned && beat !== index}>
              <div className={s.copy}>
                <span className={s.kicker}>0{index + 1} / {name}</span>
                <h2>{title}</h2>
                <p>{body}</p>
              </div>
              <Stage index={index} active={!pinned || beat === index} />
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
