"use client";

import { useEffect, useRef } from "react";
import { useMotionValueEvent, useScroll } from "motion/react";
import s from "./AmbientLayer.module.css";

export default function AmbientLayer({ scene }: { scene: "studio" | "edit" }) {
  const ref = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const src = `/demo/ambient/${scene}`;
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  useMotionValueEvent(scrollYProgress, "change", progress => {
    ref.current?.parentElement?.style.setProperty("--ambient-drift", `${6 - 12 * progress}px`);
  });

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let near = false;
    let timer: number | undefined;
    const sync = () => {
      window.clearTimeout(timer);
      if (!near || preference.matches) {
        el.pause();
        if (preference.matches && el.readyState) el.load();
        return;
      }
      // Leave initial bandwidth to the headline font and hero poster.
      timer = window.setTimeout(() => el.play().catch(() => {}), Math.max(0, 1200 - performance.now()));
    };
    const observer = new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting;
      sync();
    }, { rootMargin: "96px 0px" });
    observer.observe(el);
    preference.addEventListener("change", sync);
    return () => {
      window.clearTimeout(timer);
      el.pause();
      observer.disconnect();
      preference.removeEventListener("change", sync);
    };
  }, [src]);

  return (
    <div ref={ref} className={s.backdrop} aria-hidden data-ambient={scene} data-skip-reveal>
      <video ref={video} poster={src + ".jpg"} muted loop playsInline preload="none" tabIndex={-1}>
        <source src={src + ".webm"} type="video/webm" />
        <source src={src + ".mp4"} type="video/mp4" />
      </video>
    </div>
  );
}
