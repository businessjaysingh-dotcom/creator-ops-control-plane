"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Clock3, FileSpreadsheet, FileText, FileVideo, MessageSquare, UserRound } from "lucide-react";
import IntegrationMark from "../IntegrationMark";
import { creator, hook, portal, renamed, status, totals } from "./samplePayouts";
import s from "./BeforeAfter.module.css";

const scenarios = [
  {
    title: "Night-before check", label: status.ready,
    before: "Checking every clip by hand the night before payday",
    after: "Only approved, cleared lines make the Wise or Dots file.",
  },
  {
    title: "Duplicate clip", label: status.blocked,
    before: "The same clip sent again and paid twice",
    after: "Exact repeat uploads are refused before anyone reviews them.",
  },
  {
    title: "Review ping-pong", label: status.approved,
    before: "“Was it approved?” DMs and rejections with no reason",
    after: "Each review decision updates Slack, Discord and Airtable after the 8s undo window.",
  },
  {
    title: "Payout status DMs", label: "Pending",
    before: "“Where’s my money?” texts every other day",
    after: "Creators check clip status and pending pay in their portal.",
  },
  {
    title: "Missing paperwork", label: status.held,
    before: "No idea what you kept, or who to hold",
    after: "Monthly margin per client. Missing W-9 or W-8BEN forms stay out of the file.",
  },
] as const;

type Label = typeof scenarios[number]["label"];

function Badge({ label }: { label: Label }) {
  return <span className={s.pill} data-status={label}>{label}</span>;
}

function Sample({ label, after }: { label: Label; after: boolean }) {
  switch (label) {
    case "Ready":
      return <>
        <div><FileSpreadsheet aria-hidden />{after ? "Wise / Dots CSV" : "Payout spreadsheet"}
          {after && <Badge label={label} />}</div>
        <div>{after ? "Ready total" : hook.file}<b>{after ? totals.ready : "Check approval"}</b></div>
      </>;
    case "Blocked":
      return <>{[hook.file, renamed].map(file => (
        <div key={file}>
          <FileVideo aria-hidden />
          {file}
          {after && (file === renamed ? <Badge label={label} /> : <b>Original</b>)}
        </div>
      ))}</>;
    case "Approved":
      return after ? <>
        <div><Clock3 aria-hidden />{hook.file}<Badge label={label} /></div>
        <div>Sync after 8s
          <span className={s.providers}>
            {(["slack", "discord", "airtable"] as const).map(name => <IntegrationMark key={name} name={name} />)}
          </span>
        </div>
      </> : <>
        <div><MessageSquare aria-hidden />{hook.handle}</div>
        <div>{hook.file}<b>Was it approved?</b></div>
      </>;
    case "Pending":
      return after ? <>
        <div><UserRound aria-hidden />{hook.handle}<Badge label={label} /></div>
        <div>Creator portal<b>{portal.pending}</b></div>
      </> : <>
        <div><MessageSquare aria-hidden />{hook.handle}</div>
        <div>Where’s my money?</div>
      </>;
    case "Held":
      return <>
        <div><FileText aria-hidden />{creator.devon}{after && <Badge label={label} />}</div>
        <div>{after ? status.missing : "Tax form"}<b>{after ? "Excluded from CSV" : "Check paperwork"}</b></div>
      </>;
  }
}

export default function BeforeAfter({ className }: { className: string }) {
  const [index, setIndex] = useState(0);
  const [after, setAfter] = useState(true);
  const [animate, setAnimate] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const scenario = scenarios[index];

  useEffect(() => {
    const query = new URLSearchParams(location.search);
    const selected = scenarios.findIndex(item => item.label.toLowerCase() === query.get("scenario"));
    if (selected >= 0) {
      setIndex(selected);
      setAfter(query.get("compare") !== "today");
    }
  }, []);

  function show(next: number, outcome: boolean, pointer: boolean) {
    setIndex(next);
    setAfter(outcome);
    setAnimate(pointer);
    const url = new URL(location.href);
    url.searchParams.set("scenario", scenarios[next].label.toLowerCase());
    url.searchParams.set("compare", outcome ? "cadence" : "today");
    history.replaceState(null, "", url);
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>, current: number) {
    const count = scenarios.length;
    const next = {
      ArrowUp: (current + count - 1) % count, ArrowDown: (current + 1) % count,
      Home: 0, End: count - 1,
    }[event.key];
    if (next === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    show(next, after, false);
    list.current?.querySelectorAll("button")[next].focus();
  }

  return (
    <section id="before-after" aria-labelledby="comparison-title" className={className}>
      <p className={s.eyebrow}>Why agencies switch</p>
      <h2 id="comparison-title">Close Friday without chasing anyone</h2>
      <div className={s.split}>
        <div className={s.list} ref={list} role="group" aria-label="Friday scenarios">
          {scenarios.map(({ title, label }, i) => (
            <button type="button" key={label} aria-pressed={i === index} aria-controls="scenario-preview"
              onClick={event => show(i, after, event.detail > 0)} onKeyDown={event => navigate(event, i)}>
              {title}<Badge label={label} />
            </button>
          ))}
        </div>
        <div className={s.preview}>
          <div className={s.toggle} data-after={after} data-animate={animate} role="group" aria-label="Compare workflows">
            {["Friday today", "With Cadence Ops"].map((choice, i) => (
              <button type="button" key={choice} aria-pressed={after === (i === 1)} aria-controls="scenario-preview"
                onClick={event => show(index, i === 1, event.detail > 0)}>{choice}</button>
            ))}
          </div>
          <div id="scenario-preview" aria-live="polite" aria-atomic="true">
            <div key={scenario.label + after} className={s.outcome} data-animate={animate}>
              <p>{after ? scenario.after : scenario.before}</p>
              <div className={s.sample}>
                <span>Sample data</span>
                <Sample label={scenario.label} after={after} />
              </div>
            </div>
          </div>
        </div>
      </div>
      <p className={s.note}>Cadence Ops exports the file. Your agency sends the money.</p>
    </section>
  );
}
