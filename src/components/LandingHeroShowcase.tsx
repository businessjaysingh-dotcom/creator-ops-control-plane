"use client";

import Image from "next/image";
import { useState } from "react";
import { ArrowRightIcon, CheckIcon, PlayFrameIcon, RefreshIcon } from "./Icons";
import { buttonStyle, Status } from "./Ui";
import Tabs from "./Tabs";
import ui from "./ui.module.css";
import s from "./LandingHeroShowcase.module.css";

const tabs = ["Review", "Friday payouts", "Creator portal"];
type Decision = "Needs review" | "Approved" | "Fix requested";

export default function LandingHeroShowcase() {
  const [tab, setTab] = useState(0);
  const [decision, setDecision] = useState<Decision>("Needs review");
  const [verified, setVerified] = useState(true);
  const [posted, setPosted] = useState(false);
  const approved = decision === "Approved";
  const fix = decision === "Fix requested";
  const status = <Status tone={approved ? "success" : fix ? "warning" : "neutral"}>{decision}</Status>;
  const payout = !approved ? "Excluded from batch" : !verified ? "Held" : posted ? "Ready for CSV" : "Eligible";
  const reason = fix ? "The creator needs to resubmit this clip." : !approved ? "Review the clip before adding it to a batch."
    : !verified ? "Missing W-9. This creator’s entire payout stays out of the CSV."
    : posted ? "Earnings posted. Exporting a CSV does not transfer money." : "W-9 verified. Approve the sample batch to post earnings.";

  function show(index: number) {
    setTab(index);
    document.getElementById(`demo-tab-${index}`)?.focus({ preventScroll: true });
  }

  function review(next: Decision) {
    setDecision(next);
    setPosted(false);
    show(1);
  }

  return (
    <section id="demo" aria-label="Interactive sample" tabIndex={-1} className={`${ui.card} ${s.demo}`}>
      <div className={s.top}>
        <h2><PlayFrameIcon className="size-5" /> Interactive sample</h2>
        <Tabs id="demo" label="Sample workflow" items={tabs} active={tab} onChange={setTab} />
        <button onClick={() => { setVerified(true); setPosted(false); setDecision("Needs review"); show(0); }}>
          <RefreshIcon /> Reset
        </button>
      </div>
      <p role="status" className="sr-only">{decision}. {payout}. {reason}</p>
      {tabs.map((item, i) => (
        <div key={item} id={`demo-panel-${i}`} role="tabpanel" aria-labelledby={`demo-tab-${i}`}
          hidden={i !== tab} className={s.panel}>
          <div className={s.preview}>
            <Image src="/images/creator-clip-sofia.jpg" alt="Sample frame of a creator at breakfast"
              fill priority sizes="(max-width: 600px) 100vw, 550px" className="object-contain" />
            <span>Sample frame</span>
            <span>SAMPLE-01</span>
          </div>
          <div className={s.detail}>
            {i === 0 && <>
              {status}
              <h3>Morning routine</h3>
              <p>Breakfast campaign</p>
              <ul>
                <li><CheckIcon /> Original file</li>
                <li><CheckIcon /> Disclosure included</li>
                <li><CheckIcon /> Campaign linked</li>
              </ul>
              <div className={s.buttons}>
                <button className={buttonStyle()} onClick={() => review("Approved")}><CheckIcon /> Approve</button>
                <button className={buttonStyle("secondary")} onClick={() => review("Fix requested")}>Request fix</button>
              </div>
            </>}
            {i === 1 && <>
              <Status tone={approved && verified ? "success" : "warning"}>{payout}</Status>
              <h3>Friday payouts</h3>
              <p>{reason}</p>
              <label>
                <input type="checkbox" checked={verified} disabled={posted}
                  onChange={(event) => setVerified(event.target.checked)} />
                W-9 verified
              </label>
              <button className={buttonStyle()} onClick={() => {
                if (approved && verified) setPosted(true);
                show(approved ? 2 : 0);
              }}>
                {!approved ? "Back to review" : !verified || posted ? "View portal" : "Approve sample batch"}
                <ArrowRightIcon />
              </button>
            </>}
            {i === 2 && <>
              {status}
              <h3>Morning routine</h3>
              <p>{fix ? "Your clip needs a fix. Submit an updated version for review."
                : !approved ? "Your clip is waiting for review."
                : !verified ? "Payout on hold. Your W-9 is missing."
                : posted ? "Earnings posted to your ledger. Payment is separate."
                : "Your clip is approved. Earnings will appear after batch approval."}</p>
              <button className={buttonStyle("secondary")} onClick={() => show(approved && !posted ? 1 : 0)}>
                {approved && !posted ? "View payouts" : "Back to review"}
              </button>
            </>}
          </div>
        </div>
      ))}
      <div className={s.hint}>
        {tab === 0 ? "Choose a review decision to see how it affects Friday’s batch."
          : tab === 1 && approved && !posted ? "Toggle W-9 verification to compare eligible and held payouts."
          : "Sample only. No records are saved or payments sent."}
      </div>
    </section>
  );
}
