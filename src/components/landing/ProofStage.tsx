"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { AnimatePresence, animateMini as animate, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import { DURATION_REVEAL, DURATION_UI, EASE_OUT } from "./motion";
import SampleVideo from "./SampleVideo";
import useRecordingMode from "./useRecordingMode";
import Image from "next/image";
import { CalendarDays, Check, Clock3, Eye, Film, Info, Layers, Sparkles, Users, Wallet } from "lucide-react";
import s from "./ProofStage.module.css";

const sections = [
  ["Daily QA", Film], ["Friday close", Wallet], ["Watchlist", Eye],
  ["Spark codes", Sparkles], ["Roster", Users],
] as const;

const samples = {
  "Daily QA": [
    ["Serum hook, take 2", "@maya.ugc", "neutral"],
    ["Payout link", "@maya.ugc · Skincare Q4", "neutral"],
    ["Discord", "Synced", "success"],
    ["Airtable", "Synced", "success"],
  ],
  Watchlist: [
    ["@kai.creates", "Awaiting publication", "neutral"],
    ["@devon.ugc", "Missing proof link", "neutral"],
    ["@tessa.ugc", "View milestone on hold", "warning"],
  ],
  "Spark codes": [
    ["Serum", "Expires in 3 days", "warning"],
    ["Cleanser", "9 days", "neutral"],
    ["Moisturizer", "14 days", "neutral"],
  ],
  Roster: [
    ["@maya.ugc · Wise", "W-9 verified", "success"],
    ["@devon.ugc · Wise", "W-9 missing", "warning"],
    ["@tessa.ugc · Dots", "W-9 verified", "success"],
    ["@ari.ugc · Dots", "W-9 verified", "success"],
  ],
} as const;

function SampleView({ name }: { name: keyof typeof samples }) {
  return (
    <div className={s.sampleView}>
      <h2>{name}</h2>
      <ul>
        {samples[name].map(([item, label, tone]) => (
          <li key={item}>
            <strong>{item}</strong>
            <span data-tone={tone}>{label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const rows = [
  ["@maya.ugc", "base video", "Ready", "QA approved · W-9 verified"],
  ["@devon.ugc", "2 videos", "Held", "Missing W-9. Stays out of the CSV"],
  ["@tessa.ugc", "view milestone", "Held", "Hold for audit before bonus pays"],
  ["@kai.creates", "post", "Held", "On watchlist · No live post link yet"],
  ["@lena.films", "renamed.mp4", "Blocked", "Blocked at upload · Same SHA-256"],
  ["@ari.ugc", "base video", "Ready", "QA approved · W-9 verified"],
] as const;
const icons = { Ready: Check, Held: Clock3, Blocked: Layers };

type Proof = "w9" | "audit" | "summary";
const explanations = {
  w9: <><strong>Why held?</strong> No verified W-9 on file. Approved clips wait until it is.</>,
  audit: "View milestone bonuses wait for an audit.",
  summary: "Ready lines export as one Wise or Dots CSV row per creator.",
};

function ScrollScene({ track, stage, onStep }: {
  track: RefObject<HTMLDivElement | null>;
  stage: RefObject<HTMLElement | null>;
  onStep: (step: Proof | "intro") => void;
}) {
  // Measure the untransformed track. The tilt opens during entry, before any pin.
  const { scrollYProgress: entry } = useScroll({ target: track, offset: ["start 80%", "start 18%"] });
  const { scrollYProgress: story } = useScroll({ target: track, offset: ["start 30%", "end 83%"] });
  const step = useTransform(story, progress =>
    progress <= 0 ? "intro" : progress < 0.35 ? "w9" : progress < 0.68 ? "audit" : "summary");

  // Only change React state at a cue boundary. The tilt follows scroll directly.
  useMotionValueEvent(entry, "change", value => stage.current?.style.setProperty("--flat", String(value)));
  useMotionValueEvent(step, "change", onStep);
  useEffect(() => {
    const element = stage.current;
    element?.style.setProperty("--flat", String(entry.get()));
    onStep(step.get());
    return () => { element?.style.removeProperty("--flat"); };
  }, [stage, entry, step, onStep]);
  return null;
}

export function ProofReprise() {
  return (
    <div className={s.stage}>
      <div className={s.week}>
        <strong>Week of Dec 7</strong>
        <span>Sample data</span>
      </div>
      <ul className={s.rows}>
        {rows.slice(0, 2).map(([handle, item, status]) => {
          const Icon = icons[status];
          return (
            <li className={s.row} key={handle}>
              <span><strong>{handle}</strong> · {item}</span>
              <span className={s.chip} data-status={status}><Icon size={13} />{status}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function ProofStage() {
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const inspector = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const { phase, reduced, guides } = useRecordingMode(video, "proof", failed);
  const recording = !!phase;
  const [step, setStep] = useState<Proof | "intro">("intro");
  const [selected, setSelected] = useState<Proof | null>(null);
  // Keep the first render identical on the server and client, then apply the device preference.
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const scrolling = mounted && !reduced && !recording;

  // A tap takes priority over auto-selection while the inspector scrolls into view.
  useEffect(() => {
    if (!selected || !scrolling) return;
    const resume = () => setSelected(null);
    window.addEventListener("wheel", resume, { passive: true });
    window.addEventListener("touchmove", resume, { passive: true });
    window.addEventListener("resize", resume);
    return () => {
      window.removeEventListener("wheel", resume);
      window.removeEventListener("touchmove", resume);
      window.removeEventListener("resize", resume);
    };
  }, [selected, scrolling]);

  useEffect(() => {
    if (!recording) return;
    track.current?.scrollIntoView({ block: "center" });
  }, [recording]);

  useEffect(() => {
    const panel = stage.current?.querySelector(`.${s.window}`);
    if (!panel || !scrolling) return;
    let entrance: ReturnType<typeof animate> | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      entrance = animate(panel, {
        transform: ["translateY(40px)", "none"],
      }, { duration: DURATION_REVEAL, ease: EASE_OUT });
    });
    observer.observe(panel);
    return () => { observer.disconnect(); entrance?.cancel(); };
  }, [scrolling]);

  useEffect(() => {
    const clip = video.current;
    if (!clip || !scrolling) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio >= 0.4) clip.play().catch(() => {});
      else clip.pause();
    }, { threshold: 0.4 });
    observer.observe(clip);
    return () => {
      observer.disconnect();
      clip.pause();
      if (clip.isConnected) clip.load();
    };
  }, [scrolling, failed]);

  const [view, setView] = useState(1);
  const [frozen, setFrozen] = useState<typeof step | null>(null);
  const [motion, setMotion] = useState<typeof import("motion/react").motion>();
  const current = sections[view][0];
  const friday = current === "Friday close";

  useEffect(() => {
    const wide = matchMedia("(min-width: 960px)");
    const sync = () => {
      if (wide.matches) {
        void import("motion/react").then(module => setMotion(() => module.motion));
      } else {
        setView(1);
        setFrozen(null);
      }
    };
    sync();
    wide.addEventListener("change", sync);
    return () => wide.removeEventListener("change", sync);
  }, []);

  function choose(next: number) {
    setFrozen(next === 1 && !friday ? null : frozen ?? (step === "intro" ? "w9" : step));
    setView(next);
  }

  const transition = { duration: reduced ? 0 : .45, ease: EASE_OUT };
  const visible = { opacity: 1, scale: 1, filter: "blur(0px)" };
  const hidden = { opacity: 0, scale: reduced ? 1 : .98, filter: "blur(0px)" };
  const outgoing = { ...hidden, filter: reduced ? "blur(0px)" : "blur(4px)" };

  const scripted = phase === "w9" || phase === "audit" || phase === "summary" ? phase : null;
  const scrollStep = frozen ?? step;
  const automatic = mounted && reduced ? "w9" : scrollStep === "intro" ? null : scrollStep;
  const active = recording ? scripted : selected ?? automatic;
  useLayoutEffect(() => {
    const text = inspector.current?.querySelector("p");
    if (!text || !friday || reduced || !active) return;
    const timing = { duration: DURATION_UI, ease: EASE_OUT };
    const copy = animate(text, { opacity: [0, 1], transform: ["translateY(14px)", "none"] }, timing);
    const highlight = stage.current?.querySelector<HTMLElement>(`[data-active=true] > .${s.highlight}`);
    const cue = highlight && animate(highlight, {
      opacity: [0, 1], transform: ["scaleX(.7)", "none"],
    }, timing);
    return () => {
      copy.cancel();
      cue?.cancel();
      // A finished animation leaves inline styles that override the next row state.
      highlight?.style.removeProperty("opacity");
      highlight?.style.removeProperty("transform");
    };
  }, [active, reduced, friday]);

  function control(proof: Proof, label: string) {
    if (recording) return null;
    return (
      <button type="button" className={s.inspect} aria-label={label} aria-controls="proof-inspector"
        aria-pressed={active === proof} onClick={() => {
          setSelected(proof);
          inspector.current?.scrollIntoView({ block: "nearest" });
        }} />
    );
  }

  const payout = (
    <div className={s.close}>
      <div className={s.week}>
        <h2><CalendarDays size={17} aria-hidden />Week of Dec 7</h2>
        <span>Draft batch</span>
      </div>
      <div className={s.summary} data-active={active === "summary"}>
        <i aria-hidden className={s.highlight} />
        <span><b>$2,140</b>Ready</span>
        <span><b>$1,490</b>Held</span>
        <span><b>1</b>Duplicate blocked this week</span>
        {control("summary", "Inspect payout summary")}
      </div>
      <ul className={s.rows}>
        {rows.map(([handle, item, status, reason], index) => {
          const Icon = icons[status];
          const proof = index === 1 ? "w9" : index === 2 ? "audit" : null;
          return (
            <li key={handle} className={s.row} data-active={!!proof && active === proof}>
              {proof && <i aria-hidden className={s.highlight} />}
              {index === 0 && <Image className={s.thumb} src="/demo/sample.jpg" alt="" width={720} height={1280} unoptimized />}
              <span><strong>{handle}</strong> · {item}</span>
              <span className={s.chip} data-status={status}><Icon size={13} aria-hidden />{status}</span>
              <span className={s.reason}>{reason}</span>
              {proof && control(proof, `Why is ${handle} held?`)}
            </li>
          );
        })}
      </ul>
      <div id="proof-inspector" ref={inspector} className={s.inspector} role="status">
        <Info size={16} aria-hidden />
        <p>{active ? explanations[active] : "Scroll to see why each line is ready or held."}</p>
      </div>
    </div>
  );

  return (
    <div className={s.track} ref={track} data-recording={phase}>
      {scrolling && <ScrollScene track={track} stage={stage} onStep={setStep} />}
      {guides && <div aria-hidden="true" data-safe-guides />}
      <div className={s.sticky}>
        <section ref={stage} className={s.stage} aria-labelledby="sample-label">
          <p className={s.label} id="sample-label">Sample data</p>
          <div className={s.window}>
            <div className={s.sidebar} role="tablist" aria-orientation="vertical" aria-label="Workspace views">
              {sections.map(([title, Icon], index) => (
                <button key={title} type="button" role="tab" id={`workspace-tab-${index}`}
                  aria-controls="workspace-panel" aria-selected={view === index}
                  tabIndex={view === index ? 0 : -1} disabled={recording}
                  onClick={() => choose(index)}
                  onKeyDown={event => {
                    const next = new Map([
                      ["ArrowDown", (index + 1) % sections.length],
                      ["ArrowUp", (index + sections.length - 1) % sections.length],
                      ["Home", 0], ["End", sections.length - 1],
                    ]).get(event.key);
                    if (next === undefined) return;
                    event.preventDefault();
                    choose(next);
                    document.getElementById(`workspace-tab-${next}`)?.focus({ preventScroll: true });
                  }}>
                  {view === index && (motion
                    ? <motion.span aria-hidden className={s.pill} layoutId={reduced ? undefined : "proofstage-nav"}
                        transition={{ duration: reduced ? 0 : .22, ease: EASE_OUT }} />
                    : <span aria-hidden className={s.pill} />)}
                  <Icon size={17} aria-hidden />{title}
                </button>
              ))}
            </div>
            <figure className={s.clip}>
              <SampleVideo ref={video} loop preload="none" failed={failed} onFailure={() => setFailed(true)} />
              <figcaption>
                <strong>Serum hook, take 2</strong>
                @maya.ugc · Sample skincare campaign
              </figcaption>
            </figure>
            <div className={s.panels} role="tabpanel" id="workspace-panel" aria-labelledby={`workspace-tab-${view}`}>
              {!motion ? payout : <>
                <motion.div className={s.payout} initial={false} animate={friday ? visible : outgoing}
                  transition={friday ? { ...transition, filter: { duration: 0 } } : transition}
                  inert={!friday} style={{ pointerEvents: friday ? "auto" : "none" }}>
                  {payout}
                </motion.div>
                <AnimatePresence initial={false} mode="popLayout">
                  {current !== "Friday close" && (
                    <motion.div key={current} className={s.alternate} initial={hidden}
                      animate={visible} exit={outgoing} transition={transition}>
                      <SampleView name={current} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </>}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
