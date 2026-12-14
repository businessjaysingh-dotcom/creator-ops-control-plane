"use client";

import { LockKeyhole, MessageCircle, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import s from "./SamplePlayer.module.css";

export type Decision = "Needs review" | "Approved" | "Fix requested";

export const cues = [
  { at: 2, label: "Hook", comments: {
    "Needs review": "Check the opening shot",
    "Approved": "Opening shot cleared",
    "Fix requested": "Show the cup sooner",
  } },
  { at: 14, label: "Disclosure / Compliance", comments: {
    "Needs review": "Check disclosure timing",
    "Approved": "Disclosure reviewed",
    "Fix requested": "Add a clear disclosure",
  } },
];

const duration = 28;
export const start = 4;
export const timecode = (seconds: number) => "0:" + String(Math.floor(seconds)).padStart(2, "0");

type ReviewControls = {
  video: RefObject<HTMLVideoElement | null>;
  decision: Decision;
  activeCue: number;
  onCue: (index: number) => void;
  onTime: (time: number) => void;
};

export default function SamplePlayer(props: ReviewControls | { className: string }) {
  const localVideo = useRef<HTMLVideoElement>(null);
  const review = "video" in props ? props : undefined;
  const video = review?.video ?? localVideo;
  const decision = review?.decision ?? "Needs review";
  const [time, setTime] = useState(start);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  // Metadata may already be available by the time React hydrates.
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const initialize = () => { el.currentTime = start; };
    if (el.readyState >= 1) initialize();
    el.addEventListener("loadedmetadata", initialize);
    return () => el.removeEventListener("loadedmetadata", initialize);
  }, [video]);

  const activeCue = review?.activeCue ?? cues.findIndex(({ at }) => time >= at && time < at + 4);
  const cue = cues[activeCue];

  function jump(index: number) {
    if (review) return review.onCue(index);
    if (!video.current) return;
    video.current.pause();
    video.current.currentTime = cues[index].at;
  }

  function toggle() {
    const el = video.current;
    if (!el) return;
    if (failed) {
      setFailed(false);
      el.load();
    }
    if (el.paused) {
      el.play().catch(error => {
        if (error.name !== "AbortError") setFailed(true);
      });
    } else el.pause();
  }

  return (
    <div className={"className" in props ? props.className : s.stage}>
      <div className={s.bezel}>
        <video ref={video} src="/demo/morning.mp4" poster="/demo/morning.jpg" preload="metadata"
          playsInline muted aria-label="Silent sample of a morning coffee routine"
          onTimeUpdate={(event) => {
            const seconds = event.currentTarget.currentTime;
            setTime(seconds);
            review?.onTime(seconds);
          }}
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
          onError={() => setFailed(true)}
        />
        <span className={s.badge} title="Public sample of the private review experience">
          <LockKeyhole size={13} aria-hidden /> 9:16 · Private R2
        </span>
        <div className={s.controls}>
          {failed ? <p role="alert">Playback unavailable. Try again.</p> : cue && (
            <div className={s.comment} role="status">
              <MessageCircle aria-hidden size={16} />
              <span><b>{timecode(cue.at)}</b> {decision}<br />{cue.comments[decision]}</span>
            </div>
          )}
          <div className={s.timeline}>
            <input type="range" min={0} max={duration} step={0.1} value={time}
              aria-label="Seek sample video" aria-valuetext={timecode(time)}
              style={{background: `linear-gradient(to right, var(--btn-bg) ${time / duration * 100}%, var(--border-control) 0) center / 100% 4px no-repeat`}}
              onChange={(event) => {
                const next = event.target.valueAsNumber;
                if (video.current) video.current.currentTime = next;
                setTime(next);
                review?.onTime(next);
              }} />
            {cues.map(({ at, label }, index) => (
              <button key={at} style={{left: `${at / duration * 100}%`}}
                title={`${timecode(at)} ${label}`} aria-label={`Jump to ${timecode(at)} ${label}`}
                aria-pressed={activeCue === index} onClick={() => jump(index)} />
            ))}
          </div>
          <div className={s.playback}>
            <button onClick={toggle} aria-label={failed ? "Retry playback" : playing ? "Pause" : "Play"}>
              {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
            </button>
            <span>{timecode(time)} / {timecode(duration)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
