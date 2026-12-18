"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDownToLine, Files, Fingerprint, LockKeyhole, MessageSquare } from "lucide-react";
import { hook, portal, renamed, status } from "./samplePayouts";
import { hookHash } from "./clipHashes";
import { storyStops } from "./motion";
import ClipLoop from "./ClipLoop";
import { DemoExports, DemoLedger, type Review } from "./DemoLedger";
import { ReviewControls } from "./ProofStage";
import s from "./MotionStory.module.css";

const beats = [
  ["The problem", "Every Friday, the same scramble.", "Two filenames. One clip. Cadence catches the duplicate before it reaches the review queue."],
  ["One link", "One link replaces the pile.", "Creators send a video or paste a Drive link. Each clip arrives with its creator and campaign attached."],
  ["How it works", "Follow one clip to Friday.", "An approved clip still needs a verified tax form. Held earnings stay out of the payout file."],
  ["The result", "A calm Friday for you. Clear status for creators.", "Your team closes the batch. Creators can see their own clip status and earnings."],
] as const;

function Uploads() {
  return (
    <div className={s.pile}>
      <div className={s.message}><MessageSquare size={15} />{hook.handle}<span>Did this one go through?</span></div>
      {[hook.file, renamed].map((name, i) => (
        <div className={s.upload} key={name}>
          <ClipLoop clip={i ? "renamed" : "hook"} />
          <div>
            <strong>{name}</strong>
            <code><Fingerprint size={14} aria-label="SHA-256" />{hookHash}</code>
            {i ? <span className={s.blocked}>Blocked: same SHA-256</span>
              : <span><ArrowDownToLine size={14} />Upload received</span>}
          </div>
        </div>
      ))}
    </div>
  );
}

function ReviewClip() {
  const [decision, setDecision] = useState<Review>(status.review);
  return (
    <div className={s.review}>
      <ClipLoop clip="hook" />
      <ReviewControls compact value={decision} onChange={setDecision} />
    </div>
  );
}

function Stage({ index }: { index: number }) {
  return (
    <div className={s.stage} data-beat={index + 1}>
      <div className={s.label}>
        <span>{["Clip intake", "Review queue", "Friday Payout Close", "Payout file"][index]}</span>
        Sample data
      </div>
      <div className={s.visual} key={index}>
        {index === 0 && <Uploads />}
        {index === 1 && <ReviewClip />}
        {index === 2 && <DemoLedger checks />}
        {index === 3 && <>
          <DemoExports />
          <div className={s.portal}>
            <div><LockKeyhole size={16} /> Creator portal <span>{hook.handle}</span></div>
            <div><Files size={16} />{hook.file}<span>{status.approved}</span></div>
            <div>Pending payout <b>{portal.pending}</b></div>
          </div>
        </>}
      </div>
    </div>
  );
}

const desktop = "(min-width: 960px) and (prefers-reduced-motion: no-preference)";
const header = 64;
const number = (index: number) => String(index + 1).padStart(2, "0");

export default function MotionStory() {
  const track = useRef<HTMLElement>(null);
  const [pinned, setPinned] = useState(false);
  const [beat, setBeat] = useState(0);

  useEffect(() => {
    const media = matchMedia(desktop);
    const section = track.current!;
    function update() {
      if (!media.matches) return;
      const { top, height } = section.getBoundingClientRect();
      const progress = (header - top) / (height - innerHeight + header);
      setBeat(storyStops.reduce((current, stop, i) => progress >= stop ? i : current, 0));
    }
    function sync() {
      setPinned(media.matches);
      update();
    }
    sync();
    media.addEventListener("change", sync);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      media.removeEventListener("change", sync);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update);
    };
  }, []);

  function jump(index: number) {
    const { top, height } = track.current!.getBoundingClientRect();
    scrollTo({ top: scrollY + top - header + (height - innerHeight + header) * (storyStops[index] + 0.01), behavior: "instant" });
  }

  return (
    <section ref={track} id="how" className={s.story} data-current={beat + 1} aria-label="From upload to Friday close">
      <div className={s.pin}>
        {beats.map(([name, title, body], index) => pinned && index !== beat ? null : (
          <article className={s.beat} key={pinned ? "active" : name}>
            <div>
              <div className={s.copySlot} key={index}>
                <span>{number(index)} / 04 · {name}</span>
                <h2>{title}</h2>
                <p>{body}</p>
              </div>
              {pinned && <nav aria-label="Friday workflow">
                {beats.map(([label], i) => (
                  <button type="button" aria-current={index === i ? "step" : undefined} key={label}
                    aria-label={number(i) + " " + label} onClick={() => jump(i)}>{number(i)}</button>
                ))}
              </nav>}
            </div>
            <Stage index={index} />
          </article>
        ))}
      </div>
    </section>
  );
}
