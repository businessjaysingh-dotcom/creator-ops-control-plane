"use client";

import { useIsPresent } from "motion/react";
import { Maximize, Minimize, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";

function timecode(seconds: number) {
  return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
}

export function playbackSpace(event: KeyboardEvent) {
  if (event.key !== " " || event.defaultPrevented || event.isComposing ||
    event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return false;
  const target = event.target as HTMLElement | null;
  if (target?.closest(".qa-list button[aria-current=true]")) return true;
  return !target?.isContentEditable && !target?.closest("input:not([type=range]), textarea, select, button, summary, a, [role=textbox]");
}

export function seekTime(key: string, time: number, duration: number) {
  if (key === "Home") return 0;
  if (key === "End") return duration;
  if (key === "ArrowRight" || key === "ArrowUp") return Math.min(duration, time + 1);
  if (key === "ArrowLeft" || key === "ArrowDown") return Math.max(0, time - 1);
}

export default function ReviewPlayer({ player, src, title, poster }: {
  player: RefObject<HTMLVideoElement | null>; src: string; title: string; poster: string | null;
}) {
  const present = useIsPresent();
  const frame = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!present) return;
    const video = player.current;
    function keydown(event: KeyboardEvent) {
      if (!video) return;
      if (playbackSpace(event)) {
        event.preventDefault();
        if (!event.repeat) toggle(video);
        return;
      }
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      const target = event.target as HTMLElement | null;
      if (event.defaultPrevented || event.isComposing || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey ||
        target?.isContentEditable || target?.closest("input, textarea, select, button, [role=textbox], .qa-list") ||
        !Number.isFinite(video.duration)) return;
      const next = seekTime(event.key, video.currentTime, video.duration);
      if (next === undefined) return;
      event.preventDefault();
      video.currentTime = next;
    }
    const changed = () => setFullscreen(document.fullscreenElement === frame.current);
    document.addEventListener("keydown", keydown);
    document.addEventListener("fullscreenchange", changed);
    return () => {
      document.removeEventListener("keydown", keydown);
      document.removeEventListener("fullscreenchange", changed);
      video?.pause();
    };
  }, [player, present]);

  function toggle(video: HTMLVideoElement) {
    if (!video.paused) return video.pause();
    setError("");
    video.play().catch(reason => {
      if (reason.name !== "AbortError") setError("Playback failed. Try opening the full video.");
    });
  }

  function seek(seconds: number) {
    if (!player.current || !duration) return;
    player.current.currentTime = seconds;
    setTime(seconds);
  }

  async function expand() {
    const video = player.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    setError("");
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (frame.current?.requestFullscreen) await frame.current.requestFullscreen();
      else if (video?.webkitEnterFullscreen) video.webkitEnterFullscreen();
      else setError("Fullscreen is unavailable. Open the full video instead.");
    } catch {
      setError("Could not change fullscreen mode.");
    }
  }

  return (
    <div ref={frame} className="qa-player" inert={!present}>
      <div className="qa-frame">
        <video ref={player} src={src} poster={poster ?? undefined} aria-label={title} playsInline preload="metadata"
          onClick={event => toggle(event.currentTarget)}
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
          onVolumeChange={event => setMuted(event.currentTarget.muted)}
          onDurationChange={event => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
          onTimeUpdate={event => setTime(event.currentTarget.currentTime)}
          onError={() => setError("Video unavailable. Try opening the full video.")} />
        {error && <p role="alert" className="absolute top-3 rounded-lg bg-black/90 p-3 text-sm">{error}</p>}
        <ReviewTransport playing={playing} muted={muted} fullscreen={fullscreen} duration={duration} time={time}
          seek={seek} expand={expand} play={() => player.current && toggle(player.current)}
          mute={() => { if (player.current) player.current.muted = !player.current.muted; }} />
      </div>
    </div>
  );
}

export function ReviewTransport({ playing, muted, fullscreen, duration, time, play, mute, expand, seek }: {
  playing: boolean; muted: boolean; fullscreen: boolean; duration: number; time: number;
  play: () => void; mute: () => void; expand: () => void; seek: (seconds: number) => void;
}) {
  const progress = duration ? Math.min(100, time / duration * 100) : 0;
  const PlayIcon = playing ? Pause : Play;
  const SoundIcon = muted ? VolumeX : Volume2;
  const ScreenIcon = fullscreen ? Minimize : Maximize;
  return (
    <div className="qa-transport">
      <input type="range" min={0} max={duration} step="any" disabled={!duration} value={time}
        aria-label="Seek video" aria-valuetext={timecode(time)} onChange={event => seek(event.currentTarget.valueAsNumber)}
        style={{ backgroundImage: `linear-gradient(to right, var(--focus) ${progress}%, rgb(255 255 255 / 40%) ${progress}%)` }}
        onKeyDown={event => {
          const next = seekTime(event.key, time, duration);
          if (next === undefined) return;
          event.preventDefault();
          seek(next);
        }} />
      <div className="flex items-center">
        <button type="button" className="cr-press" aria-label={playing ? "Pause" : "Play"}
          onClick={play}><PlayIcon size={17} fill="currentColor" /></button>
        <span className="mr-auto whitespace-nowrap text-sm font-medium tabular-nums">
          {timecode(time)}{duration > 0 && <span className="text-white/80"> / {timecode(duration)}</span>}
        </span>
        <button type="button" className="cr-press" aria-label={muted ? "Unmute" : "Mute"}
          onClick={mute}>
          <SoundIcon size={18} />
        </button>
        <button type="button" className="cr-press" aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
          onClick={expand}><ScreenIcon size={17} /></button>
      </div>
    </div>
  );
}
