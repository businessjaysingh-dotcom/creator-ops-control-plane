"use client";

import { useRef, useState } from "react";
import { MotionConfig } from "motion/react";
import SamplePlayer, { type Decision } from "./SamplePlayer";
import { buttonStyle } from "./Ui";
import s from "./LandingHeroShowcase.module.css";

export default function LandingHeroShowcase() {
  const video = useRef<HTMLVideoElement>(null);
  const [decision, setDecision] = useState<Decision>("Needs review");

  function review(next: Decision) {
    const clip = video.current;
    clip?.pause();
    if (next === "Needs review" && clip?.currentTime) clip.currentTime = 0;
    setDecision(next);
  }

  return (
    <MotionConfig reducedMotion="user">
      <section id="demo" aria-labelledby="sample-title" className={s.demo}>
        <SamplePlayer video={video} decision={decision} />
        <h2 id="sample-title">Serum hook, take 2</h2>
        <p>Sample skincare campaign</p>
        <div className={s.buttons}>
          <button className={buttonStyle()} onClick={() => review("Approved")}>Approve</button>
          <button className={buttonStyle("secondary")} onClick={() => review("Fix requested")}>Request fix</button>
        </div>
        <button className={s.reset} onClick={() => review("Needs review")}>Reset</button>
      </section>
    </MotionConfig>
  );
}
