"use client";

import { useRef, useState, type ReactNode } from "react";
import s from "./Features.module.css";

export default function FeatureGallery({ titles, children }: { titles: string[]; children: ReactNode }) {
  const list = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);

  return (
    <div className={s.gallery}>
      <div id="gallery" tabIndex={0} role="group" aria-label="Get to know Cadence Ops" className={s.strip} ref={list}
        onScroll={({ currentTarget: el }) => {
          const distance = el.scrollWidth - el.clientWidth;
          if (distance > 0) setCurrent(Math.round(el.scrollLeft / distance * (titles.length - 1)));
        }}>
        {children}
      </div>
      <div className={s.dots}>
        {titles.map((title, index) => (
          <button key={title} aria-label={`Show ${title}`} aria-current={index === current}
            onClick={() => list.current?.children[index].scrollIntoView({ block: "nearest", inline: "center" })} />
        ))}
      </div>
    </div>
  );
}
