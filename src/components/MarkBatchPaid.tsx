"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function MarkBatchPaid({ batchId, amount }: { batchId: string; amount: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  return (
    <form className="border-t border-[var(--border)] pt-3" onSubmit={async event => {
      event.preventDefault();
      if (busy || saved) return;
      const confirmed = new FormData(event.currentTarget).has("confirmed");
      setBusy(true);
      setError("");
      const fallback = "Could not confirm payment status. Refresh before retrying.";
      try {
        const response = await fetch("/api/payouts/mark-paid", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ batchId, confirmed }),
        });
        if (response.redirected) return location.assign("/login");
        const result = await response.json();
        if (!response.ok || result.status !== "paid") {
          setError(result.error || fallback);
          return;
        }
        setSaved(result.alreadyPaid ? "This batch was already marked as paid." : "Batch marked as paid.");
        router.refresh();
      } catch {
        setError(fallback);
      } finally {
        setBusy(false);
      }
    }}>
      <p className="text-[13px]">
        Record <strong className="tabular-nums text-[var(--text)]">{amount} USD</strong> as paid.
        Cadence sends no money. Held earnings stay on hold.
      </p>
      <fieldset disabled={busy || !!saved} className="mt-2 flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-[var(--text)]">
          <input type="checkbox" name="confirmed" required className="size-5 shrink-0 cursor-pointer text-base accent-[var(--focus)]" />
          I paid these creators in Wise or Dots.
        </label>
        <button type="submit" className="cr-btn cr-press shrink-0 text-sm">
          {busy ? "Recording payment…" : "Mark as paid"}
        </button>
      </fieldset>
      <div aria-live="polite" className="text-sm">
        {error && <p className="mt-2 text-[var(--danger)]">{error}</p>}
        {saved || (busy && <span className="sr-only">Recording payment…</span>)}
      </div>
    </form>
  );
}
