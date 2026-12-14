"use client";

import { useEffect, useRef } from "react";
import s from "./HowItWorks.module.css";

export default function ClipLoop({ clip, active }: { clip: string; active: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const src = `/demo/clips/${clip}`;

  useEffect(() => {
    const video = ref.current;
    if (!video || !active) return;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    function sync() {
      if (!video) return;
      if (visible && !preference.matches) video.play().catch(() => {});
      else {
        video.pause();
        if (preference.matches && video.readyState) video.load();
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= .35;
      sync();
    }, { threshold: .35 });
    observer.observe(video);
    preference.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      preference.removeEventListener("change", sync);
      video.pause();
    };
  }, [active]);

  return (
    <div className={s.loop}>
      <video ref={ref} muted playsInline loop preload="none" width={360} height={640}
        poster={src + ".jpg"} aria-hidden="true" tabIndex={-1}>
        <source src={src + ".webm"} type="video/webm" />
        <source src={src + ".mp4"} type="video/mp4" />
      </video>
    </div>
  );
}
