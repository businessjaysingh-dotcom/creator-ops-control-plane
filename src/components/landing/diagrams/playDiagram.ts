import { animateMini as animate } from "motion/react";
import { EASE_OUT } from "../motion";
import s from "../Features.module.css";

export function playDiagram(root: Element) {
  const bars = Array.from(root.querySelectorAll(`.${s.bar}, [data-filled=true]`));
  const animations = bars.map((el, i) => animate(el, { opacity: [.35, 1] },
    { duration: .18, delay: i * .02, ease: EASE_OUT }));
  return () => animations.forEach(animation => animation.cancel());
}
