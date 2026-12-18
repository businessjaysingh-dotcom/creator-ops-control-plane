"use client";

import { useEffect, useState } from "react";
import { CopySubmitLink } from "../../_views/RosterWorkspace";
import RecordEditor from "@/components/RecordEditor";
import { dollars, withPacing, type Campaign, type RosterRow } from "@/lib/roster";
import { rails, TaxControl, useCreatorNotice } from "../../_views/CreatorControls";

export default function CreatorDetailClient({ creator, campaigns, paid, submitPath }: {
  submitPath?: string; creator: RosterRow; campaigns: Campaign[]; paid: number;
}) {
  const [profile, setProfile] = useState(creator);
  useEffect(() => setProfile(creator), [creator]);
  const [animate, setAnimate] = useState<boolean | null>(null);
  const { toast, busy, changeTax, setNotice } = useCreatorNotice((_, next, form) => {
    setProfile(row => ({ ...row, w9_status: next, tax_form_type: form }));
  });
  const [row] = withPacing([profile], campaigns);
  return (
    <section className="cr-card px-4 py-3 sm:px-5 sm:py-4" aria-labelledby="creator-name">
      {toast}
      <div className="flex flex-wrap items-center gap-3">
        <span className="roster-avatar" aria-hidden>
          {row.display_name.split(/\s+/).map(s => s[0]).slice(0, 2).join("").toUpperCase()}
        </span>
        <div className="min-w-0 flex-1 max-sm:basis-2/3">
          <h1 id="creator-name" className="text-lg font-semibold tracking-tight">{row.handle}</h1>
          <p className="text-[var(--text-2)]">{row.display_name}</p>
        </div>
        <CopySubmitLink path={submitPath} creator={row} campaigns={campaigns} />
        <button className="cr-btn text-sm" disabled={!!busy} onClick={event => setAnimate(event.detail > 0)}>Edit creator</button>
      </div>
      <dl className="creator-fields">
        <div><dt>Pays via</dt><dd>{rails[row.payout_rail]}</dd></div>
        <div><dt>Clips this week</dt><dd className="tabular-nums">
          {row.weeklyTarget ? <>{row.approved} / {row.weeklyTarget}<span className="sr-only"> approved</span></> : row.approved + " approved"}
        </dd></div>
        <div><dt>Portal email</dt><dd>{row.portal ? row.email : "Email needed"}</dd></div>
        <div><dt>Tax form</dt>
          <dd className="roster-tax"><TaxControl variant="detail" row={row} busy={busy} changeTax={changeTax} /></dd>
        </div>
      </dl>
      <dl className="creator-balances">
        <div><dt>Unpaid</dt><dd className={row.unpaid === 0 ? "text-[var(--text-muted)]" : undefined}>{dollars(row.unpaid)}</dd></div>
        <div><dt>Held</dt><dd className={row.held === 0 ? "text-[var(--text-muted)]" : undefined}>{dollars(row.held)}</dd></div>
        <div><dt>Paid</dt><dd className={paid === 0 ? "text-[var(--text-muted)]" : undefined}>{dollars(paid)}</dd></div>
      </dl>
      <p className="mt-2 text-xs text-[var(--text-muted)]">Unpaid includes held amounts.</p>
      {animate !== null && <RecordEditor kind="creator" animate={animate} campaigns={campaigns} record={row}
        onClose={(message, saved) => {
          setAnimate(null);
          if (saved && "handle" in saved) setProfile(old => ({ ...old, ...saved, portal: !!saved.email }));
          if (message) setNotice({ text: message });
        }} />}
    </section>
  );
}
