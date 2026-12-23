"use client";

import { useMemo, useRef, useState } from "react";
import { columns, maxFileSize, previewCreators } from "@/lib/creator-csv";
import { taxFormName } from "@/lib/tax-forms";
import type { Creator } from "@/lib/roster";
import { importCreators } from "../roster-actions";

export default function CreatorImport({ handles, onClose }: {
  handles: Set<string>; onClose: (message?: string, saved?: Creator[]) => void;
}) {
  const [csv, setCsv] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const preview = useMemo(() => csv ? previewCreators(csv).sort((a, b) => Number(!!b.errors.length) - Number(!!a.errors.length)) : [], [csv]);
  const invalid = preview.filter(row => row.errors.length).length;
  const updates = preview.filter(row => row.creator && handles.has(row.creator.handle)).length;
  return (
    <section aria-label="Import creators" className="space-y-3 border-t border-[var(--border)] bg-[var(--bg)] p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Import creators</h3>
        <div className="flex gap-3">
          <input type="file" ref={file} accept=".csv,text/csv" hidden onChange={async e => {
            const selected = e.target.files?.[0];
            e.target.value = "";
            if (!selected) return;
            setCsv("");
            setNotice("");
            if (selected.size > maxFileSize) return setNotice("Use a CSV under 256 KB.");
            setReading(true);
            try {
              const text = await selected.text();
              if (!text.trim()) setNotice("This file is empty.");
              setCsv(text);
            } catch { setNotice("Could not read the file."); }
            finally { setReading(false); }
          }} />
          <button className="cr-btn-secondary" disabled={busy || reading} onClick={() => file.current?.click()}>Choose CSV</button>
          <button disabled={busy} onClick={() => onClose()}>Cancel</button>
        </div>
      </div>
      <label className="block text-[var(--text-2)]">Paste up to 200 rows. The header is optional.
        <code className="mt-1 block text-xs">{columns.join(", ")}, tax_form_type</code>
        <span className="mt-1 block text-xs">Optional tax_form_type accepts w9, w8ben or w8bene. A blank or omitted column defaults to W-9, including updates.</span>
        <textarea className="cr-input mt-3 block w-full font-mono" rows={3} disabled={busy || reading}
          value={csv} onChange={e => { setCsv(e.target.value); setNotice(""); }}
          placeholder="@kai, Kai Lee, kai@example.com, wise, verified, w8ben" />
      </label>
      {preview.length > 0 && <>
        <p className="font-medium" role="status">{preview.length - invalid - updates} new · {updates} {updates === 1 ? "update" : "updates"} · {invalid} invalid</p>
        <div className="cr-card max-h-64 divide-y divide-[var(--border)] overflow-y-auto">
          {preview.map(({ line, cells, creator, errors }) => (
            <div className="grid gap-1 p-3 text-xs md:grid-cols-[50px_1fr_1.2fr_1fr_auto] md:items-center" key={line}>
              <span className="font-mono text-[var(--text-2)]">#{line}</span>
              {creator ? <>
                <span>{creator.handle} · {creator.display_name}</span>
                <span>{creator.email}</span>
                <span className="capitalize">{creator.payout_rail} · {taxFormName(creator.tax_form_type)} · {creator.w9_status}</span>
                <span>{handles.has(creator.handle) ? "Update" : "New"}</span>
              </> : <>
                <span>{cells[0]?.slice(0, 80)}</span>
                <span className="text-[var(--danger)] md:col-span-3">{errors.join(" ")}</span>
              </>}
            </div>
          ))}
        </div>
        <p className="text-xs text-[var(--text-2)]">Matching handles replace names, portal and payout emails, payment rails, tax forms and verification status. Check these details before importing.</p>
        <button className="cr-btn-secondary" disabled={busy || reading || !!invalid} onClick={async () => {
          setBusy(true);
          try {
            const result = await importCreators(csv);
            if (result.ok) onClose(result.message, result.saved ?? []);
            else setNotice(result.message);
          } catch { setNotice("Refresh the roster to confirm whether the import completed."); }
          finally { setBusy(false); }
        }}>{busy ? "Importing…" : "Confirm import"}</button>
      </>}
      {notice && <p role="alert">{notice}</p>}
    </section>
  );
}
