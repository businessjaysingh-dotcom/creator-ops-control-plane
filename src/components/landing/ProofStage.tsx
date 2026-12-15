"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { animateMini as animate, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import { DURATION_REVEAL, DURATION_UI, EASE_OUT } from "./motion";
import { rows } from "./samplePayouts";
import type { Decision } from "../SamplePlayer";
import DeviceFrame from "../DeviceFrame";
import SampleVideo from "./SampleVideo";
import useRecordingMode from "./useRecordingMode";
import Image from "next/image";
import { ArrowRight, Building2, CalendarDays, Check, ChevronRight, Clock3, Download, Eye, FileSpreadsheet, Film, Info, Layers, Sparkles, UserRound, Users, Wallet, type LucideIcon } from "lucide-react";
import s from "./ProofStage.module.css";

const sections = [
  ["Daily QA", Film], ["Friday close", Wallet], ["Watchlist", Eye],
  ["Spark codes", Sparkles], ["Roster", Users],
] as const;

type Alternate = Exclude<typeof sections[number][0], "Friday close">;
type SampleRow = [title: string, detail: string, status: string, icon: LucideIcon, tone?: "success" | "warning"];

function sampleView(name: Alternate, decision: Decision): {
  badge: string;
  metrics: [string, number][];
  items: SampleRow[];
  note: string;
} {
  switch (name) {
    case "Daily QA": {
      const approved = decision === "Approved";
      const pending = decision === "Needs review";
      return {
        badge: "Review queue",
        metrics: [["Needs review", pending ? 2 : 1], ["Approved", approved ? 2 : 1], ["Fix requested", decision === "Fix requested" ? 1 : 0]],
        items: [
          ["Creator hook, take 2", "@maya.ugc · Q4 Launch", decision, Film, approved ? "success" : undefined],
          ["Phone shoot", "@kai.creates · Q4 Launch", "Needs review", Film],
          ["Packing demo", "@ari.ugc · Q4 Launch", "Approved", Film, "success"],
        ],
        note: pending ? "Review the hook to preview Discord and Airtable updates."
          : decision + " · Posted to Discord · Synced to Airtable",
      };
    }
    case "Watchlist":
      return {
        badge: "Live posts",
        metrics: [["Awaiting post", 2], ["Missing", 1], ["Held for audit", 1]],
        items: [
          ["@kai.creates", "Q4 Launch · Waiting for a link", "Approved to post", Clock3],
          ["@devon.ugc", "Q4 Launch · Post unavailable", "Missing or private", Eye],
          ["@tessa.ugc", "Q4 Launch · View milestone", "Held for audit", Layers, "warning"],
          ["@ari.ugc", "Q4 Launch · Waiting for a link", "Approved to post", Clock3],
        ],
        note: "View milestone bonuses stay on hold until the audit is complete.",
      };
    case "Spark codes":
      return {
        badge: "Spark Ads",
        metrics: [["Tracked", 4], ["Due in 7 days", 1], ["Expired", 0]],
        items: [
          ["Hook", "@maya.ugc · Q4 Launch", "Expires in 3 days", Clock3],
          ["Phone shoot", "@kai.creates · Q4 Launch", "Expires in 9 days", CalendarDays],
          ["Packing", "@ari.ugc · Q4 Launch", "Expires in 14 days", CalendarDays],
          ["Launch teaser", "@tessa.ugc · Q4 Launch", "Expires in 21 days", CalendarDays],
        ],
        note: "Spark codes expiring within 7 days are flagged for review.",
      };
    case "Roster":
      return {
        badge: "Creators",
        metrics: [["Creators", 4], ["W-9 verified", 3], ["Missing W-9", 1]],
        items: [
          ["@maya.ugc", "Q4 Launch · Wise", "W-9 verified", UserRound],
          ["@devon.ugc", "Q4 Launch · Wise", "W-9 missing", UserRound],
          ["@tessa.ugc", "Q4 Launch · Dots", "W-9 verified", UserRound],
          ["@ari.ugc", "Q4 Launch · Dots", "W-9 verified", UserRound],
        ],
        note: "Payouts wait for a verified W-9, even when clips are approved.",
      };
  }
}

function SampleView({ name, icon: Icon, decision, onDecision }: {
  name: Alternate;
  icon: LucideIcon;
  decision: Decision;
  onDecision: (decision: Decision) => void;
}) {
  const { badge, metrics, items, note } = sampleView(name, decision);
  const synced = name === "Daily QA" && decision !== "Needs review";
  return (
    <div className={s.sampleView}>
      <div className={s.week}>
        <strong className={s.panelTitle}><Icon size={17} aria-hidden />{name}</strong>
        <span className={s.chip}>{badge}</span>
      </div>
      <div className={s.summary}>
        {metrics.map(([label, count]) => <span key={label}><b>{count}</b>{label}</span>)}
      </div>
      <ul className={s.rows}>
        {items.map(([title, detail, status, RowIcon, tone], index) => (
          <li key={title} className={s.row}>
            <RowIcon size={18} aria-hidden />
            <div><strong>{title}</strong><p>{detail}</p></div>
            <span className={s.chip} data-tone={tone}>{status}</span>
            {name === "Daily QA" && index === 0 && (
              <div className={s.decisions} role="group" aria-label={title}>
                <button type="button" aria-pressed={decision === "Approved"} onClick={() => onDecision("Approved")}>Approve</button>
                <button type="button" aria-pressed={decision === "Fix requested"} onClick={() => onDecision("Fix requested")}>Request fix</button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className={s.inspector} role="status">
        {synced ? <Check size={16} aria-hidden /> : <Info size={16} aria-hidden />}
        <p>{note}</p>
      </div>
    </div>
  );
}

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
  const [decision, setDecision] = useState<Decision>("Needs review");
  const panels = useRef<HTMLDivElement>(null);
  const previousView = useRef(view);
  const [current, ViewIcon] = sections[view];
  const pending = decision === "Needs review" ? 2 : 1;
  const Tab = motion?.button ?? "button";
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

  useLayoutEffect(() => {
    if (previousView.current === view) return;
    previousView.current = view;
    const panel = panels.current?.querySelector(friday ? `.${s.close}` : `.${s.sampleView}`);
    if (!panel || reduced) return;
    const animations = Array.from(panel.querySelectorAll("li"), (row, index) =>
      animate(row, { opacity: [0, 1], transform: ["translateY(10px)", "none"] },
        { duration: .26, delay: index * .04, ease: EASE_OUT }));
    return () => animations.forEach(animation => animation.cancel());
  }, [view, friday, reduced]);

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
        <strong className={s.panelTitle}><CalendarDays size={17} aria-hidden />Week of Dec 7</strong>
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
              {index === 0 && <Image className={s.thumb} src="/demo/sample.jpg" alt="" width={360} height={640} unoptimized />}
              <span><strong>{handle}</strong> · {item}</span>
              <span className={s.chip} data-status={status}><Icon size={13} aria-hidden />{status}</span>
              <span className={s.reason}>{reason}</span>
              {proof && control(proof, `Why is ${handle} held?`)}
            </li>
          );
        })}
      </ul>
      <div className={s.fileStrip}>
        <FileSpreadsheet size={15} aria-hidden />
        <span>Wise.csv / Dots.csv · 2 ready ($2,140) · 3 held</span>
      </div>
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
          <div className={s.window}>
            <div className={s.chrome}>
              <span className={s.workspace}><Building2 size={15} aria-hidden />Sample Agency</span>
              <span className={s.route}><ChevronRight size={15} aria-hidden />{current}</span>
              <span className={s.label} id="sample-label">Sample data</span>
              <span className={s.export}><Download size={14} aria-hidden />Export CSV</span>
            </div>
            <ol className={s.flow} aria-label="Clip to payout">
              <li>1. Clip uploaded</li>
              <li><ArrowRight size={15} aria-hidden />2. Approved in Daily QA</li>
              <li><ArrowRight size={15} aria-hidden />3. Ready in Friday CSV</li>
            </ol>
            <div className={s.sidebar} role="tablist" aria-orientation="vertical" aria-label="Workspace views">
              {sections.map(([title, Icon], index) => (
                <Tab key={title} type="button" role="tab" id={`workspace-tab-${index}`}
                  aria-controls="workspace-panel" aria-selected={view === index}
                  tabIndex={view === index ? 0 : -1} disabled={recording}
                  {...(motion && !reduced ? { whileTap: { scale: .98 } } : {})}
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
                        transition={reduced ? { duration: 0 } : { type: "spring", duration: .35, bounce: .15 }} />
                    : <span aria-hidden className={s.pill} />)}
                  <Icon size={17} aria-hidden />{title}
                </Tab>
              ))}
            </div>
            <figure className={s.clip}>
              <div className={s.queue}><Film size={15} aria-hidden />Daily QA · {pending} pending</div>
              <DeviceFrame size="full">
                <SampleVideo ref={video} loop preload="none" failed={failed} onFailure={() => setFailed(true)} />
              </DeviceFrame>
              <figcaption>
                <strong>Creator hook, take 2</strong>
                <span className={s.linkBadge}>
                  @maya.ugc · {current === "Daily QA" && decision !== "Approved"
                    ? decision
                    : <><span>Approved</span><ArrowRight size={13} aria-hidden />Friday CSV</>}
                </span>
              </figcaption>
            </figure>
            <div ref={panels} className={s.panels} role="tabpanel" id="workspace-panel" aria-labelledby={`workspace-tab-${view}`}>
              <div className={s.payout} inert={!friday}>{payout}</div>
              {current !== "Friday close" && (
                <SampleView key={current} name={current} icon={ViewIcon} decision={decision} onDecision={setDecision} />
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
