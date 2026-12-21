"use client";

import { useState } from "react";
import { Undo2 } from "lucide-react";
import ClipLoop from "./ClipLoop";
import type { Review } from "./DemoLedger";
import { creator, demoLines, money, status } from "./samplePayouts";
import s from "./BeforeAfter.module.css";

type Decision = { current: Review; previous?: Review };

const manualChecks = [
  "Find the approval in chat.",
  "Check the payout spreadsheet.",
  "Ask for the missing W-9.",
];

export default function BeforeAfter({ className }: { className: string }) {
  const [after, setAfter] = useState(true);
  const [verified, setVerified] = useState(false);
  const [reviews, setReviews] = useState<Decision[]>(() => demoLines.map(line => ({
    current: line.clip === "hook" ? status.review : status.approved,
  })));

  function decide(index: number, action: Review | "Undo") {
    setReviews(items => items.map((item, i) => {
      if (i !== index) return item;
      if (action === "Undo") return { current: item.previous ?? item.current };
      return { current: action, previous: item.current };
    }));
  }

  const rows = demoLines.map((line, index) => {
    const review = reviews[index];
    const missing = line.handle === creator.devon && !verified;
    const cleared = review.current === status.approved && !missing;
    return { ...line, review, missing, cleared };
  });
  const total = rows.reduce((sum, row) => sum + (row.cleared ? row.amount : 0), 0);

  return (
    <section id="before-after" aria-labelledby="comparison-title" className={className}>
      <p className={s.eyebrow}>Why agencies switch</p>
      <h2 id="comparison-title">Close Friday without chasing anyone</h2>
      <div className={s.demo}>
        <div className={s.toggle} role="group" aria-label="Compare workflows">
          {["Friday today", "With Cadence Ops"].map((choice, i) => (
            <button type="button" key={choice} aria-pressed={after === (i === 1)}
              onClick={() => setAfter(i === 1)}>{choice}</button>
          ))}
        </div>
        <div className={s.split}>
          <div className={s.list}>
            {rows.map(({ clip, handle, title, amount, review, missing, cleared }, index) => (
              <div className={s.row} key={clip} role="group" aria-label={title}>
                <ClipLoop clip={clip} />
                <div className={s.info}>
                  <h3>{title}</h3>
                  <span>{handle}</span>
                  {after && <span data-status={cleared ? status.ready : missing ? status.held : review.current}>
                    {missing && review.current === status.approved ? "Approved · Missing W-9" : review.current}
                  </span>}
                </div>
                <b>{money(amount)}</b>
                {after ? <div className={s.actions}>
                  <button type="button" disabled={review.current === status.approved}
                    onClick={() => decide(index, status.approved)}>Approve</button>
                  <button type="button" disabled={review.current === status.held}
                    onClick={() => decide(index, status.held)}>Hold</button>
                  <button type="button" disabled={!review.previous} onClick={() => decide(index, "Undo")}>
                    <Undo2 size={14} aria-hidden />Undo
                  </button>
                </div> : <p className={s.manual}>{manualChecks[index]}</p>}
              </div>
            ))}
          </div>
          <div className={s.summary}>
            <span className={s.eyebrow}>Sample data</span>
            <h3>Friday total</h3>
            {after ? <>
              <output aria-label="Friday total">{money(total)}</output>
              <p>Only approved clips with verified tax forms count toward Friday’s payout.</p>
              <button type="button" role="switch" aria-checked={verified} onClick={() => setVerified(!verified)}>
                <span>{creator.devon}<small>W-9 verified</small></span>
              </button>
            </> : <>
              <strong>Pending</strong>
              <p>Check every approval, match each clip to a payment and chase missing forms before you can add it all up.</p>
            </>}
          </div>
        </div>
      </div>
      <p className={s.note}>Cadence Ops exports the file. Your agency sends the money.</p>
    </section>
  );
}
