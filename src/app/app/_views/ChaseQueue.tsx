"use client";

import { useEffect, useState, useTransition } from "react";
import { Copy, Mail } from "lucide-react";
import { chaseMessage, chaseState, type ChaseItem } from "@/lib/chase-queue";
import { dollars } from "@/lib/roster";
import { recordChase } from "../chase-actions";

const date = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC", timeZoneName: "short",
});

function ChaseRow({ item, agency, origin, now }: {
  item: ChaseItem; agency: string; origin: string; now: number;
}) {
  const [channel, setChannel] = useState<"copy" | "email" | "manual">("manual");
  const [feedback, setFeedback] = useState("");
  const [busy, start] = useTransition();
  const state = chaseState(item, now);
  const message = chaseMessage(item, agency, origin);
  const email = item.email && origin && "mailto:" + encodeURIComponent(item.email).replace("%40", "@")
    + "?subject=" + encodeURIComponent("Payout follow-up from " + agency) + "&body=" + encodeURIComponent(message);

  function mark() {
    setFeedback("");
    start(async () => {
      try {
        const result = await recordChase({ creatorId: item.creatorId, reason: item.reason, channel });
        if (result.ok) return;
      } catch {
        // A connection failure can leave the outcome unknown.
      }
      setFeedback("Couldn’t confirm this chase. Refresh before trying again.");
    });
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-4">
      <div className="min-w-0 flex-1 basis-80">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h3 className="font-semibold text-[var(--text)]">{item.handle}</h3>
          <span className="max-w-[260px] truncate text-[var(--text-2)]" title={item.email || undefined}>{item.email || "No email"}</span>
          <span className={state === "Waiting"
            ? "rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 text-xs text-[var(--text-2)]"
            : "cr-pill-held"}>
            {state}
          </span>
        </div>
        <p className="mt-1 text-[var(--text)]">{item.label} <span className="font-medium tabular-nums text-[var(--warning)]">· {dollars(item.cents)} held</span></p>
        <p className="mt-1 flex flex-wrap gap-x-3 text-xs leading-5 text-[var(--text-2)]">
          <span>{item.attempts} {item.attempts === 1 ? "attempt" : "attempts"}</span>
          <span>Last chased {item.last ? date.format(Date.parse(item.last)) : "never"}</span>
          <span>Next due {item.next ? date.format(Date.parse(item.next)) : "now"}</span>
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] font-medium">
        <button type="button" disabled={!origin || busy} className="inline-flex items-center gap-1.5" onClick={async () => {
          try {
            await navigator.clipboard.writeText(message);
            setChannel("copy");
            setFeedback("Message copied");
          } catch {
            setFeedback("Allow clipboard access and try again.");
          }
        }}><Copy size={15} aria-hidden />Copy message</button>
        {email && <a className="inline-flex min-h-11 items-center gap-1.5" href={email}
          onClick={() => { setChannel("email"); setFeedback(""); }}>
          <Mail size={15} aria-hidden />Open email
        </a>}
        <button type="button" className="cr-btn-secondary inline-grid place-items-center" disabled={busy} onClick={mark}>
          <span className={busy ? "col-start-1 row-start-1 invisible" : "col-start-1 row-start-1"}>Mark chased</span>
          <span className={busy ? "col-start-1 row-start-1" : "col-start-1 row-start-1 invisible"} aria-hidden={!busy}>Saving...</span>
        </button>
      </div>
      {feedback && <p role="status" className="basis-full text-[var(--text-2)]">{feedback}</p>}
    </li>
  );
}

export default function ChaseQueue({ items, agency, asOf }: {
  items: ChaseItem[]; agency: string; asOf: number;
}) {
  const [origin, setOrigin] = useState("");
  const [now, setNow] = useState(asOf);
  useEffect(() => {
    setOrigin(window.location.origin);
    setNow(Date.now());
  }, [asOf]);
  const waiting = items.filter(item => chaseState(item, now) === "Waiting");
  const visible = items.filter(item => chaseState(item, now) !== "Waiting");
  const due = waiting.reduce((time, item) => Math.min(time, Date.parse(item.next!)), Infinity);
  useEffect(() => {
    if (!Number.isFinite(due)) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(1, due - Date.now()));
    return () => window.clearTimeout(timer);
  }, [due]);

  const rows = (list: ChaseItem[]) => <ul className="divide-y divide-[var(--border)]">
    {list.map(item => <ChaseRow key={item.key + item.attempts} item={item} agency={agency} origin={origin} now={now} />)}
  </ul>;

  return (
    <section className="cr-card px-4 text-sm tabular-nums" aria-labelledby="chase-title">
      <h2 id="chase-title" className="py-3 font-semibold">Holds and Chase Queue</h2>
      {!items.length ? <p className="pb-4 text-[var(--text-2)]">No payout holds to chase.</p> :
        <div className="border-t border-[var(--border)]">
          {rows(visible)}
          {waiting.length > 0 && <details className="border-t border-[var(--border)]">
            <summary className="min-h-11 cursor-pointer py-3 font-medium">Waiting ({waiting.length})</summary>
            {rows(waiting)}
          </details>}
        </div>}
    </section>
  );
}
