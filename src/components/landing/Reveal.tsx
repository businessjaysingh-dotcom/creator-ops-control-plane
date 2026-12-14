"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { animateMini as animate, MotionConfig, useReducedMotion } from "motion/react";
import { EASE_OUT } from "./motion";
import { playDiagram } from "./diagrams/playDiagram";

export default function Reveal({ className, children }: { className: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const main = root.current?.querySelector("main");
    if (!main || reduced) return;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const cleanup: (() => void)[] = [];

    // Observe short groups individually so a tall grid can reveal even on a phone.
    const reveal = new IntersectionObserver(entries => {
      for (const { target, intersectionRatio } of entries) {
        if (intersectionRatio < 0.3) continue;
        reveal.unobserve(target);
        if (preference.matches) continue;
        const delay = Number(target.getAttribute("data-stagger")) * 0.06;
        const animation = animate(target, {
          opacity: [0, 1], transform: ["translateY(12px)", "none"],
        }, { duration: 0.45, ease: EASE_OUT, delay });
        cleanup.push(() => animation.cancel());
      }
    }, { threshold: 0.3 });

    const diagrams = new IntersectionObserver(entries => {
      for (const { target, intersectionRatio } of entries) {
        if (intersectionRatio < 0.6) continue;
        diagrams.unobserve(target);
        if (!preference.matches) cleanup.push(playDiagram(target));
      }
    }, { threshold: 0.6 });

    main.querySelectorAll(":scope > section, #stack").forEach(section => {
      Array.from(section.children).forEach((child, i) => {
        const items = child.matches("[data-reveal-list], ol, table")
          ? child.querySelectorAll("article, li, tbody tr") : [child];
        items.forEach((item, j) => {
          const index = item === child ? i : j;
          if (index < 5) item.setAttribute("data-stagger", String(index));
          reveal.observe(item);
        });
      });
    });
    main.querySelectorAll("[data-diagram]").forEach(el => diagrams.observe(el));

    function finish() {
      cleanup.splice(0).forEach(cancel => cancel());
    }
    preference.addEventListener("change", finish);
    return () => {
      reveal.disconnect();
      diagrams.disconnect();
      preference.removeEventListener("change", finish);
      finish();
    };
  }, [reduced]);

  return <MotionConfig reducedMotion="user"><div ref={root} className={className}>{children}</div></MotionConfig>;
}
