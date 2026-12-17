"use client";

import { useEffect, useState } from "react";
import TaxFormSelect from "@/components/TaxFormSelect";
import { defaultTaxForm, taxFormName, type TaxForm } from "@/lib/tax-forms";
import type { Creator } from "@/lib/roster";
import { toggleW9 } from "../roster-actions";

export const rails = { wise: "Wise", dots: "Dots", paypal: "PayPal", trolley: "Trolley" };
export const editClass = "roster-action shrink-0 min-w-11 rounded-lg text-sm font-medium";

type TaxChange = Pick<Creator, "id" | "handle"> & {
  previousForm: TaxForm;
  nextForm: TaxForm;
  previous: Creator["w9_status"];
  next: Creator["w9_status"];
};
type Notice = { text: string; undo?: TaxChange; expiresAt?: number };

export async function saveW9(change: TaxChange, restoring: boolean, onSaved: () => void): Promise<Notice> {
  const { id, handle, previous, next, previousForm, nextForm } = change;
  const result = await toggleW9({ id, previous, next, previousForm, nextForm });
  if (!result.ok) return { text: handle + " · " + result.message };
  onSaved();
  if (restoring) return { text: `Restored ${handle}’s ${taxFormName(nextForm)} status to ${next}.` };
  return {
    text: handle + " · " + result.message,
    undo: { id, handle, previous: next, next: previous, previousForm: nextForm, nextForm: previousForm },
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

export function useCreatorNotice(onTaxSaved: (id: string, next: Creator["w9_status"], form: TaxForm) => void) {
  const [notice, setNotice] = useState<Notice | null>(null);
  useEffect(() => {
    if (!notice) return;
    const delay = notice.expiresAt ? Math.max(0, notice.expiresAt - Date.now()) : 5000;
    const timer = setTimeout(() => setNotice(current => current === notice ? null : current), delay);
    return () => clearTimeout(timer);
  }, [notice]);
  const [busy, setBusy] = useState("");
  async function changeTax(change: TaxChange, restoring = false) {
    if (busy) return;
    setBusy(change.id);
    setNotice(null);
    try {
      setNotice(await saveW9(change, restoring, () => {
        onTaxSaved(change.id, change.next, change.nextForm);
      }));
    } catch {
      setNotice({ text: "Could not confirm the change. Refresh the roster." });
    } finally {
      setBusy("");
    }
  }
  const toast = <RosterToast notice={notice} dismiss={() => setNotice(null)} restore={change => changeTax(change, true)} />;
  return { busy, changeTax, toast, setNotice };
}

export function TaxControl({ row, busy, changeTax, variant }: {
  variant: "roster" | "detail";
  row: Creator; busy: string; changeTax: (change: TaxChange) => void;
}) {
  const ready = row.w9_status === "verified";
  const status = ready ? "Verified" : row.w9_status === "pending" ? "Pending" : "Missing";
  const form = row.tax_form_type ?? defaultTaxForm;
  const name = taxFormName(form);
  const action = ready ? `Mark ${name} missing` : `Verify ${name}`;
  function save(next: Creator["w9_status"], nextForm = form) {
    changeTax({ id: row.id, handle: row.handle, previous: row.w9_status, next, previousForm: form, nextForm });
  }
  return (
    <>
      {variant === "detail" && <TaxFormSelect label={`Tax form for ${row.handle}`} value={form} disabled={!!busy}
        onChange={value => save("missing", value)} />}
      <span className={ready ? "cr-pill-ok" : "cr-pill-held"}>
        {variant === "roster" && name + " · "}{status}<span className="sr-only">{ready ? ", ready" : ", held"}</span>
      </span>
      <button className="cr-press" disabled={!!busy} aria-busy={busy === row.id}
        aria-label={`${action} for ${row.handle}`} onClick={() => save(ready ? "missing" : "verified")}>
        {busy === row.id ? "Saving…" : ready ? "Mark missing" : "Verify"}
      </button>
    </>
  );
}
