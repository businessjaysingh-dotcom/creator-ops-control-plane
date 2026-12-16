"use client";

import { useEffect, useState } from "react";
import RecordEditor from "@/components/RecordEditor";
import { dollars, rosterRows, type Creator, type RosterRow, type Campaign } from "@/lib/roster";
import { toggleW9 } from "../roster-actions";
import CreatorImport from "./CreatorImport";

const filters = ["All", "Ready to pay", "Held", "Portal active"] as const;
const rails = { wise: "Wise", dots: "Dots", paypal: "PayPal", trolley: "Trolley" };
type Editor = { kind: "creator"; record?: RosterRow } | { kind: "campaign"; record?: Campaign };
const columns = "grid grid-cols-2 items-center gap-x-3 gap-y-3 px-4 xl:grid-cols-[minmax(0,1.55fr)_76px_114px_108px_164px_minmax(0,1.3fr)_48px]";
const muted = "text-xs text-[var(--text-2)]";
const editClass = "min-w-11 rounded-lg text-sm font-medium hover:bg-[var(--surface-2)]";

export default function RosterWorkspace({ creators: initialCreators, campaigns: initialCampaigns }: { creators: RosterRow[]; campaigns: Campaign[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<typeof filters[number]>("All");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  const [busy, setBusy] = useState("");
  const [creators, setCreators] = useState(initialCreators);
  const [campaigns, setCampaigns] = useState(initialCampaigns);
  useEffect(() => setCreators(initialCreators), [initialCreators]);
  useEffect(() => setCampaigns(initialCampaigns), [initialCampaigns]);
  const search = query.toLowerCase().trim();
  const visible = creators.filter(row => {
    const ready = row.w9_status === "verified";
    const matches = { All: true, "Ready to pay": ready, Held: !ready, "Portal active": row.portal };
    return matches[filter] && [row.handle, row.display_name, row.email].some(value => value.toLowerCase().includes(search));
  });
  function close(message?: string, saved?: Creator | Campaign | Creator[]) {
    setEditor(null);
    setImporting(false);
    if (message) setNotice(message);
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
      for (const row of rosterRows(records, [], [])) {
        const old = byId.get(row.id);
        byId.set(row.id, old ? { ...row, approved: old.approved, pending: old.pending, unpaid: old.unpaid, held: old.held } : row);
      }
      return [...byId.values()].sort((a, b) => a.display_name.localeCompare(b.display_name));
    });
  }
  async function changeTax(row: RosterRow) {
    const next = row.w9_status === "verified" ? "missing" : "verified";
    const prompt = next === "missing" ? "Mark the W-9 as missing for" : "Confirm you checked the W-9 for";
    if (!window.confirm(prompt + " " + row.handle + "?")) return;
    setBusy(row.id);
    setNotice("");
    try {
      const result = await toggleW9({ id: row.id, previous: row.w9_status, next });
      setNotice(row.handle + " · " + result.message);
      if (result.ok) setCreators(rows => rows.map(item => item.id === row.id ? { ...item, w9_status: next } : item));
    } catch { setNotice("Could not confirm the change. Refresh the roster."); }
    finally { setBusy(""); }
  }

  return (
    <>
      {notice && (
        <div role="status" className="cr-card fixed right-4 bottom-4 left-4 z-40 flex items-center justify-between gap-3 px-4 text-sm shadow-xl sm:left-auto">
          {notice}<button className={editClass} onClick={() => setNotice("")}>Dismiss</button>
        </div>
      )}
      <section id="creators" className="cr-card scroll-mt-32 overflow-clip">
        <div className="flex flex-wrap items-center justify-between gap-2 p-4">
          <h2 className="text-lg font-semibold">Creators <span className="ml-1 font-mono text-sm text-[var(--text-muted)]">{creators.length}</span></h2>
          <div className="flex gap-2">
            {!importing && <button className="cr-btn-secondary text-sm" onClick={() => setImporting(true)}>Import CSV</button>}
            <button className="cr-btn text-sm" onClick={() => setEditor({ kind: "creator" })}>+ Add creator</button>
          </div>
        </div>
        {importing && <CreatorImport handles={new Set(creators.map(row => row.handle))} onClose={close} />}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pb-3">
          <div className="w-full sm:max-w-[300px]"><input className="cr-input w-full" type="search" aria-label="Search creators"
            placeholder="Search handle, name or email" value={query} onChange={e => setQuery(e.target.value)} /></div>
          <div className="flex flex-wrap gap-1 text-[13px]" role="group" aria-label="Creator filters">
            {filters.map(label => (
              <button key={label} aria-pressed={filter === label} onClick={() => setFilter(label)}
                className="min-w-11 rounded-full px-2 text-[var(--text-2)] aria-pressed:bg-[#7B8CFF]/10 aria-pressed:text-[#7B8CFF] sm:px-3">
                {label}
              </button>
            ))}
          </div>
        </div>
        {filter !== "All" && <p className={muted + " px-4 pb-3"}>
          {filter === "Portal active" ? "A portal email is set. Access requires a confirmed account with that email." :
            filter === "Held" ? "Paperwork is missing or pending review." : "W-9 verified. Individual earnings can still have audit holds."}
        </p>}
        <div className={columns + " hidden border-t border-[var(--border)] bg-[var(--surface-2)] py-3 text-xs text-[var(--text-2)] xl:grid"}>
          <span>Creator</span><span>Rail</span><span>This week</span><span>Unpaid USD</span><span>Paperwork</span><span>Portal email</span><span />
        </div>
        {visible.map(row => {
          const ready = row.w9_status === "verified";
          return (
            <article key={row.id} className={columns + " border-t border-[var(--border)] py-3 text-sm hover:bg-white/[0.015]"}>
              <div className="flex min-w-0 items-center gap-2.5">
                <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full border border-[var(--border-control)] bg-[var(--surface-2)] text-xs font-semibold">
                  {row.display_name.split(/\s+/).map(s => s[0]).slice(0, 2).join("").toUpperCase()}
                </span>
                <div className="min-w-0"><h3 className="font-semibold">{row.handle}</h3><p className={muted}>{row.display_name}</p></div>
              </div>
              <span className="justify-self-end rounded-md border border-[var(--border-control)] px-2 py-1 text-xs xl:justify-self-start">{rails[row.payout_rail]}</span>
              <div className="text-xs leading-5 text-[var(--text-2)]">
                <p className="xl:hidden">This week</p>
                <p><span className="font-mono text-[var(--text)]">{row.approved}</span> approved</p>
                <p><span className="font-mono text-[var(--text)]">{row.pending}</span> pending</p>
              </div>
              <div><p className={muted + " xl:hidden"}>Unpaid USD</p>
                <span className="font-mono tabular-nums">{dollars(row.unpaid)}</span>
                {row.held > 0 && <p className="text-xs text-[var(--warning)]">{dollars(row.held)} held</p>}
              </div>
              <div>
                <span className={ready ? "cr-pill-ok" : "cr-pill-held"}>{ready ? "Ready" : "Held"}</span>
                <span className={muted + " ml-1"}>W-9 {row.w9_status}</span>
                <button className="block text-xs font-medium hover:underline" disabled={!!busy} onClick={() => changeTax(row)}>
                  {busy === row.id ? "Saving…" : ready ? "Mark missing" : "Verify W-9"}
                </button>
              </div>
              <div className={muted}>
                <p className="mb-1 text-[var(--text)]">{row.portal ? "Email set" : "Email needed"}</p>
                {row.email}
              </div>
              <button className={editClass + " col-span-2 border border-[var(--border-control)] xl:col-span-1 xl:border-none"}
                aria-label={"Edit " + row.handle} onClick={() => setEditor({ kind: "creator", record: row })}>Edit</button>
            </article>
          );
        })}
        {!visible.length && <p className="p-5 text-sm text-[var(--text-2)]">{creators.length ? "No creators match these filters." : "Add a creator or import a CSV to start your roster."}</p>}
        <p className={muted + " border-t border-[var(--border)] px-4 py-3"}>Weekly counts start Monday UTC. Approved clips use review dates. Pending clips use submission dates. Unpaid totals include held earnings.</p>
      </section>
      <section id="campaigns" className="cr-card scroll-mt-32">
        <div className="flex flex-wrap items-center justify-between gap-2 p-4">
          <h2 className="text-lg font-semibold">Client campaigns <span className="font-mono text-sm text-[var(--text-muted)]">{campaigns.length}</span></h2>
          <button className="cr-btn text-sm" onClick={() => setEditor({ kind: "campaign" })}>+ Add campaign</button>
        </div>
        {campaigns.map(row => (
          <article key={row.id} className="grid grid-cols-2 items-center gap-3 border-t border-[var(--border)] px-4 py-3 text-sm sm:grid-cols-[1.3fr_1fr_1fr_1fr_auto]">
            <h3 className="font-semibold">{row.client_name}</h3>
            {([["Monthly retainer", row.monthly_retainer_cents], ["Base per clip", row.base_rate_cents], ["Streak bonus", row.streak_bonus_cents]] as const).map(([label, value]) =>
              <div key={label}><p className={muted}>{label}</p><span className="font-mono tabular-nums">{dollars(value)}</span></div>)}
            <button className={editClass + " col-span-2 sm:col-span-1"} aria-label={"Edit " + row.client_name}
              onClick={() => setEditor({ kind: "campaign", record: row })}>Edit</button>
          </article>
        ))}
        {!campaigns.length && <p className={muted + " px-4 pb-4"}>Add a campaign to set rates for your creators.</p>}
      </section>
      {editor && <RecordEditor {...editor} onClose={close} />}
    </>
  );
}
