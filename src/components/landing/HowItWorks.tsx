"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, animateMini as animate, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import { Check, CopyX, FileSpreadsheet, Link2 } from "lucide-react";
import dynamic from "next/dynamic";
import type { Decision } from "../SamplePlayer";
import { buttonStyle } from "../Ui";
import { EASE_OUT } from "./motion";
import s from "./HowItWorks.module.css";

const SamplePlayer = dynamic(() => import("../SamplePlayer"), {
  loading: () => <div className={s.poster} />,
});

const steps = [
  {
    title: "Collect",
    body: "Share one intake link. Creators upload the video file or paste a Drive link. Repeat files are blocked before anyone reviews them.",
  },
  {
    title: "Review",
    body: "Watch the clip in Daily QA, jump to flagged moments, then approve or request a fix. Discord and Airtable update on their own.",
  },
  {
    title: "Close Friday",
    body: "Approve the batch. Earnings post to each creator's portal, held creators stay out, and you download the Wise or Dots CSV.",
  },
];

function Collect() {
  return (
    <div className={s.intake}>
      <div className={s.link}><Link2 size={18} />Agency intake link<span>/submit</span></div>
      <div className={s.film} aria-hidden="true">
        {["Serum.mp4", "Morning.mp4", "Routine.mp4", "Renamed.mp4"].map(name => (
          <div key={name}><i /><span>{name}</span></div>
        ))}
      </div>
      <p><CopyX size={16} />Duplicate blocked <span>SHA-256</span></p>
    </div>
  );
}

function Review({ reduced, ready, active = true }: { reduced: boolean; ready: boolean; active?: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [decision, setDecision] = useState<Decision>("Needs review");
  useLayoutEffect(() => {
    if (!active) video.current?.pause();
  }, [active]);
  function decide(next: Decision) {
    video.current?.pause();
    setDecision(next);
  }
  return (
    <div className={s.review}>
      <figure>
        {ready ? <SamplePlayer video={video} decision={decision} reduced={reduced || !active} /> : <div className={s.poster} />}
        <figcaption>Sample clip</figcaption>
      </figure>
      <div className={s.actions}>
        <strong>Serum hook, take 2</strong>
        <button className={buttonStyle()} onClick={() => decide("Approved")}>Approve</button>
        <button className={buttonStyle("secondary")} onClick={() => decide("Fix requested")}>Request fix</button>
        <span role="status">{decision === "Approved" && <><Check size={16} />Posted to Discord</>}</span>
      </div>
    </div>
  );
}

function CloseFriday() {
  return (
    <div className={s.batch}>
      <strong>Week of Dec 7</strong>
      <div><span>Ready</span><b>$2,140</b></div>
      <div><span>Held</span><b>$1,490</b></div>
      <p>{["Wise.csv", "Dots.csv"].map(file => <span key={file}><FileSpreadsheet size={16} />{file}</span>)}</p>
    </div>
  );
}

function DesktopFrames({ active, reduced, ready }: { active: number; reduced: boolean; ready: boolean }) {
  // Avoid shipping desktop motion layers to phones or during the initial hero paint.
  const [motion, setMotion] = useState<typeof import("motion/react").motion>();
  useEffect(() => {
    if (ready) void import("motion/react").then(module => setMotion(() => module.motion));
  }, [ready]);

  const transition = { duration: reduced ? 0 : .45, ease: EASE_OUT };
  const visible = { opacity: 1, scale: 1, filter: "blur(0px)" };
  const hidden = { opacity: 0, scale: reduced ? 1 : .98, filter: "blur(0px)" };
  const outgoing = { ...hidden, filter: reduced ? "blur(0px)" : "blur(4px)" };

  return (
    <div className={s.frame}>
      <span className={s.label}>Sample data</span>
      {!motion ? <Collect /> : <>
        <AnimatePresence initial={false} mode="popLayout">
          {active !== 1 && (
            <motion.div key={active} className={s.layer} role="group" aria-label={`Sample data: ${steps[active].title}`}
              initial={hidden} animate={visible} exit={outgoing} transition={transition}
              style={{ pointerEvents: "none" }}>
              {active === 0 ? <Collect /> : <CloseFriday />}
            </motion.div>
          )}
        </AnimatePresence>
        <motion.div className={s.layer} role="group" aria-label="Sample data: Review"
          initial={false} animate={active === 1 ? visible : outgoing}
          transition={active === 1 ? { ...transition, filter: { duration: 0 } } : transition}
          inert={active !== 1} style={{ pointerEvents: active === 1 ? "auto" : "none" }}>
          <Review reduced={reduced} ready={ready} active={active === 1} />
        </motion.div>
      </>}
    </div>
  );
}

export default function HowItWorks({ className }: { className: string }) {
  const track = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  const [reduced, setReduced] = useState(useReducedMotion());
  const [ready, setReady] = useState(false);
  const [stacked, setStacked] = useState(true);
  const [active, setActive] = useState(0);
  const { scrollYProgress } = useScroll({ target: track, offset: ["start 120px", "end end"] });

  useEffect(() => {
    const desktop = matchMedia("(min-width: 1024px) and (min-height: 720px)");
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setStacked(!desktop.matches);
      setReduced(preference.matches);
    };
    sync();
    desktop.addEventListener("change", sync);
    preference.addEventListener("change", sync);
    const approach = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setReady(true);
      approach.disconnect();
    }, { rootMargin: "640px 0px" });
    if (track.current) approach.observe(track.current);
    return () => {
      approach.disconnect();
      desktop.removeEventListener("change", sync);
      preference.removeEventListener("change", sync);
    };
  }, []);

  useMotionValueEvent(scrollYProgress, "change", progress => {
    if (stacked || reduced) return;
    if (fill.current) fill.current.style.transform = `scaleY(${progress})`;
    setActive(Math.min(2, Math.floor(progress * 3)));
  });

  useLayoutEffect(() => {
    const root = track.current;
    if (!root || !ready || reduced || !stacked) return;
    const animations: ReturnType<typeof animate>[] = [];

    // Each stacked frame gets its own entrance, including the tall review player.
    const observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        const copy = target.classList.contains(s.copy);
        const from = copy ? "translateX(-16px)" : "translateY(44px) scale(.94)";
        animations.push(animate(target, {
          opacity: [0, 1], transform: [from, "none"],
        }, { duration: .56, ease: EASE_OUT }));

        const items = target.querySelectorAll(`.${s.film} > div, .${s.batch} > div, .${s.batch} p span, .${s.actions}`);
        items.forEach((item, i) => {
          animations.push(animate(item, {
            opacity: [0, 1], transform: ["translateY(22px)", "none"],
          }, { duration: .4, delay: .08 + i * .07, ease: EASE_OUT }));
        });
      }
    }, { rootMargin: "0px 0px -6% 0px" });

    root.querySelectorAll(`.${s.copy}, .${s.frame}`).forEach(el => observer.observe(el));
    return () => {
      observer.disconnect();
      animations.forEach(animation => animation.cancel());
      // Remove committed styles when switching between the stacked and pinned layouts.
      root.querySelectorAll<HTMLElement>(`.${s.copy}`).forEach(copy => {
        copy.style.removeProperty("opacity");
        copy.style.removeProperty("transform");
      });
    };
  }, [stacked, ready, reduced]);

  function select(index: number) {
    const el = track.current;
    if (!el) return;
    if (reduced) {
      setActive(index);
      return;
    }
    const start = window.scrollY + el.getBoundingClientRect().top - 120;
    window.scrollTo(0, start + (el.offsetHeight - innerHeight + 120) * (index + 0.5) / 3);
  }

  return (
    <section id="how" className={`${className} ${s.section}`} aria-labelledby="how-title">
      <p className={s.eyebrow}>How it works</p>
      <h2 id="how-title">From upload to payout file in three steps</h2>
      <p className={s.lead}>Follow one clip from the creator&apos;s phone to Friday&apos;s CSV.</p>
      <div className={s.track} ref={track} data-ready={ready} data-skip-reveal>
        <div className={s.pin}>
          <div className={s.rail} aria-hidden><div ref={fill} /></div>
          {steps.map(({ title, body }, i) => (
            <div key={title} className={s.step} data-current={i === active}>
              <div className={s.copy}>
                <h3><span>0{i + 1}</span>{title}</h3>
                <p>{body}</p>
                {!stacked && <button aria-label={title} aria-pressed={active === i} onClick={() => select(i)} />}
              </div>
              {stacked && <div className={s.frame} role="group" aria-label={`Sample data: ${title}`}>
                <span className={s.label}>Sample data</span>
                {i === 0 ? <Collect /> : i === 1 ? <Review ready={ready} reduced={!!reduced} /> : <CloseFriday />}
              </div>}
            </div>
          ))}
          {!stacked && <DesktopFrames active={active} ready={ready} reduced={!!reduced} />}
        </div>
      </div>
      <p className={s.note}>Cadence never moves money. You send payments in Wise or Dots.</p>
    </section>
  );
}
