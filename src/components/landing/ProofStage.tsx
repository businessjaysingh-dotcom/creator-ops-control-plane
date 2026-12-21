"use client";

import { useEffect, useRef, useState } from "react";
import { BarChart3, Building2, Check, CircleCheck, CirclePause, CirclePlay, Fingerprint, Maximize, Minimize,
  Pause, Play, Plug, SquarePlay, Undo2, Users, Wallet } from "lucide-react";
import IntegrationMark from "../IntegrationMark";
import { campaign, costs, creator, demoLines, hook, margin, money, packing, portal, renamed, retainer, status } from "./samplePayouts";
import { hookHash } from "./clipHashes";
import { DemoLedger, type Review } from "./DemoLedger";
import { usePlayback } from "./Reveal";
import SampleVideo from "./SampleVideo";
import IntegrationFlow from "./IntegrationFlow";
import s from "./ProofStage.module.css";

const sections = [
  ["Daily QA", SquarePlay], ["Roster", Users], ["Clients", BarChart3],
  ["Payouts", Wallet], ["Connections", Plug],
] as const;
type Tab = typeof sections[number][0];

const timecode = (seconds: number) => "0:" + String(Math.floor(seconds)).padStart(2, "0");

function Player({ active }: { active: boolean }) {
  const { paused } = usePlayback();
  const ref = useRef<HTMLVideoElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [full, setFull] = useState(false);
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (!active || paused) video.pause();
    else video.play().catch(() => {});
    if (Number.isFinite(video.duration)) setDuration(video.duration);
    const sync = () => setFull(document.fullscreenElement === frame.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, [active, paused]);
  function toggle() {
    const video = ref.current;
    if (video?.paused) video.play().catch(() => {});
    else video?.pause();
  }
  return (
    <div className={s.player} ref={frame}>
      <div className={s.frame}>
        <SampleVideo ref={ref} failed={failed} onFailure={() => setFailed(true)}
          autoPlay={active && !paused} loop preload="auto" onClick={toggle}
          onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)}
          onDurationChange={e => setDuration(e.currentTarget.duration)}
          onTimeUpdate={e => setTime(e.currentTarget.currentTime)} />
        {!failed && (
          <div className={s.transport}>
            <button type="button" aria-label={playing ? "Pause video" : "Play video"} onClick={toggle}>
              {playing ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
            </button>
            <input name="sample-time" aria-label="Seek sample video" type="range" min={0} max={duration} step="any" value={time}
              aria-valuetext={timecode(time)} disabled={!duration}
              style={{ backgroundSize: (duration ? time / duration * 100 : 0) + "% var(--scrubber-h), 100% var(--scrubber-h)" }}
              onChange={e => { if (ref.current) ref.current.currentTime = e.target.valueAsNumber; setTime(e.target.valueAsNumber); }} />
            <span>{timecode(time)}<span> / {timecode(duration)}</span></span>
            <button type="button" aria-label={full ? "Exit fullscreen" : "Fullscreen"} onClick={() => {
              if (full) document.exitFullscreen().catch(() => {});
              else if (frame.current?.requestFullscreen) frame.current.requestFullscreen().catch(() => {});
              else (ref.current as HTMLVideoElement & { webkitEnterFullscreen?: () => void })?.webkitEnterFullscreen?.();
            }}>
              {full ? <Minimize size={16} /> : <Maximize size={16} />}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function ReviewControls({ compact = false, value, onChange, idle = true }: {
  compact?: boolean; idle?: boolean; value: Review; onChange: (value: Review) => void;
}) {
  const [remaining, setRemaining] = useState(0);
  const [manual, setManual] = useState(false);
  const [hover, setHover] = useState(false);
  const { paused } = usePlayback();
  const clip = compact ? packing : hook;
  const pending = value === status.review;
  const approved = value === status.approved;
  const automatic = idle && !manual && !hover && !paused;

  useEffect(() => {
    if (!manual && !automatic && !remaining) return;
    if (remaining) {
      const tick = setTimeout(() => setRemaining(remaining - 1), 1000);
      return () => clearTimeout(tick);
    }
    if (!automatic) return;
    const cycle = setTimeout(() => {
      onChange(pending ? status.approved : status.review);
      if (pending) setRemaining(8);
    }, pending ? 4400 : 3600);
    return () => clearTimeout(cycle);
  }, [remaining, automatic, manual, pending, onChange]);

  function decide(next: Review) {
    setManual(true);
    setRemaining(next === status.review ? 0 : 8);
    onChange(next);
  }

  const synced = approved && (!compact || !remaining);
  const delivery = synced ? "Synced" : pending ? "Waiting" : approved ? "Queued" : status.held;
  return (
    <div className={s.inspector} data-compact={compact}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      onFocus={() => setManual(true)}>
      <div className={s.heading}>
        <b>Daily QA</b>
        <span data-status={value}>{value}</span>
      </div>
      <div>
        <h3>{clip.title}</h3>
        <p>{clip.handle} · {campaign}</p>
      </div>
      {!compact && <div className={s.proof}>
        <span><CircleCheck size={16} /> {hook.file} · 9:16 · Original upload</span>
        <code><Fingerprint size={16} /> SHA-256 {hookHash}</code>
      </div>}
      <div className={s.decisions} aria-live={manual ? "polite" : "off"}>
        {pending ? <>
          <button onClick={() => decide(status.approved)}><Check size={16} />{compact ? "Approve" : "Approve clip"}</button>
          <button onClick={() => decide(status.held)}>Hold</button>
        </> : <button onClick={() => decide(status.review)}><Undo2 size={15} />{remaining ? "Undo · " + remaining + "s" : "Review again"}</button>}
      </div>
      {!compact && <div className={s.payout}>
        <span>Friday payout</span>
        <b data-status={value}>{portal.pending} · {approved ? status.ready : pending ? "Pending" : status.held}</b>
      </div>}
      {compact ? <div className={s.sync}>
        <div className={s.heading}>
          Review updates
          <span data-status={synced ? status.approved : undefined}>
            {delivery}
          </span>
        </div>
        <IntegrationFlow reviewOnly />
      </div> : <div className={s.deliveries}>
        {(["discord", "airtable"] as const).map(provider => (
          <div key={provider}>
            <IntegrationMark name={provider} />{provider === "discord" ? "Discord" : "Airtable"}
            <span data-status={synced ? status.approved : value === status.held ? status.held : undefined}>
              {delivery}
            </span>
          </div>
        ))}
      </div>}
    </div>
  );
}

function Panel({ tab, decision }: { tab: Exclude<Tab, "Daily QA">; decision: Review }) {
  return (
    <div className={s.panel} role="region" aria-label={tab}>
      <h3>{tab === "Payouts" ? "Friday Payout Close" : tab}</h3>
      {tab === "Payouts" && <DemoLedger decision={decision} />}
      {tab === "Roster" && ([
        [creator.kai, "KL", hook.title, status.verified, status.approved],
        [creator.ari, "AP", packing.title, status.verified, status.approved],
        [creator.devon, "DW", "Tax form needed", status.missing, status.held],
        [creator.tessa, "T", "View milestone", status.audit, status.held],
        [creator.maya, "M", "Live post link needed", status.held, status.held],
        [creator.lena, "L", renamed, status.blocked, status.blocked],
      ] as const).map(([handle, initials, detail, label, state]) => (
        <div key={handle} className={s.row}>
          <b className={s.avatar} aria-hidden>{initials}</b>
          <div>{handle}<small>{detail}</small></div>
          <span data-status={state}>{label}</span>
        </div>
      ))}
      {tab === "Clients" && <>
        <div className={s.client}><Building2 size={16} />Campaign brief · <b>{campaign}</b></div>
        {demoLines.map(({ clip, handle, title }) => {
          const review = clip === "hook" ? decision : status.approved;
          return <div key={clip} className={s.row}>
            <SquarePlay size={18} />
            <div>{title}<small>{handle}</small></div>
            <span data-status={review}>{review}</span>
          </div>;
        })}
        <dl className={s.costs}>
          {([["Retainer", retainer], ["Creator costs", costs], ["Margin", margin]] as const).map(([label, amount]) =>
            <div key={label}><dt>{label}</dt><dd>{money(amount)}</dd></div>)}
        </dl>
      </>}
      {tab === "Connections" && ([
        ["slack", "Slack", "Review notifications", "Connected"],
        ["discord", "Discord", "Creator updates", "Connected"],
        ["airtable", "Airtable", "Clip status sync", "Connected"],
        ["wise", "Wise", "Friday payouts", "CSV export"],
        ["dots", "Dots", "Friday payouts", "CSV export"],
      ] as const).map(([provider, name, detail, label]) => (
        <div key={provider} className={s.row}>
          <IntegrationMark name={provider} />
          <div>{name}<small>{detail}</small></div>
          <span data-status={label === "Connected" ? status.approved : undefined}>{label}</span>
        </div>
      ))}
    </div>
  );
}

export default function ProofStage() {
  const [tab, setTab] = useState<Tab>("Daily QA");
  const [decision, setDecision] = useState<Review>(status.review);
  const { paused, toggle } = usePlayback();
  const [animate, setAnimate] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [interacted, setInteracted] = useState(false);
  return (
    <section className={s.window} data-animate={animate} aria-label="Interactive workspace preview"
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onPointerDown={() => setInteracted(true)} onFocus={() => setInteracted(true)}>
      <div className={s.rail}>
        <div className={s.agency}><Building2 size={16} />Sample Agency</div>
        <nav aria-label="Sample workspace">
          {sections.map(([name, Icon]) => (
            <button key={name} aria-pressed={tab === name} onClick={event => { setAnimate(event.detail > 0); setTab(name); }}>
              <Icon size={16} aria-hidden />{name}
            </button>
          ))}
        </nav>
        <button type="button" className={s.motion} aria-label={paused ? "Play sample animations" : "Pause sample animations"} onClick={toggle}>
          {paused ? <CirclePlay size={15} /> : <CirclePause size={15} />} Sample data
        </button>
      </div>
      <div className={s.qa} hidden={tab !== "Daily QA"}>
        <Player active={tab === "Daily QA"} />
        <ReviewControls value={decision} onChange={setDecision} idle={!hovered && !interacted} />
      </div>
      {tab !== "Daily QA" && <Panel key={tab} tab={tab} decision={decision} />}
    </section>
  );
}
