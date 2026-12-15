"use client";

import { useEffect, useRef, useState } from "react";
import { useInView, useScroll } from "motion/react";
import { ArrowLeft, ArrowRight, Check, FileSpreadsheet, Files, Fingerprint, FolderLock, LockKeyhole, Link2, MessagesSquare, UserRound } from "lucide-react";
import Image from "next/image";
import { campaign, creator, hook, intro, payoutRows, portal, readyCount, renamed, status as labels, streak, totals } from "./samplePayouts";
import { hookHash } from "./clipHashes";
import DeviceFrame from "../DeviceFrame";
import AmbientLayer from "./AmbientLayer";
import s from "./MotionStory.module.css";

const beats = [
  ["The problem", "Every Friday, the same scramble.", "A clip in Drive. A question in Discord. A spreadsheet that still needs checking."],
  ["One link", "One link replaces the pile.", "Creators send a video or paste a Drive link. Each clip arrives with its creator and campaign attached."],
  ["How it works", "Follow one clip to Friday.", "Check the upload, review the clip and see which lines make the payout file."],
  ["The result", "A calm Friday for you. Clear status for creators.", "Your team closes the batch. Creators can see their own clip status and earnings."],
] as const;

const clutter = [
  [MessagesSquare, "Discord DMs", "where's my money?"],
  [FolderLock, "Drive", "Access requested"],
  [FileSpreadsheet, "Spreadsheet", "payouts_FINAL_v2"],
  [UserRound, creator.devon, labels.missing],
  [Files, "Duplicate files", hook.file + " · " + renamed],
] as const;

function Scramble() {
  return (
    <ul className={s.pile}>
      {clutter.map(([Icon, label, detail]) => (
        <li key={label}>
          <div className={s.fragment}>
            <Icon size={19} aria-hidden />
            <div><span>{label}</span><strong>{detail}</strong></div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Intake() {
  return (
    <div className={s.linkScene}>
      <a className={s.intake} href="/submit">
        <Link2 size={22} aria-hidden />/submit<ArrowRight size={20} aria-hidden />
      </a>
      <span>One agency intake link</span>
    </div>
  );
}

const sequence = [
  ["Upload", hook.file + " arrives. Cadence Ops fingerprints the video with SHA-256."],
  ["Upload", renamed + " has the same fingerprint. The repeat is blocked before review."],
  ["Daily QA", "Watch the hook and approve the clip or request a fix."],
  ["Daily QA", "The creator sees the new status in their portal."],
  ["W-9 check", "Missing paperwork and audit holds keep those lines out of the file."],
  ["Friday CSV", "Only ready lines go into the payout file. Held lines stay out."],
  ["Friday CSV", "Export one row per ready creator for Wise or Dots."],
] as const;

function PayoutRows({ onlyReady = false }: { onlyReady?: boolean }) {
  return (
    <ul className={s.payoutRows}>
      {payoutRows.map(({ handle, detail, status }) => onlyReady && status === labels.held ? null : (
        <li key={handle}>
          <strong>{handle}</strong>
          <span>{detail}</span>
          <span className={status === labels.ready ? s.ready : s.held}>{status}</span>
        </li>
      ))}
    </ul>
  );
}

function Totals() {
  return (
    <dl className={s.totals}>
      <div><dt className={s.ready}>{labels.ready}</dt><dd>{totals.ready}</dd></div>
      <div><dt className={s.held}>{labels.held}</dt><dd>{totals.held}</dd></div>
    </dl>
  );
}

function Formats() {
  return (
    <div className={s.formats}>
      {["Wise.csv", "Dots.csv"].map(name => <span key={name}><FileSpreadsheet size={15} aria-hidden />{name}</span>)}
    </div>
  );
}

function HookPoster({ alt = "" }: { alt?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const near = useInView(ref, { once: true, margin: "96px 0px" });
  return (
    <span ref={ref} className={s.poster}>
      {near && <Image src={hook.poster} loading="lazy" unoptimized alt={alt} width={360} height={640} />}
    </span>
  );
}

function StepDetail({ step, next }: { step: number; next: () => void }) {
  const [fix, setFix] = useState(false);
  if (step < 2) return (
    <div className={s.detail}>
      <strong className={s.title}>{step === 0 ? "Upload received" : "Duplicate blocked"}</strong>
      {[hook.file, renamed].slice(0, step + 1).map((file, index) => (
        <div className={s.fingerprint} key={file}>
          <HookPoster />
          <div><strong>{file}</strong><code>SHA-256 <b>{hookHash}</b></code></div>
          {index === 1 ? <LockKeyhole size={20} aria-hidden /> : <Fingerprint size={22} aria-hidden />}
        </div>
      ))}
      <span>{step === 0 ? hook.handle + " · " + campaign : "Same file. No second payout line."}</span>
    </div>
  );
  if (step < 4) return (
    <div className={s.review}>
      <HookPoster alt="Creator recording the hook" />
      <div>
        <span>{hook.handle}</span>
        <strong className={s.title}>{hook.file}</strong>
        {step === 3 ? <strong className={s.ready}><Check size={16} aria-hidden />{labels.approved}</strong>
          : fix ? <><span role="status">{labels.fix}</span><button onClick={() => setFix(false)}>Review again</button></>
          : <><button onClick={next}>Approve</button><button onClick={() => setFix(true)}>Request a fix</button></>}
      </div>
    </div>
  );
  return (
    <div className={s.detail}>
      <strong className={s.title}>{["Friday checks", "Friday payout file", "Export ready"][step - 4]}</strong>
      {step > 4 && <Totals />}
      <PayoutRows onlyReady={step > 4} />
      {step === 5 && <span>{readyCount} ready lines · Held lines excluded</span>}
      {step === 6 && <Formats />}
    </div>
  );
}

type Controls = { step: number; select: (step: number) => void };

function Workflow({ step, select }: Controls) {
  return (
    <div className={s.workflow}>
      <nav aria-label="Payout steps" className={s.nodes}>
        {[0, 2, 4, 5].map((start, index) => (
          <button type="button" key={start} aria-current={sequence[start][0] === sequence[step][0] ? "step" : undefined}
            onClick={() => select(start)}><span>{index + 1}</span>{sequence[start][0]}</button>
        ))}
      </nav>
      <div key={step} className={s.stepDetail}>
        <StepDetail step={step} next={() => select(3)} />
      </div>
      <div className={s.paging}>
        <button aria-label="Previous step" disabled={step === 0} onClick={() => select(step - 1)}><ArrowLeft size={17} /></button>
        <span>Step {step + 1} of 7</span>
        <button aria-label="Next step" disabled={step === 6} onClick={() => select(step + 1)}><ArrowRight size={17} /></button>
      </div>
    </div>
  );
}

function CreatorPhone({ active }: { active: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { amount: .45 });
  const [approved, setApproved] = useState(false);

  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const finish = () => { if (media.matches) setApproved(true); };
    finish();
    media.addEventListener("change", finish);
    const timer = active && visible ? window.setTimeout(() => setApproved(true), 1000) : undefined;
    return () => {
      media.removeEventListener("change", finish);
      window.clearTimeout(timer);
    };
  }, [active, visible]);

  return (
    <DeviceFrame size="full" ref={ref}>
      <div className={s.screen}>
        <div>
          <span className={s.phoneLabel}>Sample data</span>
          <strong>Creator portal</strong>
          <span>{hook.handle}</span>
        </div>
        <dl className={s.earnings}>
          <div><dt>Pending</dt><dd>{portal.pending}</dd></div>
          <div><dt>{labels.paid}</dt><dd>{portal.paid}</dd></div>
        </dl>
        <div className={s.clips}>
          <div>{hook.file}
            <span role="status" className={approved ? s.ready : undefined}>{approved ? labels.approved : labels.pending}</span>
          </div>
          <div>{intro} <span>{labels.paid}</span></div>
        </div>
        <div className={s.streak}>
          <strong>Posting streak</strong>
          <span>Day {streak.day} of {streak.length}</span>
          <div aria-hidden>{Array.from({ length: streak.length }, (_, i) => <i key={i} data-filled={i < streak.day} />)}</div>
        </div>
      </div>
    </DeviceFrame>
  );
}

function Result({ active }: { active: boolean }) {
  return (
    <div className={s.result}>
      <div className={s.agency}>
        <strong className={s.title}>Agency view</strong>
        <span className={s.ready}><Check size={14} aria-hidden />Batch ready</span>
        <Totals />
        <PayoutRows />
        <Formats />
        <div className={s.connections}><span>Discord on</span><span>Airtable on</span></div>
      </div>
      <CreatorPhone active={active} />
      <p>No &quot;where&apos;s my money?&quot; DMs.</p>
    </div>
  );
}

function Stage({ index, active, step, select }: Controls & { index: number; active: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const near = useInView(ref, { margin: "96px 0px" });
  const visible = active && near;
  return (
    <div ref={ref} className={s.stage} data-beat={index + 1} data-visible={visible}>
      <div className={s.backdrop} aria-hidden>
        {visible && (index === 0 || index === 3) && <AmbientLayer scene={index === 0 ? "edit" : "studio"} />}
      </div>
      <div className={s.stageTop}>
        <span>0{index + 1} / 04</span><span className={s.sample}>Sample data</span>
      </div>
      {index === 0 && <Scramble />}
      {index === 1 && <Intake />}
      {index === 2 && <Workflow step={step} select={select} />}
      {index === 3 && <Result active={active} />}
    </div>
  );
}

const desktop = "(min-width: 861px) and (prefers-reduced-motion: no-preference)";
const stops = [0, .15, .28, .84];
const interval = (stops[3] - stops[2]) / sequence.length;

function stepAt(value: number) {
  return Math.min(sequence.length - 1, Math.max(0, Math.floor((value - stops[2]) / interval)));
}

function beatAt(progress: number) {
  return stops.reduce((current, start, i) => progress >= start ? i : current, 0);
}

export default function MotionStory() {
  const track = useRef<HTMLElement>(null);
  const [pinned, setPinned] = useState(false);
  const [step, setStep] = useState(0);
  const [beat, setBeat] = useState(0);
  const { scrollYProgress } = useScroll({ target: track, offset: ["start 64px", "end end"] });

  useEffect(() => {
    const media = matchMedia(desktop);
    let unsubscribe: (() => void) | undefined;
    let currentBeat = -1;
    let currentStep = -1;
    function update(progress: number) {
      const nextBeat = beatAt(progress);
      const nextStep = stepAt(progress);
      if (nextBeat !== currentBeat) setBeat(nextBeat);
      if (nextStep !== currentStep) setStep(nextStep);
      currentBeat = nextBeat;
      currentStep = nextStep;
    }
    function sync() {
      unsubscribe?.();
      setPinned(media.matches);
      if (media.matches) {
        update(scrollYProgress.get());
        unsubscribe = scrollYProgress.on("change", update);
      } else {
        currentBeat = currentStep = -1;
        setBeat(0);
        setStep(0);
      }
    }
    sync();
    media.addEventListener("change", sync);
    return () => {
      unsubscribe?.();
      media.removeEventListener("change", sync);
    };
  }, [scrollYProgress]);

  function goTo(index: number, offset = 0) {
    const el = track.current;
    if (!el) return;
    const top = scrollY + el.getBoundingClientRect().top - 64;
    scrollTo(0, top + (el.offsetHeight - innerHeight + 64) * (stops[index] + offset + .02));
  }

  function select(next: number) {
    if (pinned) goTo(2, next * interval);
    else setStep(next);
  }

  return (
    <section ref={track} id="how" className={s.story} data-current={beat + 1} aria-label="From upload to Friday close">
      <div className={s.pin} data-skip-reveal>
        <div className={s.layout}>
          <nav className={s.rail} aria-label="Friday workflow">
            {beats.map(([name], i) => (
              <button type="button" key={name} aria-current={beat === i ? "step" : undefined} onClick={() => goTo(i)}>
                <span>0{i + 1}</span>{name}
              </button>
            ))}
          </nav>
          {beats.map(([name, title, body], index) => (
            <article key={name} className={s.beat} data-active={beat === index} inert={pinned && beat !== index}>
              <div className={s.copy}>
                <span className={s.kicker}>{index === 2 ? `Step ${step + 1} of 7` : `0${index + 1} / ${name}`}</span>
                <h2>{title}</h2>
                <p key={index === 2 ? step : null}>{index === 2 ? sequence[step][1] : body}</p>
              </div>
              <Stage index={index} step={step} select={select} active={!pinned || beat === index} />
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
