"use client";

import { useState } from "react";
import { CircleCheck } from "lucide-react";
import { onboardCreator } from "@/app/onboard/actions";
import { taxFormNames, taxFormTypes } from "@/lib/tax-forms";

export default function CreatorOnboardForm({ agency }: { agency: string }) {
  const [result, setResult] = useState<{ ok: boolean; message: string }>();
  const [busy, setBusy] = useState(false);

  if (result?.ok) return (
    <p role="status" className="mt-6 flex items-center gap-3 border-t border-[var(--border)] pt-5">
      <CircleCheck size={20} className="shrink-0" aria-hidden />{result.message}
    </p>
  );

  return (
    <form className="mt-6 grid gap-4 text-sm sm:grid-cols-2" onSubmit={async event => {
      event.preventDefault();
      if (busy) return;
      const data = Object.fromEntries(new FormData(event.currentTarget));
      setBusy(true);
      setResult(undefined);
      try {
        setResult(await onboardCreator(agency, data));
      } catch {
        setResult({ ok: false, message: "Couldn’t connect. Check your connection and try again." });
      } finally {
        setBusy(false);
      }
    }}>
      <input name="website" hidden tabIndex={-1} autoComplete="off" />
      <label className="grid gap-1.5">Creator handle
        <input className="cr-input w-full" required name="handle" placeholder="@handle" maxLength={80}
          autoComplete="off" autoCapitalize="none" spellCheck={false} pattern="@?[^@\s]{1,79}" title="Enter a handle without spaces." />
      </label>
      <label className="grid gap-1.5">Display name
        <input className="cr-input w-full" required name="display_name" maxLength={120} autoComplete="nickname" />
      </label>
      <label className="col-span-full grid gap-1.5">Email
        <input className="cr-input w-full" required type="email" name="email" autoComplete="email" maxLength={254} />
      </label>
      <label className="col-span-full grid gap-1.5">
        <span>Legal name <span className="text-[var(--text-muted)]">(optional)</span></span>
        <input className="cr-input w-full" name="legal_name" maxLength={120} autoComplete="name" placeholder="Same as display name" />
      </label>
      <label className="grid gap-1.5">Tax form
        <select className="cr-input w-full" name="tax_form_type" required defaultValue="">
          <option disabled value="">Choose a form</option>
          {taxFormTypes.options.map(type => <option key={type} value={type}>{taxFormNames[type]}</option>)}
        </select>
      </label>
      <label className="grid gap-1.5">Payout method
        <select className="cr-input w-full" name="payout_rail" required defaultValue="">
          <option disabled value="">Choose a method</option>
          <option value="wise">Wise</option><option value="dots">Dots</option>
          <option value="paypal">PayPal</option><option value="trolley">Trolley</option>
        </select>
      </label>
      <p className="col-span-full text-[var(--text-2)]">Keep tax IDs and bank details out of this form.</p>
      {result && <p role="alert" className="col-span-full text-[var(--danger)]">{result.message}</p>}
      <button type="submit" disabled={busy} className="cr-btn col-span-full">{busy ? "Submitting…" : "Submit for review"}</button>
    </form>
  );
}
