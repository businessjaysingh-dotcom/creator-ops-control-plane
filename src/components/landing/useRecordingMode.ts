import { useReducedMotion } from "motion/react";
import { useEffect, useState, type RefObject } from "react";

const timeline = [
  [0, "poster"],
  [800, "play"],
  [1000, "hook"],
  [3000, "marker"],
  [4500, "disclosure"],
  [6000, "press"],
  [6180, "approved"],
] as const;

export type Phase = "loading" | typeof timeline[number][1];

export default function useRecordingMode(video: RefObject<HTMLVideoElement | null>) {
  const [reduced, setReduced] = useState(useReducedMotion());
  const [phase, setPhase] = useState<Phase>();
  const [guides, setGuides] = useState(false);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const record = query.get("record") === "1";
    const clip = video.current;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number;

    function startTake() {
      if (!clip) return;
      // Anchor every cue and every loop to the same clock to avoid accumulating drift.
      const start = performance.now();
      const step = (index: number, cycle: number) => {
        const [, next] = timeline[index];
        setPhase(next);
        if (next === "poster" && cycle > 0) clip.load();
        if (next === "play") clip.play().catch(() => {});
        if (next === "press") clip.pause();

        const upcoming = (index + 1) % timeline.length;
        const offset = upcoming === 0 ? cycle + 8000 : cycle;
        const due = start + offset + timeline[upcoming][0];
        timer = window.setTimeout(() => step(upcoming, offset), due - performance.now());
      };
      step(0, 0);
    }

    function sync() {
      setReduced(preference.matches);
      if (!record || !clip) return;
      setGuides(query.get("safe") === "1");
      clearTimeout(timer);
      clip.removeEventListener("canplaythrough", startTake);
      clip.pause();
      if (preference.matches) {
        setPhase("approved");
        return;
      }

      // Keep network and decoder startup outside the first timed loop.
      setPhase("loading");
      clip.addEventListener("canplaythrough", startTake, { once: true });
      clip.preload = "auto";
      clip.load();
    }

    sync();
    preference.addEventListener("change", sync);
    return () => {
      clearTimeout(timer);
      clip?.removeEventListener("canplaythrough", startTake);
      preference.removeEventListener("change", sync);
    };
  }, [video]);

  return { phase, guides, reduced: !!reduced };
}
