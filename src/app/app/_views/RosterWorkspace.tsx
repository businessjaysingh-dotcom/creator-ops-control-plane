"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getCoreRowModel, getSortedRowModel, useReactTable, type ColumnDef } from "@tanstack/react-table";
import { KpiCard, KpiStrip } from "@/components/ui/Kpi";
import { InstagramIcon, TikTokIcon, YouTubeIcon } from "@/components/Icons";
import { ArrowDown, ArrowUp, ArrowUpDown, ArrowDownRight, Link2, ListFilter, Plus, Search, Upload } from "lucide-react";
import { platformNames, stallLabel, type summarizeHandles } from "@/lib/social-accounts";
import PostStatus from "@/components/PostStatus";
import RecordEditor from "@/components/RecordEditor";
import { dollars, filterRoster, rosterFilters, rosterHref, rosterRows, withPacing, type Creator, type RosterFilter, type RosterRow, type Campaign } from "@/lib/roster";
import { editClass, rails, TaxControl, useCreatorNotice } from "./CreatorControls";
import CreatorImport from "./CreatorImport";

const platformIcons = { instagram: InstagramIcon, tiktok: TikTokIcon, youtube: YouTubeIcon };

type Editor = { kind: "creator"; record?: RosterRow } | { kind: "campaign"; record?: Campaign };
const muted = "text-xs text-[var(--text-2)]";
export function creatorSubmitPath(path: string, creator: Creator, campaigns: Campaign[]) {
  const url = new URL(path, "https://cadence.invalid");
  if (url.pathname !== "/submit") return null;
  url.searchParams.set("creator", creator.handle);
  const campaign = campaigns.find(c => c.id === creator.default_campaign_id);
  if (campaign?.agencyToken) url.searchParams.set("agency", campaign.agencyToken);
  if (campaign) url.searchParams.set("campaign", campaign.client_name);
  return url.pathname + url.search;
}

export function CopySubmitLink({ path, creator, campaigns }: {
  path?: string; creator: Creator; campaigns: Campaign[];
}) {
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    if (!feedback) return;
    const timeout = setTimeout(() => setFeedback(""), 2200);
    return () => clearTimeout(timeout);
  }, [feedback]);
  if (!path) return null;
  const href = creatorSubmitPath(path, creator, campaigns);
  if (!href) return <span className="text-xs text-[var(--text-muted)]">Link unavailable</span>;
  return (
    <button type="button" className="roster-action cr-press shrink-0 rounded-lg px-1 text-xs font-medium"
      aria-live="polite" onClick={async () => {
        try {
          await navigator.clipboard.writeText(window.location.origin + href);
          setFeedback("Link copied");
        } catch {
          setFeedback("Copy failed");
        }
      }}>
      {feedback || "Copy submit link"}<span className="sr-only"> for {creator.handle}</span>
    </button>
  );
}

export default function RosterWorkspace({ handles, submitPath, onboarding, creators: initialCreators, campaigns: initialCampaigns, initial }: {
  handles?: ReturnType<typeof summarizeHandles> | null;
  onboarding?: string; submitPath?: string; initial?: { filter: RosterFilter; q: string }; creators: RosterRow[]; campaigns: Campaign[] }) {
  const [query, setQuery] = useState(initial?.q ?? "");
  const [filter, setFilter] = useState<RosterFilter>(initial?.filter ?? "All");
  const [editor, setEditor] = useState<(Editor & { animate: boolean }) | null>(null);
  const [importing, setImporting] = useState(false);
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
  const visible = useMemo(() => filterRoster(paced, filter, query), [paced, filter, query]);
  const columns = useMemo<ColumnDef<RosterRow>[]>(() => [
    { header: "Creator", accessorKey: "handle" },
    { header: "Handles", id: "handles", accessorFn: row => handles?.[row.id]?.count ?? 0, enableSorting: !!handles },
    { header: "Pays via", accessorKey: "payout_rail" },
    { header: "Clips this week", accessorKey: "approved" },
    { header: "Unpaid", accessorKey: "unpaid" },
    { header: "Tax form", accessorKey: "w9_status" },
    { header: "Portal email", accessorKey: "email" },
    { header: "Actions", id: "actions", enableSorting: false },
  ], [handles]);
  const table = useReactTable({
    data: visible, columns, getRowId: row => row.id, manualFiltering: true, enableMultiSort: false,
    getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel(),
  });
  const sort = table.getState().sorting[0];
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
  const { toast, busy, changeTax, setNotice } = useCreatorNotice((id, next, form) => {
    setCreators(rows => rows.map(row => row.id === id ? { ...row, w9_status: next, tax_form_type: form } : row));
  });

  return (
    <>
      {toast}
      <section id="creators" className="scroll-mt-32" aria-label="Creators">
        <KpiStrip className="workspace-kpis mb-5" aria-label="Roster totals">
          <KpiCard label="Creators" value={paced.length} />
          <KpiCard label="Active handles" value={handles
            ? Object.values(handles).reduce((sum, summary) => sum + summary.count, 0)
            : <span role="status" className="text-sm font-medium tracking-normal">Handles unavailable</span>} />
          <KpiCard label="Holds / behind pace" value={paced.filter(row => row.held > 0 || row.behindPace).length} />
          <KpiCard label="Monthly retainers" value={dollars(campaigns.reduce((sum, row) => sum + row.monthly_retainer_cents, 0))} />
        </KpiStrip>
        <div className="roster-toolbar md:flex! md:flex-wrap">
          <label className="roster-search md:flex-[1_0_160px]">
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
          <div className="roster-sort flex items-center gap-2 lg:hidden">
            <select className="cr-input min-w-0 flex-1" aria-label="Sort creators by" value={sort?.id ?? ""}
              onChange={event => table.setSorting(event.target.value ? [{ id: event.target.value, desc: false }] : [])}>
              <option value="">Sort by</option>
              {table.getAllLeafColumns().filter(column => column.getCanSort()).map(column =>
                <option key={column.id} value={column.id}>{String(column.columnDef.header)}</option>)}
            </select>
            <button type="button" disabled={!sort} className="cr-btn-secondary px-2"
              aria-label={sort?.desc ? "Sort ascending" : "Sort descending"}
              onClick={() => table.getColumn(sort.id)?.toggleSorting(!sort.desc)}>
              {sort?.desc ? <ArrowDown size={16} aria-hidden /> : <ArrowUp size={16} aria-hidden />}
            </button>
          </div>
          <button className="cr-btn-secondary" aria-expanded={importing} disabled={importing} onClick={() => setImporting(true)}>
            <Upload size={16} aria-hidden /> Import CSV
          </button>
          <button type="button" className="cr-btn-secondary max-md:col-span-full"
            disabled={!onboarding} onClick={async () => {
              if (!onboarding) return;
              try {
                await navigator.clipboard.writeText(window.location.origin + onboarding);
                setNotice({ text: "Onboarding link copied" });
              } catch {
                setNotice({ text: "Could not copy the link. Allow clipboard access and try again." });
              }
            }}>
            <Link2 size={16} aria-hidden />{onboarding ? "Copy onboarding link" : "Link unavailable"}
          </button>
          <button className="cr-btn" onClick={event => setEditor({ animate: event.detail > 0, kind: "creator" })}>
            <Plus size={16} aria-hidden /> Add creator
          </button>
        </div>
        {importing && <CreatorImport handles={new Set(creators.map(row => row.handle))} onClose={close} />}
        {filter !== "All" && <p className={muted + " pb-3"}>
          {filter === "Behind pace" ? "These creators have fewer approved clips than their weekly target." :
            filter === "Portal active" ? "A portal email is set. Access requires a confirmed account with that email." :
            filter === "Held" ? "Paperwork is missing or pending review." : "Tax form verified. Individual earnings can still have audit holds."}
        </p>}
        <p className="sr-only" role="status" aria-live="polite">
          {visible.length} {visible.length === 1 ? "creator" : "creators"} shown. {behind} behind pace this week.
        </p>
        <table className="roster-list" aria-label="Creator roster in USD">
          <thead className="hidden lg:block">
            {table.getHeaderGroups().map(group => (
              <tr key={group.id}>
                {group.headers.map(({ column, id }) => {
                  const direction = column.getIsSorted();
                  const SortIcon = direction === "asc" ? ArrowUp : direction === "desc" ? ArrowDown : ArrowUpDown;
                  const label = String(column.columnDef.header);
                  return (
                    <th key={id} scope="col" aria-sort={!column.getCanSort() ? undefined
                      : direction === "asc" ? "ascending" : direction === "desc" ? "descending" : "none"}>
                      {column.getCanSort() ? (
                        <button type="button" onClick={column.getToggleSortingHandler()}>
                          {label}<SortIcon size={13} aria-hidden />
                        </button>
                      ) : label}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map(({ original: row }) => {
              const summary = handles?.[row.id];
              const count = summary?.count ?? 0;
              return (
                <tr key={row.id}>
                  <th scope="row" className="roster-person">
                    <span aria-hidden="true" className="roster-avatar">
                      {row.display_name.split(/\s+/).map(s => s[0]).slice(0, 2).join("").toUpperCase()}
                    </span>
                    <Link className="creator-link flex min-w-0 flex-col justify-center" prefetch={false} href={rosterHref({ filter, q: query }, row.id)}>
                      <span className="block truncate font-semibold" title={row.handle}>{row.handle}</span>
                      <span className="block truncate text-[var(--text-2)]" title={row.display_name}>{row.display_name}</span>
                    </Link>
                  </th>
                  <td className="roster-handles">
                    <span className="roster-label">Handles</span>
                    {handles ? <div className="flex flex-wrap items-center gap-1">
                      <span className="mr-0.5">{count}</span>
                      {summary?.platforms?.map(platform => {
                        const Icon = platformIcons[platform];
                        return <span key={platform} title={platformNames[platform]}
                          className="rounded bg-[var(--surface-2)] p-1 text-[var(--text-2)]">
                          <Icon className="size-3.5" /><span className="sr-only">{platformNames[platform]}</span>
                        </span>;
                      })}
                    </div> : "Unavailable"}
                    {summary?.stalled && <span className="cr-pill-held" title={stallLabel}>
                      Stalled<span className="sr-only">. {stallLabel}</span>
                    </span>}
                  </td>
                  <td><span className="roster-label">Pays via</span>{rails[row.payout_rail]}</td>
                  <td className="roster-week">
                    <span className="roster-label">Clips this week</span>
                    <p className="flex items-center gap-1 tabular-nums">
                      {row.weeklyTarget > 0 ? (
                        <>
                          <span aria-hidden="true">{row.approved} / {row.weeklyTarget}</span>
                          <span className="sr-only">{row.approved} approved out of {row.weeklyTarget}</span>
                          {row.behindPace && <>
                            <ArrowDownRight aria-hidden size={15} className="text-[var(--warning)]" />
                          </>}
                        </>
                      ) : `${row.approved} approved`}
                    </p>
                    {row.behindPace && <span className="cr-pill-held">Behind pace</span>}
                    {row.pending > 0 && <p>{row.pending} pending</p>}
                    {row.approved > 0 && <PostStatus href={row.livePost} title={row.handle} count={row.posted} />}
                    {row.posted > 0 && row.approved > row.posted && (
                      <p className="text-[var(--text-muted)]">{row.approved - row.posted} not posted yet</p>
                    )}
                  </td>
                  <td className="roster-unpaid">
                    <span className="roster-label">Unpaid</span>
                    <span className={row.unpaid === 0 ? "text-[var(--text-muted)]" : "font-medium"}>{dollars(row.unpaid)}</span>
                    {row.held > 0 && <p className="cr-pill-held">{dollars(row.held)} held</p>}
                  </td>
                  <td className="roster-tax">
                    <span className="roster-label">Tax form</span>
                    <TaxControl variant="roster" row={row} busy={busy} changeTax={changeTax} />
                  </td>
                  <td className="roster-portal">
                    <span className="roster-label">Portal email</span>
                    {row.portal ? <span className="roster-email block truncate" title={row.email}>{row.email}</span>
                      : <span className="text-[var(--text-muted)]">Email needed</span>}
                  </td>
                  <td className="roster-edit">
                    <CopySubmitLink path={submitPath} creator={row} campaigns={campaigns} />
                    <button className={editClass} aria-label={"Edit " + row.handle}
                      onClick={event => setEditor({ animate: event.detail > 0, kind: "creator", record: row })}>Edit</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!visible.length && <p className="py-5 text-sm text-[var(--text-2)]">{creators.length ? "No creators match these filters." : "Add a creator or import a CSV to start your roster."}</p>}
        <p className="py-3 text-xs text-[var(--text-muted)]">
          Targets count clips uploaded and approved since Monday. Unpaid totals include holds.
        </p>
      </section>
      <section id="campaigns" className="mt-6 scroll-mt-32">
        <div className="flex flex-wrap items-center justify-between gap-2 py-3">
          <h2 className="text-lg font-semibold">Client campaigns <span className="text-sm tabular-nums text-[var(--text-muted)]">{campaigns.length}</span></h2>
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
              <div key={label}><p className={muted}>{label}</p><span className="font-medium tabular-nums">{dollars(value)}</span></div>)}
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
