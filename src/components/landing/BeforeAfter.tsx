"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, animateMini as animate, useReducedMotion } from "motion/react";
import { DURATION_UI, EASE_OUT } from "./motion";
import Swap from "./Swap";
import s from "./BeforeAfter.module.css";

const comparisons = [
  {
    today: "Creators send clips through Google Forms or Typeform, and someone matches files to names by hand.",
    cadence: "Creators upload to one link. Each clip lands in your workspace tied to the creator and campaign.",
  },
  {
    today: "Drive links expire or lose access, so the clip is gone when the client asks for it.",
    cadence: "Clips go straight to private Cloudflare R2 storage, up to 250 MB each, with a Drive or URL fallback.",
  },
  {
    today: "The same clip comes back under a new name and gets paid twice.",
    cadence: "Every file gets a SHA-256 fingerprint. The same file under a new name is blocked.",
  },
  {
    today: "Feedback is buried in Discord threads and nobody is sure which version was approved.",
    cadence: "Approve or request a fix next to the video. The result posts to Discord and updates Airtable.",
  },
  {
    today: "Friday means a spreadsheet, a calculator and hoping nobody is missing a W-9.",
    cadence: "Friday Payout Close holds anyone without a verified W-9 and exports a Wise or Dots CSV.",
  },
];

type Side = "today" | "cadence";

function Panel({ side, reduced }: { side: Side; reduced: boolean }) {
  const panel = useRef<HTMLDivElement>(null);
  const today = side === "today";
  useEffect(() => {
    const el = panel.current;
    if (!el || reduced) return;
    const animations: ReturnType<typeof animate>[] = [];
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      el.querySelectorAll(today ? "li" : "path").forEach((item, index) => {
        const frames = today
          ? { transform: ["translateY(16px)", "none"], opacity: [0, 1] }
          : { strokeDashoffset: [1, 0] };
        animations.push(animate(item, frames, {
          delay: index * (today ? .07 : .12), duration: today ? .48 : .28, ease: EASE_OUT,
        }));
      });
    }, { threshold: 0.15 });
    observer.observe(el);
    return () => { observer.disconnect(); animations.forEach(animation => animation.cancel()); };
  }, [reduced, today]);

  return (
    <div ref={panel} className={today ? s.today : s.cadence}>
      <h3>{today ? "Today" : "With Cadence Ops"}</h3>
      <ul>
        {comparisons.map(pair => (
          <li key={pair.today}>
            {!today && <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
              <path d="m3 10 4 4 10-10" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                strokeLinejoin="round" pathLength="1" strokeDasharray="1" />
            </svg>}
            {pair[side]}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function BeforeAfter({ className }: { className: string }) {
  const [side, setSide] = useState<Side>("today");
  const [mobile, setMobile] = useState(false);
  const [reduced, setReduced] = useState(useReducedMotion());
  useEffect(() => {
    const narrow = matchMedia("(max-width: 767px)");
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setMobile(narrow.matches);
      setReduced(preference.matches);
    };
    sync();
    narrow.addEventListener("change", sync);
    preference.addEventListener("change", sync);
    return () => {
      narrow.removeEventListener("change", sync);
      preference.removeEventListener("change", sync);
    };
  }, []);

  return (
    <section id="before-after" className={`${className} ${s.section}`} aria-labelledby="comparison-title">
      <p className={s.eyebrow}>Why agencies switch</p>
      <h2 id="comparison-title">Friday should not depend on a spreadsheet</h2>
      <div role="group" aria-label="Compare workflows" className={s.toggle} data-skip-reveal>
        <button aria-pressed={side === "today"} onClick={() => setSide("today")}>Today</button>
        <button aria-pressed={side === "cadence"} onClick={() => setSide("cadence")}>With Cadence Ops</button>
      </div>
      <div className={s.panels} data-skip-reveal>
        {mobile ? (
          <AnimatePresence mode="popLayout" initial={false}>
            <Swap key={side} reduced={!!reduced} initial duration={DURATION_UI}>
              <Panel side={side} reduced={!!reduced} />
            </Swap>
          </AnimatePresence>
        ) : (
          <>
            <Panel side="today" reduced={!!reduced} />
            <Panel side="cadence" reduced={!!reduced} />
          </>
        )}
      </div>
    </section>
  );
}
