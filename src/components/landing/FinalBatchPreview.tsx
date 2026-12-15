"use client";

import { useEffect, useRef } from "react";
import { animateMini as animate, useInView, useReducedMotion } from "motion/react";
import { FileSpreadsheet, FileUp, ListChecks, Wallet } from "lucide-react";
import { EASE_OUT } from "./motion";
import s from "./FinalBatchPreview.module.css";

const stages = [
  [FileUp, "Upload", <>/submit · <span>SHA-256</span> check</>],
  [ListChecks, "Daily QA", "Approve · Discord & Airtable"],
  [Wallet, "Friday Close", "W-9 & hold checks"],
  [FileSpreadsheet, "Payout File", "Wise / Dots CSV · Portal"],
] as const;

function Connector({ vertical = false }: { vertical?: boolean }) {
  const id = vertical ? "pipeline-down" : "pipeline-across";
  const path = vertical ? "M2 0V100" : "M0 2H100";
  return (
    <svg aria-hidden className={vertical ? s.vertical : s.horizontal}
      viewBox={vertical ? "0 0 4 100" : "0 0 100 4"} preserveAspectRatio="none">
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x2={vertical ? 0 : 100} y2={vertical ? 100 : 0}>
          <stop stopColor="var(--indigo)" />
          <stop offset="1" stopColor="var(--violet)" />
        </linearGradient>
      </defs>
      <path d={path} stroke={`url(#${id})`} />
      <path d={vertical ? "M2 0V7" : "M0 2H7"} className={s.pulse} />
    </svg>
  );
}

export default function FinalBatchPreview() {
  const frame = useRef<HTMLDivElement>(null);
  const entered = useInView(frame, { once: true, amount: .15 });
  const visible = useInView(frame);
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = frame.current;
    if (!el || !entered || reduced) return;
    const lines = [s.horizontal, s.vertical].map((axis, index) =>
      animate(el.querySelectorAll(`.${axis}`), { transform: [index ? "scaleY(0)" : "scaleX(0)", "none"] },
        { duration: .9, ease: EASE_OUT }));
    const nodes = Array.from(el.querySelectorAll("li"), (node, index) =>
      animate(node.querySelectorAll(":scope > *"), { opacity: [.38, 1], transform: ["translateY(6px)", "none"] },
        { duration: .46, delay: index * .14, ease: EASE_OUT }));
    return () => {
      lines.forEach(line => line.cancel());
      nodes.forEach(animation => animation.cancel());
    };
  }, [entered, reduced]);

  return (
    <div ref={frame} className={s.frame} data-pipeline data-skip-reveal data-running={entered && visible}>
      <Connector />
      <Connector vertical />
      <ol aria-label="From upload to payout">
        {stages.map(([Icon, title, detail]) => (
          <li key={title}>
            <span className={s.icon}><Icon size={22} aria-hidden /></span>
            <div><strong>{title}</strong><p>{detail}</p></div>
          </li>
        ))}
      </ol>
    </div>
  );
}
