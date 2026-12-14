"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { animateMini as animate, MotionConfig, useReducedMotion } from "motion/react";
import { DURATION_REVEAL, EASE_OUT, REVEAL_MAX_STAGGER, REVEAL_OFFSET_Y, REVEAL_STAGGER } from "./motion";
import { playDiagram } from "./diagrams/playDiagram";

const viewport = { once: true, amount: 0.25 };
const faqViewport = { once: true, amount: 0.2 };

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
        const faq = target.hasAttribute("data-faq-list");
        const options = faq ? faqViewport : viewport;
        if (intersectionRatio < options.amount) continue;
        if (options.once) reveal.unobserve(target);
        if (preference.matches) continue;
        const items = faq ? target.querySelectorAll("details") : [target];
        items.forEach((item, i) => {
          const delay = faq ? Math.min(i, REVEAL_MAX_STAGGER - 1) * .07 :
            Number(item.getAttribute("data-stagger")) *
            Number(item.parentElement?.dataset.staggerInterval ?? REVEAL_STAGGER);
          const animation = animate(item, {
            opacity: [0, 1], transform: [`translateY(${item.getAttribute("data-offset") ?? REVEAL_OFFSET_Y}px)`, "none"],
          }, { duration: DURATION_REVEAL, ease: EASE_OUT, delay });
          cleanup.push(() => animation.cancel());
        });
      }
    }, { threshold: [faqViewport.amount, viewport.amount] });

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
        if (child.id === "tools-label" && CSS.supports("animation-timeline: view()")) {
          child.setAttribute("data-view-reveal", "");
          cleanup.push(() => child.removeAttribute("data-view-reveal"));
          return;
        }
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
