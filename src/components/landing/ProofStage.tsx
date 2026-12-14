"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { animateMini as animate, useMotionValueEvent, useScroll, useTransform } from "motion/react";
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
        transform: ["translateY(36px) scale(.96)", "none"], opacity: [.45, 1],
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

  const scripted = phase === "w9" || phase === "audit" || phase === "summary" ? phase : null;
  const automatic = mounted && reduced ? "w9" : step === "intro" ? null : step;
  const active = recording ? scripted : selected ?? automatic;
  useLayoutEffect(() => {
    const text = inspector.current?.querySelector("p");
    if (!text || reduced || !active) return;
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
  }, [active, reduced]);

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

  return (
    <div className={s.track} ref={track} data-recording={phase}>
      {scrolling && <ScrollScene track={track} stage={stage} onStep={setStep} />}
      {guides && <div aria-hidden="true" data-safe-guides />}
      <div className={s.sticky}>
        <section ref={stage} className={s.stage} aria-labelledby="sample-label">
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
              <SampleVideo ref={video} loop preload="none" failed={failed} onFailure={() => setFailed(true)} />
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
          </div>
        </section>
      </div>
    </div>
  );
}
