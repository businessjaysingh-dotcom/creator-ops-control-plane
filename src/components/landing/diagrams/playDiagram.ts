import { animateMini as animate } from "motion/react";
import { EASE_IN_OUT, EASE_OUT } from "../motion";
import s from "../Features.module.css";

export function playDiagram(root: Element) {
  const animations: ReturnType<typeof animate>[] = [];
  const play = (el: Element, frames: Parameters<typeof animate>[1], duration: number, delay = 0) => {
    animations.push(animate(el, frames, { duration, delay, ease: EASE_OUT }));
  };
  const fade = { opacity: [0, 1] };
  const duplicate = root.querySelector(`.${s.file}:last-child`);
  if (duplicate) {
    play(duplicate, { transform: ["translateX(16px)", "none"] }, 0.28);
    play(duplicate, { opacity: [0, 1, 1, 0.55] }, 0.88);
    duplicate.querySelectorAll("small span").forEach((group, i) => play(group, fade, 0.12, 0.28 + 0.04 * i));
    play(duplicate.querySelector(`.${s.blocked}`)!, { ...fade, transform: ["scale(.96)", "none"] }, 0.18, 0.52);
  }

  const rule = root.querySelector(`.${s.rule}`);
  if (rule) {
    root.querySelectorAll(`.${s.rows} > div`).forEach((row, i) =>
      play(row, { ...fade, transform: ["translateY(6px)", "none"] }, 0.22, i * 0.12));
    play(rule, { transform: ["scaleY(0)", "scaleY(1)"] }, 0.3, 0.46);
  }

  // Two passes share the 1.2 second travel budget.
  root.querySelectorAll(`.${s.trail}`).forEach(path => {
    animations.push(animate(path, { strokeDashoffset: [0.18, -1] }, { duration: 0.6, repeat: 1, ease: EASE_IN_OUT }));
  });
  root.querySelectorAll(`.${s.batch} div span`).forEach(chip =>
    play(chip, { transform: ["scale(1)", "scale(1.03)", "scale(1)"] }, 0.2, 1.18));

  root.querySelectorAll(`.${s.rows} circle`).forEach((circle, i) => {
    play(circle, { strokeDashoffset: [1, 0] }, 0.26, i * 0.15);
    play(circle.nextElementSibling!, { strokeDashoffset: [1, 0] }, 0.2, 0.26 + i * 0.15);
  });
  const expiry = root.querySelector(`.${s.expiry}`);
  if (expiry) play(expiry, fade, 0.2, 0.36);
  root.querySelectorAll("[data-filled=true]").forEach((square, i) => play(square, fade, 0.16, i * 0.02));

  const amount = root.querySelector<HTMLElement>("[data-amount]");
  let frame: number;
  if (amount) {
    play(root.querySelector(`.${s.bar} span`)!, { transform: ["scaleX(0)", "scaleX(.6)"] }, 0.6);
    const end = Number(amount.dataset.amount);
    const start = performance.now();
    const count = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - start) / 700));
      amount.textContent = "$" + Math.round(progress * end).toLocaleString("en-US");
      if (progress < 1) frame = requestAnimationFrame(count);
    };
    frame = requestAnimationFrame(count);
  }

  const batch = root.querySelector(`.${s.batch}`);
  const visibility = batch && new IntersectionObserver(([entry]) => {
    animations.forEach(a => {
      if (a.state === "paused" && entry.isIntersecting) a.play();
      if (a.state === "running" && !entry.isIntersecting) a.pause();
    });
  });
  if (batch) visibility?.observe(batch);
  return () => {
    visibility?.disconnect();
    animations.forEach(a => a.cancel());
    if (amount) {
      cancelAnimationFrame(frame);
      amount.textContent = "$" + Number(amount.dataset.amount).toLocaleString("en-US");
    }
  };
}
