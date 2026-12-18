"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { animateMini as animate } from "motion/react";
import { DURATION_REVEAL, EASE_OUT, REVEAL_OFFSET_Y } from "./motion";

const Playback = createContext({ paused: false, toggle: () => {} });
export const usePlayback = () => useContext(Playback);

export default function Reveal({ className, children }: { className: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPaused(preference.matches);
    sync();
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (paused) return;
    const viewport = { once: true, amount: 0.1 };
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const item = entry.target;
        if (viewport.once) observer.unobserve(item);
        // Sections start visible. Direct links always show the destination immediately.
        if (item.closest(":target") || matchMedia("(prefers-reduced-motion: reduce)").matches) continue;
        animate(item, { opacity: [0.65, 1], transform: ["translateY(" + REVEAL_OFFSET_Y + "px)", "none"] },
          { ease: EASE_OUT, duration: DURATION_REVEAL });
      }
    }, { threshold: viewport.amount });
    root.current?.querySelectorAll("main > section:not(#how), #stack").forEach(section => observer.observe(section));
    return () => observer.disconnect();
  }, [paused]);

  return (
    <Playback.Provider value={{ paused, toggle: () => setPaused(value => !value) }}>
      <div ref={root} className={className} data-paused={paused}>{children}</div>
    </Playback.Provider>
  );
}
