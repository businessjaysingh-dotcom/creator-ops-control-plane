"use client";

import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "motion/react";
import { Pause, Play } from "lucide-react";
import { rows } from "./samplePayouts";
import s from "./FinalBatchPreview.module.css";

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export default function FinalBatchPreview() {
  const frame = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const inView = useInView(frame, { amount: .35 });
  const counted = useRef(false);
  const [reduced, setReduced] = useState(useReducedMotion());
  const [desktop, setDesktop] = useState(false);
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);

  useEffect(() => {
    const wide = matchMedia("(min-width: 768px)");
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    function sync() {
      setDesktop(wide.matches);
      setReduced(preference.matches);
    }
    sync();
    wide.addEventListener("change", sync);
    preference.addEventListener("change", sync);
    return () => {
      wide.removeEventListener("change", sync);
      preference.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    if (!inView || reduced || counted.current) return;
    counted.current = true;
    const totals = frame.current!.querySelectorAll<HTMLElement>("[data-total]");
    const start = performance.now();
    let animation: number;
    function tick(now: number) {
      const t = Math.min(1, Math.max(0, (now - start) / 950));
      totals.forEach(el => { el.textContent = dollars.format(Number(el.dataset.total) * (1 - (1 - t) ** 3)); });
      if (t < 1) animation = requestAnimationFrame(tick);
    }
    animation = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animation);
      totals.forEach(el => { el.textContent = dollars.format(Number(el.dataset.total)); });
    };
  }, [inView, reduced]);

  useEffect(() => {
    const list = viewport.current;
    if (!list || !inView || !desktop || reduced || paused || focus || hover) return;
    let previous = performance.now();
    let top = list.scrollTop;
    let animation: number;
    function move(now: number) {
      if (!list) return;
      top += Math.max(0, Math.min(50, now - previous)) * .024;
      previous = now;
      list.scrollTop = top;
      if (top >= list.scrollHeight - list.clientHeight) setPaused(true);
      else animation = requestAnimationFrame(move);
    }
    animation = requestAnimationFrame(move);
    return () => cancelAnimationFrame(animation);
  }, [inView, desktop, reduced, paused, focus, hover]);

  function toggle() {
    const list = viewport.current;
    if (paused && list && list.scrollTop + list.clientHeight >= list.scrollHeight - 1) list.scrollTop = 0;
    setPaused(!paused);
  }

  return (
    <div className={s.frame} ref={frame} data-offset="20"
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      onPointerDown={() => setFocus(false)}
      onFocus={event => setFocus(event.target.matches(":focus-visible"))}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocus(false);
      }}>
      <div className={s.heading}>
        <div><strong>Week of Dec 7 · Draft batch</strong><span>Sample data</span></div>
        <button aria-label={paused ? "Play payout preview" : "Pause payout preview"}
          aria-pressed={paused} type="button" onClick={toggle}>
          {paused ? <Play size={18} /> : <Pause size={18} />}
        </button>
      </div>
      <div className={s.totals}>
        <span>Ready <b data-total="2140">$2,140</b></span>
        <span>Held <b data-total="1490">$1,490</b></span>
      </div>
      <div className={s.viewport} ref={viewport} tabIndex={0}
        role="region" aria-label="Sample payout lines"
        onScroll={({ currentTarget: list }) => {
          if (desktop || reduced || !list.clientWidth) return;
          const index = Math.round(list.scrollLeft / list.clientWidth);
          setSlide(Math.max(0, Math.min(rows.length, index)));
        }}>
        <ul>
          {rows.map(([creator, line, status, reason]) => (
            <li key={creator}>
              <span><strong>{creator}</strong> · {line}</span>
              <b data-status={status}>{status}</b>
              <span>{reason}</span>
            </li>
          ))}
        </ul>
        <div className={s.csv}>CSV ready · Wise.csv / Dots.csv</div>
      </div>
      <div className={s.dots} aria-hidden="true">
        {Array.from({ length: rows.length + 1 }, (_, index) => (
          <span key={index} data-active={slide === index} />
        ))}
      </div>
    </div>
  );
}
