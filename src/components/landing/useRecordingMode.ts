import { useReducedMotion } from "motion/react";
import { useEffect, useState, type RefObject } from "react";

const reviewTimeline = [
  [0, "poster"],
  [800, "play"],
  [1000, "hook"],
  [3000, "marker"],
  [4500, "disclosure"],
  [6000, "press"],
  [6180, "approved"],
] as const;

const proofTimeline = [
  [0, "flat"],
  [1500, "w9"],
  [4000, "audit"],
  [6200, "summary"],
] as const;

export type Phase = "loading" | typeof reviewTimeline[number][1] | typeof proofTimeline[number][1];

export default function useRecordingMode(video: RefObject<HTMLVideoElement | null>, mode: "review" | "proof" = "review", posterOnly = false) {
  const [reduced, setReduced] = useState(useReducedMotion());
  const [phase, setPhase] = useState<Phase>();
  const [guides, setGuides] = useState(false);

  useEffect(() => {
    const timeline = mode === "proof" ? proofTimeline : reviewTimeline;
    const query = new URLSearchParams(window.location.search);
    const record = query.get("record") === "1";
    const clip = video.current;
    const desktop = matchMedia("(min-width: 960px)");
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number;

    function startTake() {
      // Anchor every cue and every loop to the same clock to avoid accumulating drift.
      const start = performance.now();
      const step = (index: number, cycle: number) => {
        const [, next] = timeline[index];
        setPhase(next);
        if (clip && next === "flat" && desktop.matches) {
          clip.currentTime = 0;
          clip.play().catch(() => {});
        }
        if (next === "poster" && cycle > 0) clip?.load();
        if (next === "play") clip?.play().catch(() => {});
        if (next === "press") clip?.pause();

        const upcoming = (index + 1) % timeline.length;
        const offset = upcoming === 0 ? cycle + 8000 : cycle;
        const due = start + offset + timeline[upcoming][0];
        timer = window.setTimeout(() => step(upcoming, offset), due - performance.now());
      };
      step(0, 0);
    }

    function sync() {
      setReduced(preference.matches);
      if (!record) return;
      setGuides(query.get("safe") === "1");
      clearTimeout(timer);
      clip?.removeEventListener("canplaythrough", startTake);
      clip?.pause();
      if (preference.matches) {
        setPhase(mode === "proof" ? "w9" : "approved");
        return;
      }

      if (!clip || posterOnly || (mode === "proof" && !desktop.matches)) {
        startTake();
        return;
      }

      // Keep network and decoder startup outside the first timed loop.
      setPhase("loading");
      clip.addEventListener("canplaythrough", startTake, { once: true });
      clip.preload = "auto";
      clip.load();
    }

    sync();
    if (mode === "proof") desktop.addEventListener("change", sync);
    preference.addEventListener("change", sync);
    return () => {
      clearTimeout(timer);
      clip?.removeEventListener("canplaythrough", startTake);
      desktop.removeEventListener("change", sync);
      preference.removeEventListener("change", sync);
    };
  }, [video, mode, posterOnly]);

  return { phase, guides, reduced: !!reduced };
}
