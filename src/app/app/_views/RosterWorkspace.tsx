"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDownRight, ExternalLink, ListFilter, Plus, Search, Upload } from "lucide-react";
import RecordEditor from "@/components/RecordEditor";
import { dollars, filterRoster, rosterFilters, rosterRows, withPacing, type Creator, type RosterFilter, type RosterRow, type Campaign } from "@/lib/roster";
import { toggleW9 } from "../roster-actions";
import CreatorImport from "./CreatorImport";

const rails = { wise: "Wise", dots: "Dots", paypal: "PayPal", trolley: "Trolley" };
type Editor = { kind: "creator"; record?: RosterRow } | { kind: "campaign"; record?: Campaign };
const muted = "text-xs text-[var(--text-2)]";
const editClass = "roster-action shrink-0 min-w-11 rounded-lg text-sm font-medium";

type TaxChange = Pick<Creator, "id" | "handle"> & {
  previous: Creator["w9_status"];
  next: Creator["w9_status"];
};
type Notice = { text: string; undo?: TaxChange; expiresAt?: number };

export async function saveW9(change: TaxChange, restoring: boolean, onSaved: () => void): Promise<Notice> {
  const { id, handle, previous, next } = change;
  const result = await toggleW9({ id, previous, next });
  if (!result.ok) return { text: handle + " · " + result.message };
  onSaved();
  if (restoring) return { text: `Restored ${handle}’s W-9 status to ${next}.` };
  return {
    text: handle + " · " + result.message,
    undo: { id, handle, previous: next, next: previous },
    expiresAt: Date.now() + 8000,
  };
}

export function RosterToast({ notice, dismiss, restore }: {
  notice: Notice | null; dismiss: () => void; restore: (change: TaxChange) => void;
}) {
  const undo = notice?.undo;
  return (
    <div role="status" aria-live="polite" aria-atomic="true">
      {notice && (
        <div className="cr-card fixed right-4 bottom-4 left-4 z-40 flex items-center gap-3 px-4 py-1 text-sm sm:left-auto sm:max-w-md">
          <span className="mr-auto min-w-0">{notice.text}</span>
          {undo && <button className="cr-press min-h-11 min-w-11 shrink-0 font-semibold" onClick={() => {
            if (notice.expiresAt && Date.now() < notice.expiresAt) restore(undo);
            else dismiss();
          }}>Undo</button>}
          <button className={editClass} onClick={dismiss}>Dismiss</button>
        </div>
      )}
    </div>
  );
}

export default function RosterWorkspace({ creators: initialCreators, campaigns: initialCampaigns }: { creators: RosterRow[]; campaigns: Campaign[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<RosterFilter>("All");
  const [editor, setEditor] = useState<(Editor & { animate: boolean }) | null>(null);
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  useEffect(() => {
    if (!notice) return;
    const delay = notice.expiresAt ? Math.max(0, notice.expiresAt - Date.now()) : 5000;
    const timer = setTimeout(() => setNotice(current => current === notice ? null : current), delay);
    return () => clearTimeout(timer);
  }, [notice]);
  const [busy, setBusy] = useState("");
  const [creators, setCreators] = useState(initialCreators);
  const [campaigns, setCampaigns] = useState(initialCampaigns);
  // The streamed Roster can mount after the router has already looked for the anchor.
  useEffect(() => {
    if (window.location.hash !== "#campaigns") return;
    const frame = requestAnimationFrame(() => document.getElementById("campaigns")?.scrollIntoView());
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => setCreators(initialCreators), [initialCreators]);
  useEffect(() => setCampaigns(initialCampaigns), [initialCampaigns]);
  const paced = useMemo(() => withPacing(creators, campaigns), [creators, campaigns]);
  const behind = paced.filter(row => row.behindPace).length;
  const visible = filterRoster(paced, filter, query);
  function close(message?: string, saved?: Creator | Campaign | Creator[]) {
    setEditor(null);
    setImporting(false);
    if (message) setNotice({ text: message });
    if (!saved) return;
    if (!Array.isArray(saved) && "client_name" in saved) {
      setCampaigns(rows => [...rows.filter(row => row.id !== saved.id), saved]
        .sort((a, b) => a.client_name.localeCompare(b.client_name)));
      return;
    }
    // Only merge acknowledged writes. Preserve weekly activity and ledger balances.
    const records = Array.isArray(saved) ? saved : [saved];
    setCreators(rows => {
      const byId = new Map(rows.map(row => [row.id, row]));
      for (const record of records) {
        const old = byId.get(record.id);
        byId.set(record.id, old ? { ...old, ...record, portal: !!record.email } : rosterRows([record], [], [])[0]);
      }
      return [...byId.values()].sort((a, b) => a.display_name.localeCompare(b.display_name));
    });
  }
  async function changeTax(change: TaxChange, restoring = false) {
    if (busy) return;
    setBusy(change.id);
    setNotice(null);
    try {
      setNotice(await saveW9(change, restoring, () => {
        setCreators(rows => rows.map(row => row.id === change.id ? { ...row, w9_status: change.next } : row));
      }));
    } catch {
      setNotice({ text: "Could not confirm the change. Refresh the roster." });
    } finally {
      setBusy("");
    }
  }

  return (
    <>
      <RosterToast notice={notice} dismiss={() => setNotice(null)} restore={change => changeTax(change, true)} />
      <section id="creators" className="scroll-mt-32" aria-label="Creators">
        <div className="roster-toolbar">
          <label className="roster-search">
            <Search size={16} aria-hidden />
            <input className="cr-input w-full" type="search" name="creators" autoComplete="off" spellCheck={false}
              aria-label="Search creators" placeholder="Search…" value={query} onChange={e => setQuery(e.target.value)} />
          </label>
          {behind > 0 && (
            <button type="button" className="roster-pace cr-press" aria-pressed={filter === "Behind pace"}
              onClick={() => { setQuery(""); setFilter(filter === "Behind pace" ? "All" : "Behind pace"); }}>
              <span><ArrowDownRight size={15} aria-hidden />{behind} behind pace</span>
            </button>
          )}
          <label className="roster-filter">
            <ListFilter size={16} aria-hidden />
            <select className="cr-input" name="filter" aria-label="Creator filters" value={filter}
              onChange={event => setFilter(event.target.value as typeof filter)}>
              {rosterFilters.map(value => <option key={value} value={value}>
                {value === "All" ? "All creators" : value === "Behind pace" ? `Behind pace (${behind})` : value}
              </option>)}
            </select>
          </label>
          <button className="cr-btn-secondary" aria-expanded={importing} disabled={importing} onClick={() => setImporting(true)}>
            <Upload size={16} aria-hidden /> Import CSV
          </button>
          <button className="cr-btn" onClick={event => setEditor({ animate: event.detail > 0, kind: "creator" })}>
            <Plus size={16} aria-hidden /> Add creator
          </button>
        </div>
        {importing && <CreatorImport handles={new Set(creators.map(row => row.handle))} onClose={close} />}
        {filter !== "All" && <p className={muted + " pb-3"}>
          {filter === "Behind pace" ? "These creators have fewer approved clips than their weekly target." :
            filter === "Portal active" ? "A portal email is set. Access requires a confirmed account with that email." :
            filter === "Held" ? "Paperwork is missing or pending review." : "W-9 verified. Individual earnings can still have audit holds."}
        </p>}
        <p className="sr-only" role="status" aria-live="polite">
          {visible.length} {visible.length === 1 ? "creator" : "creators"} shown. {behind} behind pace this week.
        </p>
        <table className="roster-list" aria-label="Creator roster in USD">
          <thead className="hidden lg:grid">
            <tr>
              <th scope="col">Creator <span className="ml-1 text-[var(--text-muted)]">{visible.length}</span></th>
              <th scope="col">Pays via</th>
              <th scope="col">Clips this week</th>
              <th scope="col">Unpaid</th>
              <th scope="col">W-9</th>
              <th scope="col">Portal email</th>
              <th scope="col"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {visible.map(row => {
              const ready = row.w9_status === "verified";
              const status = ready ? "Verified" : row.w9_status === "pending" ? "Pending" : "Missing";
              const action = ready ? "Mark missing" : "Verify W-9";
              return (
                <tr key={row.id}>
                  <th scope="row" className="roster-person">
                    <span aria-hidden="true" className="roster-avatar">
                      {row.display_name.split(/\s+/).map(s => s[0]).slice(0, 2).join("").toUpperCase()}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold" title={row.handle}>{row.handle}</span>
                      <span className="block truncate text-[var(--text-2)]" title={row.display_name}>{row.display_name}</span>
                    </span>
                  </th>
                  <td><span className="roster-label">Pays via</span>{rails[row.payout_rail]}</td>
                  <td className="roster-week">
                    <span className="roster-label">Clips this week</span>
                    <p className="flex items-center gap-1 tabular-nums">
                      {row.weeklyTarget > 0 ? (
                        <>
                          <span aria-hidden="true">{row.approved} / {row.weeklyTarget}</span>
                          <span className="sr-only">{row.approved} approved out of {row.weeklyTarget}</span>
                          {row.behindPace && <>
                            <ArrowDownRight aria-hidden size={15} className="text-[#7B8CFF]" />
                            <span className="sr-only">Behind pace</span>
                          </>}
                        </>
                      ) : `${row.approved} approved`}
                    </p>
                    {row.pending > 0 && <p>{row.pending} pending</p>}
                    {row.livePost && (
                      <a className="roster-post" href={row.livePost} target="_blank" rel="noopener noreferrer"
                        aria-label={`Live post by ${row.handle} (opens in a new tab)`}>
                        Live post <ExternalLink size={13} aria-hidden />
                      </a>
                    )}
                  </td>
                  <td className="roster-unpaid">
                    <span className="roster-label">Unpaid</span>
                    <span className="font-medium">{dollars(row.unpaid)}</span>
                    {row.held > 0 && <p className="text-xs text-[var(--warning)]">{dollars(row.held)} held</p>}
                  </td>
                  <td className="roster-tax">
                    <span className="roster-paperwork" data-state={ready ? "ready" : "held"}>
                      <span className="lg:sr-only">W-9 </span>{status}
                      <span className="sr-only">{ready ? ", ready" : ", held"}</span>
                    </span>
                    <button className="cr-press" disabled={!!busy} aria-busy={busy === row.id}
                      aria-label={ready ? "Mark missing W-9 for " + row.handle : "Verify W-9 for " + row.handle} onClick={() => changeTax({
                        id: row.id, handle: row.handle, previous: row.w9_status, next: ready ? "missing" : "verified",
                      })}>
                      {busy === row.id ? "Saving…" : action}
                    </button>
                  </td>
                  <td className="roster-portal">
                    <span>{row.portal ? "Portal email saved" : "Email needed"}</span>
                    <span className="block truncate" title={row.email}>{row.email}</span>
                  </td>
                  <td className="roster-edit">
                    <button className={editClass} aria-label={"Edit " + row.handle}
                      onClick={event => setEditor({ animate: event.detail > 0, kind: "creator", record: row })}>Edit</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!visible.length && <p className="py-5 text-sm text-[var(--text-2)]">{creators.length ? "No creators match these filters." : "Add a creator or import a CSV to start your roster."}</p>}
        <div className={muted + " space-y-1 py-4"}>
          <p>Clips count toward targets when uploaded and approved in Cadence this week.</p>
          <p>This week starts Monday. Unpaid totals include held lines.</p>
        </div>
      </section>
      <section id="campaigns" className="mt-6 scroll-mt-32">
        <div className="flex flex-wrap items-center justify-between gap-2 py-3">
          <h2 className="text-lg font-semibold">Client campaigns <span className="font-mono text-sm text-[var(--text-muted)]">{campaigns.length}</span></h2>
          <button className="cr-btn-secondary text-sm" onClick={event => setEditor({ animate: event.detail > 0, kind: "campaign" })}>+ Add campaign</button>
        </div>
        {campaigns.map(row => (
          <article key={row.id} className="grid grid-cols-2 items-center gap-3 border-t border-[var(--border)] py-3 text-sm sm:grid-cols-[1.3fr_1fr_1fr_1fr_auto]">
            <div className="min-w-0">
              <h3 className="font-semibold [overflow-wrap:anywhere]">{row.client_name}</h3>
              <p className={muted + " tabular-nums"}>{row.weekly_clip_target
                ? `${row.weekly_clip_target} ${row.weekly_clip_target === 1 ? "clip" : "clips"} / week`
                : "No weekly target"}</p>
            </div>
            {([["Monthly retainer", row.monthly_retainer_cents], ["Base per clip", row.base_rate_cents], ["Streak bonus", row.streak_bonus_cents]] as const).map(([label, value]) =>
              <div key={label}><p className={muted}>{label}</p><span className="font-mono tabular-nums">{dollars(value)}</span></div>)}
            <button className={editClass + " col-span-2 sm:col-span-1"} aria-label={"Edit " + row.client_name}
              onClick={event => setEditor({ animate: event.detail > 0, kind: "campaign", record: row })}>Edit</button>
          </article>
        ))}
        {!campaigns.length && <p className={muted + " px-4 pb-4"}>Add a campaign to set rates for your creators.</p>}
      </section>
      {editor && <RecordEditor {...editor} campaigns={campaigns} onClose={close} />}
    </>
  );
}
