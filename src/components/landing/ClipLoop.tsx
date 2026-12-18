"use client";

import { useEffect, useRef } from "react";
import { usePlayback } from "./Reveal";

type Clip = "hook" | "packing" | "phoneshoot" | "renamed" | "studio" | "edit";

export default function ClipLoop({ clip }: { clip: Clip }) {
  const { paused } = usePlayback();
  const ref = useRef<HTMLVideoElement>(null);
  const src = (clip === "studio" || clip === "edit" ? "/demo/ambient/" : "/demo/clips/") + clip;

  useEffect(() => {
    const video = ref.current!;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !paused) video.play().catch(() => {});
      else video.pause();
    });
    observer.observe(video);
    return () => observer.disconnect();
  }, [paused]);

  return (
    <video ref={ref} autoPlay={!paused} muted playsInline loop preload="auto"
      poster={src + ".jpg"} aria-hidden="true" tabIndex={-1}>
      <source src={src + ".webm"} type="video/webm" />
      <source src={src + ".mp4"} type="video/mp4" />
    </video>
  );
}
