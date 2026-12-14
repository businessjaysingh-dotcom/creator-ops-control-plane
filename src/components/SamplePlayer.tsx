"use client";

import { MessageCircle, Pause, Play } from "lucide-react";
import { AnimatePresence, animateMini as animate, useMotionValue, useMotionValueEvent, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { Status } from "./Ui";
import Swap from "./landing/Swap";
import { EASE_OUT } from "./landing/motion";
import s from "./SamplePlayer.module.css";

export type Decision = "Needs review" | "Approved" | "Fix requested";

const cues = [
  { at: 1, label: "Hook", comments: {
    "Needs review": "Check the first second",
    "Approved": "Hook cleared",
    "Fix requested": "Show the product sooner",
  } },
  { at: 6, label: "Disclosure", comments: {
    "Needs review": "Check the #ad timing",
    "Approved": "Disclosure reviewed",
    "Fix requested": "Add a clear #ad disclosure",
  } },
];

const duration = 10;
const timecode = (seconds: number) => "0:" + String(Math.floor(seconds)).padStart(2, "0");

type PlayerProps = {
  video: RefObject<HTMLVideoElement | null>;
  decision: Decision;
};

export default function SamplePlayer({ video, decision }: PlayerProps) {
  const card = useRef<HTMLDivElement>(null);
  const pausedByUser = useRef(false);
  const initialPreference = useReducedMotion();
  const [reduced, setReduced] = useState(initialPreference);
  const track = useRef<HTMLDivElement>(null);
  const progress = useMotionValue(0);
  useMotionValueEvent(progress, "change", value => {
    track.current?.style.setProperty("--progress", String(value));
  });
  const [mounted, setMounted] = useState(false);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const cue = time < cues[1].at ? cues[0] : cues[1];
  const tone = decision === "Approved" ? "success" : decision === "Fix requested" ? "warning" : "neutral";

  useEffect(() => {
    if (!playing) return;
    let frame: number;
    function tick() {
      if (!video.current) return;
      progress.set(video.current.currentTime / duration);
      frame = requestAnimationFrame(tick);
    }
    tick();
    return () => cancelAnimationFrame(frame);
  }, [playing, progress, video]);

  useEffect(() => {
    setMounted(true);
    const el = card.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.querySelectorAll("[data-marker]").forEach((marker, i) =>
        animate(marker, { opacity: [0, 1], ...(reduce ? {} : { transform: ["scale(.6)", "scale(1)"] }) },
          { ease: EASE_OUT, duration: reduce ? 0.12 : 0.18, delay: 0.3 + i * 0.06 }));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Keep the preference current if it changes while the page is open.
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(preference.matches);
    sync();
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const clip = video.current;
    if (!clip || !card.current) return;
    if (reduced) clip.pause();
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < 0.5) clip.pause();
      else if (reduced === false && !pausedByUser.current && decision === "Needs review") {
        // If browser policy blocks autoplay, leave the manual Play control available.
        clip.play().catch(() => {});
      }
    }, { threshold: 0.5 });
    observer.observe(card.current);
    return () => observer.disconnect();
  }, [video, reduced, decision]);

  function seek(seconds: number) {
    const clip = video.current;
    if (!clip) return;
    pausedByUser.current = true;
    clip.pause();
    // A manual seek can be the first interaction with the reduced-motion poster.
    if (!clip.readyState) clip.preload = "auto";
    clip.currentTime = seconds;
    setTime(seconds);
  }

  function toggle() {
    const clip = video.current;
    if (!clip) return;
    if (failed) {
      setFailed(false);
      clip.load();
    }
    pausedByUser.current = !clip.paused;
    if (clip.paused) {
      clip.play().catch(error => {
        if (error.name !== "AbortError") setFailed(true);
      });
    } else clip.pause();
  }

  return (
    <div className={s.bezel} data-tone={tone} ref={card}>
      <video ref={video} poster="/demo/sample.jpg" preload="none" playsInline muted loop
        aria-label="Silent sample clip of a creator showing a skincare product"
        onTimeUpdate={({ currentTarget }) => {
          setTime(currentTarget.currentTime);
          if (currentTarget.paused) progress.set(currentTarget.currentTime / duration);
        }}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onError={() => setFailed(true)}>
        <source src="/demo/sample.webm" type="video/webm" />
        <source src="/demo/sample.mp4" type="video/mp4" />
      </video>
      <div className={s.badges}>
        <span role="status" className="sr-only">{decision}</span>
        <div className={s.swap} aria-hidden="true">
          <AnimatePresence mode="popLayout" initial={false}>
            <Swap key={decision} reduced={!!reduced} initial={mounted}>
              <Status tone={tone}>{decision}</Status>
            </Swap>
          </AnimatePresence>
        </div>
        <span className={s.sample}>Sample</span>
      </div>
      <div className={s.controls}>
        {failed ? <p role="alert">Playback unavailable. Try again.</p> : (
          <div className={s.swap}>
            <AnimatePresence mode="popLayout" initial={false}>
              <Swap key={cue.at + decision} comment reduced={!!reduced} initial={mounted}>
                <div className={s.comment}>
                  <MessageCircle aria-hidden size={16} />
                  <div><b>{timecode(cue.at)}</b> {cue.label}<br />{cue.comments[decision]}</div>
                </div>
              </Swap>
            </AnimatePresence>
          </div>
        )}
        <div className={s.timeline}>
          {cues.map(({ at, label }) => (
            <button key={at} style={{left: `${at / duration * 100}%`}}
              title={`${timecode(at)} ${label}`} aria-label={`Jump to ${timecode(at)} ${label}`}
              aria-pressed={cue.at === at} onClick={() => seek(at)}><span data-marker /></button>
          ))}
          <div ref={track} className={s.progress} aria-hidden="true"><span /></div>
          <input type="range" min={0} max={duration} step={0.1} value={time}
            aria-label="Seek sample video" aria-valuetext={timecode(time)}
            onChange={(event) => seek(event.target.valueAsNumber)} />
        </div>
        <div className={s.playback}>
          <button onClick={toggle} aria-label={failed ? "Retry playback" : playing ? "Pause" : "Play"}>
            {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
          </button>
          <span>{timecode(time)} / {timecode(duration)}</span>
        </div>
      </div>
    </div>
  );
}
