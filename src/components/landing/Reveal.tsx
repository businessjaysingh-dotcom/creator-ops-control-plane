"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { animateMini as animate, MotionConfig, useReducedMotion } from "motion/react";
import { DURATION_REVEAL, EASE_OUT, REVEAL_MAX_STAGGER, REVEAL_OFFSET_Y, REVEAL_STAGGER } from "./motion";
import { playDiagram } from "./diagrams/playDiagram";

const viewport = { once: true, amount: 0.25 };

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
        if (intersectionRatio < viewport.amount) continue;
        if (viewport.once) reveal.unobserve(target);
        if (preference.matches) continue;
        const delay = Number(target.getAttribute("data-stagger")) *
          Number(target.parentElement?.dataset.staggerInterval ?? REVEAL_STAGGER);
        const animation = animate(target, {
          opacity: [0, 1], transform: [`translateY(${target.getAttribute("data-offset") ?? REVEAL_OFFSET_Y}px)`, "none"],
        }, { duration: DURATION_REVEAL, ease: EASE_OUT, delay });
        cleanup.push(() => animation.cancel());
      }
    }, { threshold: viewport.amount });

    const diagrams = new IntersectionObserver(entries => {
      for (const { target, intersectionRatio } of entries) {
        if (intersectionRatio < 0.6) continue;
        diagrams.unobserve(target);
        if (!preference.matches) cleanup.push(playDiagram(target));
      }
    }, { threshold: 0.6 });

    main.querySelectorAll(":scope > section, #stack").forEach(section => {
      Array.from(section.children).forEach((child, i) => {
        if (child.hasAttribute("data-skip-reveal")) return;
        const items = child.matches("[data-reveal-list], ol, table")
          ? child.querySelectorAll("article, li, tbody tr") : [child];
        items.forEach((item, j) => {
          const index = item === child ? i : j;
          item.setAttribute("data-stagger", String(Math.min(index, REVEAL_MAX_STAGGER - 1)));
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
