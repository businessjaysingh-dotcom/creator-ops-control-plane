"use client";

import { useEffect, useState } from "react";
import type { Creator } from "@/lib/roster";
import { toggleW9 } from "../roster-actions";

export const rails = { wise: "Wise", dots: "Dots", paypal: "PayPal", trolley: "Trolley" };
export const editClass = "roster-action shrink-0 min-w-11 rounded-lg text-sm font-medium";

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

export function useCreatorNotice(onTaxSaved: (id: string, next: Creator["w9_status"]) => void) {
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
        onTaxSaved(change.id, change.next);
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

export function TaxControl({ row, busy, changeTax }: {
  row: Creator; busy: string; changeTax: (change: TaxChange) => void;
}) {
  const ready = row.w9_status === "verified";
  const status = ready ? "Verified" : row.w9_status === "pending" ? "Pending" : "Missing";
  const action = ready ? "Mark missing" : "Verify W-9";
  return (
    <>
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
    </>
  );
}
