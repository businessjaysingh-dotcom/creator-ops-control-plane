"use client";

import { useRef, useState } from "react";
import { ArrowRight, Check, MessageCircle, RotateCcw, PanelsTopLeft } from "lucide-react";
import { motion, MotionConfig, useReducedMotion } from "motion/react";
import SamplePlayer, { cues, timecode, start, type Decision } from "./SamplePlayer";
import { buttonStyle, Status } from "./Ui";
import Tabs from "./Tabs";
import ui from "./ui.module.css";
import s from "./LandingHeroShowcase.module.css";

const tabs = ["Review", "Friday payouts", "Creator portal"];

export default function LandingHeroShowcase() {
  return (
    <MotionConfig reducedMotion="user">
      <SampleWorkflow />
    </MotionConfig>
  );
}

function SampleWorkflow() {
  const video = useRef<HTMLVideoElement>(null);
  const reduced = useReducedMotion();
  const [activeCue, setActiveCue] = useState(0);
  const [tab, setTab] = useState(0);
  const [decision, setDecision] = useState<Decision>("Needs review");
  const [verified, setVerified] = useState(true);
  const [posted, setPosted] = useState(false);
  const approved = decision === "Approved";
  const fix = decision === "Fix requested";
  const status = <Status tone={approved ? "success" : "neutral"}>{decision}</Status>;
  const payout = !approved ? "Excluded from batch" : !verified ? "Held" : posted ? "Ready for CSV" : "Eligible";
  const reason = fix ? "The creator needs to resubmit this clip." : !approved ? "Review the clip before adding it to a batch."
    : !verified ? "Missing W-9. This creator’s entire payout stays out of the CSV."
    : posted ? "Earnings posted. Exporting a CSV does not transfer money." : "W-9 verified. Approve the sample batch to post earnings.";

  function seek(seconds: number) {
    if (!video.current) return;
    video.current.pause();
    video.current.currentTime = seconds;
    updateCue(seconds);
  }

  function updateCue(seconds: number) {
    setActiveCue(cues.findIndex(({ at }) => seconds >= at && seconds < at + 4));
  }

  function jump(index: number) {
    seek(cues[index].at);
    if (window.matchMedia("(max-width: 630px)").matches) {
      video.current?.scrollIntoView({ block: "center", behavior: reduced ? "instant" : "smooth" });
    }
  }

  function selectTab(index: number) {
    video.current?.pause();
    setTab(index);
  }

  function show(index: number) {
    selectTab(index);
    document.getElementById(`demo-tab-${index}`)?.focus({ preventScroll: true });
  }

  function review(next: Decision) {
    setDecision(next);
    setPosted(false);
    show(1);
  }

  return (
    <section id="demo" aria-label="Interactive sample" tabIndex={-1} className={`${ui.card} ${s.demo}`}>
      <div className={s.top}>
        <h2><PanelsTopLeft size={18} aria-hidden /> Interactive sample</h2>
        <Tabs id="demo" label="Sample workflow" items={tabs} active={tab} onChange={selectTab} />
        <button onClick={() => { seek(start); setVerified(true); setPosted(false); setDecision("Needs review"); show(0); }}>
          <RotateCcw size={18} aria-hidden /> Reset
        </button>
      </div>
      <p role="status" className="sr-only">{decision}. {payout}. {reason}</p>
      <div className={s.workspace}>
        <SamplePlayer video={video} decision={decision} activeCue={activeCue}
          onCue={jump} onTime={updateCue} />
        {tabs.map((item, i) => (
          <div key={item} id={`demo-panel-${i}`} role="tabpanel" aria-labelledby={`demo-tab-${i}`}
            hidden={i !== tab} className={s.panel}>
            {tab === i && <motion.div className={s.detail}
              initial={reduced ? false : { opacity: 0.8, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduced ? 0 : 0.18, ease: "easeOut" }}>
              {i === 0 && <>
                {status}
                <h3>Morning routine</h3>
                <p>Morning coffee campaign</p>
                <ul>
                  {cues.map(({ at, label }, index) => (
                    <li key={at}>
                      <button aria-pressed={index === activeCue} onClick={() => jump(index)}>
                        <MessageCircle size={18} aria-hidden />
                        <span>{label}</span><b>{timecode(at)}</b>
                      </button>
                    </li>
                  ))}
                </ul>
                <div className={s.buttons}>
                  <button className={buttonStyle()} onClick={() => review("Approved")}><Check size={18} aria-hidden /> Approve</button>
                  <button className={buttonStyle("secondary")} onClick={() => review("Fix requested")}>Request fix</button>
                </div>
              </>}
              {i === 1 && <>
                <Status tone={payout === "Eligible" ? "success" : payout === "Held" ? "warning" : "neutral"}>{payout}</Status>
                <h3>Friday payouts</h3>
                <p>{reason}</p>
                <label>
                  <input type="checkbox" checked={verified} disabled={posted}
                    onChange={(event) => setVerified(event.target.checked)} />
                  W-9 verified
                </label>
                <button className={buttonStyle()} onClick={() => {
                  if (approved && verified) setPosted(true);
                  show(approved ? 2 : 0);
                }}>
                  {!approved ? "Back to review" : !verified || posted ? "View portal" : "Approve sample batch"}
                  <ArrowRight size={18} aria-hidden />
                </button>
              </>}
              {i === 2 && <>
                {status}
                <h3>Morning routine</h3>
                <p>{fix ? "Your clip needs a fix. Submit an updated version for review."
                  : !approved ? "Your clip is waiting for review."
                  : !verified ? "Payout on hold. Your W-9 is missing."
                  : posted ? "Earnings posted to your ledger. Payment is separate."
                  : "Your clip is approved. Earnings will appear after batch approval."}</p>
                <button className={buttonStyle("secondary")} onClick={() => show(approved && !posted ? 1 : 0)}>
                  {approved && !posted ? "View payouts" : "Back to review"}
                </button>
              </>}
            </motion.div>}
          </div>
        ))}
      </div>
      <div className={s.hint}>
        {tab === 0 ? "Select a timestamp to inspect the clip. Public sample footage illustrates private R2 review."
          : tab === 1 && approved && !posted ? "Toggle W-9 verification to compare eligible and held payouts."
          : "Sample only. No records are saved or payments sent."}
      </div>
    </section>
  );
}
