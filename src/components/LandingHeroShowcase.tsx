"use client";

import { useRef, useState } from "react";
import SamplePlayer, { type Decision } from "./SamplePlayer";
import { buttonStyle } from "./Ui";
import useRecordingMode from "./landing/useRecordingMode";
import s from "./LandingHeroShowcase.module.css";

export default function LandingHeroShowcase() {
  const video = useRef<HTMLVideoElement>(null);
  const [decision, setDecision] = useState<Decision>("Needs review");

  const { phase, guides, reduced } = useRecordingMode(video);
  const approved = phase === "press" || phase === "approved";
  const status = phase ? (approved ? "Approved" : "Needs review") : decision;

  function review(next: Decision) {
    const clip = video.current;
    clip?.pause();
    if (next === "Needs review" && clip?.currentTime) clip.currentTime = 0;
    setDecision(next);
  }

  return (
    <section id="demo" aria-labelledby="sample-title" className={s.demo} data-recording={phase}>
      <SamplePlayer video={video} decision={status} phase={phase} reduced={reduced} />
      <h2 id="sample-title">Serum hook, take 2</h2>
      <p>Sample skincare campaign</p>
      <div className={s.buttons}>
        <button data-pressed={phase === "press" || undefined} className={buttonStyle()} onClick={() => review("Approved")}>Approve</button>
        <button className={buttonStyle("secondary")} onClick={() => review("Fix requested")}>Request fix</button>
      </div>
      <button className={s.reset} onClick={() => review("Needs review")}>Reset</button>
      {guides && <div aria-hidden="true" data-safe-guides />}
    </section>
  );
}
