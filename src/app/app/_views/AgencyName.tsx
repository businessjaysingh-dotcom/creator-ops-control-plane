"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { renameAgency } from "../actions";

export default function AgencyName({ name }: { name: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  return (
    <section className="cr-card px-4 py-2 text-sm">
      {editing ? (
        <form className="flex flex-wrap items-end gap-2" onSubmit={async event => {
          event.preventDefault();
          setBusy(true);
          try {
            const { error } = await renameAgency(new FormData(event.currentTarget));
            setNotice(error ?? "Agency name saved.");
            if (!error) {
              setEditing(false);
              router.refresh();
            }
          } catch {
            setNotice("Could not confirm the new name. Refresh and try again.");
          } finally {
            setBusy(false);
          }
        }}>
          <label className="grow">Agency name
            <input className="cr-input mt-1 w-full" name="name" required minLength={2} maxLength={60} defaultValue={name} />
          </label>
          <button className="cr-btn" disabled={busy}>{busy ? "Saving…" : "Save name"}</button>
          <button type="button" className="cr-btn-secondary" disabled={busy} onClick={() => { setEditing(false); setNotice(""); }}>Cancel</button>
        </form>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <h2><span className="mr-3 text-[var(--text-2)]">Agency</span>{name}</h2>
          <button className="shrink-0 font-medium" onClick={() => { setEditing(true); setNotice(""); }}>Rename</button>
        </div>
      )}
      <p role="status" className="text-xs text-[var(--text-2)]">{notice}</p>
    </section>
  );
}
