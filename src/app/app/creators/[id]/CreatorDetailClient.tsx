"use client";

import { useEffect, useState, useTransition } from "react";
import { KpiCard, KpiStrip } from "@/components/ui/Kpi";
import { Plus } from "lucide-react";
import RefreshPostViews from "@/components/RefreshPostViews";
import { platformNames, showStall, socialPlatform, stallLabel, type SocialAccount } from "@/lib/social-accounts";
import { addCreatorHandle, removeCreatorHandle } from "../../social-account-actions";
import { CopySubmitLink } from "../../_views/RosterWorkspace";
import RecordEditor from "@/components/RecordEditor";
import { dollars, withPacing, type Campaign, type RosterRow } from "@/lib/roster";
import { rails, TaxControl, useCreatorNotice } from "../../_views/CreatorControls";

export default function CreatorDetailClient({ creator, campaigns, paid, submitPath, handleCount, children, history }: {
  handleCount?: number; children?: React.ReactNode; history?: React.ReactNode;
  submitPath?: string; creator: RosterRow; campaigns: Campaign[]; paid: number;
}) {
  const [profile, setProfile] = useState(creator);
  useEffect(() => setProfile(creator), [creator]);
  const [animate, setAnimate] = useState<boolean | null>(null);
  const { toast, busy, changeTax, setNotice } = useCreatorNotice((_, next, form) => {
    setProfile(row => ({ ...row, w9_status: next, tax_form_type: form }));
  });
  const [row] = withPacing([profile], campaigns);
  const status = row.held > 0 ? "Held" : row.behindPace ? "Behind pace" :
    row.w9_status === "pending" ? "Tax form pending" : row.w9_status === "missing" ? "Tax form missing" : "Ready";
  const pace = row.weeklyTarget ? row.approved + " / " + row.weeklyTarget : row.approved + " approved";
  return (
    <>
      {toast}
      <header className="mb-5 flex flex-wrap items-center gap-3">
        <span className="roster-avatar" aria-hidden>
          {row.display_name.split(/\s+/).map(s => s[0]).slice(0, 2).join("").toUpperCase()}
        </span>
        <div className="min-w-0 flex-1 max-sm:basis-2/3">
          <div className="flex flex-wrap items-center gap-2">
            <h1 id="creator-name" className="text-xl font-semibold tracking-tight">{row.handle}</h1>
            <span className={status === "Ready" ? "cr-pill-ok" : "cr-pill-held"}>{status}</span>
          </div>
          <p className="text-[var(--text-2)]">{row.display_name}</p>
        </div>
        <div className="flex items-center justify-between gap-4 max-sm:w-full">
          <CopySubmitLink path={submitPath} creator={row} campaigns={campaigns} />
          <button className="cr-btn text-sm" disabled={!!busy} onClick={event => setAnimate(event.detail > 0)}>Edit creator</button>
        </div>
      </header>
      <KpiStrip className="workspace-kpis creator-kpis" aria-label="Creator summary">
        <KpiCard label="Clips this week" value={pace} />
        <KpiCard label="Unpaid" value={dollars(row.unpaid)} />
        <KpiCard label="Held" value={<span className={row.held ? "text-[var(--warning)]" : undefined}>{dollars(row.held)}</span>} />
        <KpiCard label="Paid" value={dollars(paid)} />
        <KpiCard label="Handles" value={handleCount ?? <span className="text-sm tracking-normal">Unavailable</span>} />
        <KpiCard label="Pending review" value={row.pending} />
      </KpiStrip>
      <div className="creator-grid">
        <div className="min-w-0">{children}</div>
        <aside className="cr-card min-w-0 p-4" aria-label="Creator properties">
          <h2 className="text-base font-semibold">Properties</h2>
          <dl className="creator-fields">
            <div><dt>Pays via</dt><dd>{rails[row.payout_rail]}</dd></div>
            <div><dt>Weekly pace</dt><dd>{pace}{row.weeklyTarget > 0 && " approved"}</dd></div>
            <div><dt>Portal email</dt><dd>{row.portal ? row.email : "Email needed"}</dd></div>
            <div><dt>Tax form</dt>
              <dd className="roster-tax"><TaxControl variant="detail" row={row} busy={busy} changeTax={changeTax} /></dd>
            </div>
          </dl>
          <dl className="creator-balances">
            <div><dt>Unpaid</dt><dd>{dollars(row.unpaid)}</dd></div>
            <div><dt>Held</dt><dd>{row.held > 0 ? <span className="cr-pill-held">{dollars(row.held)}</span> : dollars(0)}</dd></div>
            <div><dt>Paid</dt><dd>{dollars(paid)}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-[var(--text-muted)]">Unpaid includes held amounts.</p>
        </aside>
        {history}
      </div>
      {animate !== null && <RecordEditor kind="creator" animate={animate} campaigns={campaigns} record={row}
        onClose={(message, saved) => {
          setAnimate(null);
          if (saved && "handle" in saved) setProfile(old => ({ ...old, ...saved, portal: !!saved.email }));
          if (message) setNotice({ text: message });
        }} />}
    </>
  );
}

type Handle = SocialAccount & { refresh?: { livePostId: string; configured: boolean } };

export function CreatorHandles({ creatorId, accounts }: { creatorId: string; accounts: Handle[] | null }) {
  const [adding, setAdding] = useState(false);
  const [busy, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string }>();

  function save(action: () => Promise<{ ok: boolean; message: string }>) {
    setResult(undefined);
    start(async () => {
      try {
        const response = await action();
        setResult(response);
        if (response.ok) setAdding(false);
      } catch {
        setResult({ ok: false, message: "Couldn’t confirm the change. Refresh before trying again." });
      }
    });
  }

  return (
    <section aria-labelledby="handles">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="handles" className="text-lg font-semibold">Handles</h2>
        {accounts && <button type="button" className="cr-btn-secondary text-sm" disabled={busy}
          aria-expanded={adding} onClick={() => { setAdding(!adding); setResult(undefined); }}>
          {adding ? "Cancel" : <><Plus size={16} aria-hidden />Add handle</>}
        </button>}
      </div>
      {adding && <form className="mb-3 grid gap-3 sm:grid-cols-[160px_1fr_auto] sm:items-end"
        onSubmit={event => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const platform = socialPlatform.parse(form.get("platform"));
          const handle = String(form.get("handle"));
          save(() => addCreatorHandle({ creatorId, platform, handle }));
        }}>
        <label className="grid min-w-0 gap-1.5">Platform
          <select name="platform" className="cr-input" disabled={busy}>
            {socialPlatform.options.map(p => <option key={p} value={p}>{platformNames[p]}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1.5">Handle or profile URL
          <input name="handle" className="cr-input" required maxLength={512} placeholder="@handle"
            disabled={busy} autoComplete="off" autoCapitalize="none" spellCheck={false} />
        </label>
        <button className="cr-btn-secondary" type="submit" disabled={busy}>{busy ? "Saving…" : "Save handle"}</button>
      </form>}
      {result && <p role={result.ok ? "status" : "alert"}
        className={result.ok ? "mb-2 text-[var(--text-2)]" : "mb-2 text-[var(--danger)]"}>{result.message}</p>}
      {accounts === null ? <p role="alert" className="detail-empty">Handles couldn’t load. Refresh to try again.</p> :
        !accounts.length ? <p className="detail-empty">No handles linked yet.</p> :
        <ul>{accounts.map(account => {
          const handle = "@" + account.handle.replace(/^@/, "");
          const platform = platformNames[account.platform];
          return (
            <li key={account.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-t border-[var(--border)] py-2 sm:grid-cols-[90px_minmax(0,1fr)_minmax(0,1.4fr)_auto]">
              <span className="text-[var(--text-2)] max-sm:text-xs">{platform}</span>
              <span className="font-medium max-sm:col-start-1 max-sm:row-start-2">{handle}</span>
              <div className="flex flex-wrap items-center gap-2 text-[13px] text-[var(--text-2)] max-sm:col-span-full sm:justify-end">
                {showStall(account) && <span className="cr-pill-held">{stallLabel}</span>}
                <span className="tabular-nums">{account.last_post_views === null
                  ? "No views synced yet" : account.last_post_views.toLocaleString("en-US") + " views on latest post"}</span>
              </div>
              <button type="button" className="roster-action rounded-lg px-2 text-[13px] font-medium max-sm:col-start-2 max-sm:row-start-1 max-sm:row-span-2"
                disabled={busy || adding} aria-label={"Remove " + handle + " from " + platform}
                onClick={() => save(() => removeCreatorHandle({ accountId: account.id }))}>Remove</button>
              {account.refresh && <div className="col-span-full flex sm:justify-end">
                <RefreshPostViews {...account.refresh} />
              </div>}
            </li>
          );
        })}</ul>}
    </section>
  );
}
