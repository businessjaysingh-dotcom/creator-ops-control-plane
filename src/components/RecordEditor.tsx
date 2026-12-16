"use client";

import { useEffect, useState, useRef } from "react";
import { saveRecord } from "@/app/app/roster-actions";

import { dollars, type Creator, type Campaign } from "@/lib/roster";

type Props = (
  | { kind: "creator"; record?: Creator }
  | { kind: "campaign"; record?: Campaign }
) & { animate: boolean; onClose: (message?: string, saved?: Creator | Campaign) => void };

function formatDollarsFromCents(value: string) {
  return dollars(Number(value) || 0);
}

export default function RecordEditor(props: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const panel = dialog.current!;
    panel.showModal();
    return () => panel.close();
  }, []);

  async function close(message?: string, saved?: Creator | Campaign, animate = true) {
    const panel = dialog.current;
    if (!panel || panel.hasAttribute("data-closing")) return;
    if (animate && props.animate) {
      panel.setAttribute("data-closing", "");
      panel.inert = true;
      await Promise.allSettled(panel.getAnimations().map(animation => animation.finished));
    }
    panel.close();
    props.onClose(message, saved);
  }

  const creator = props.kind === "creator" ? props.record : undefined;
  const campaign = props.kind === "campaign" ? props.record : undefined;
  const item = props.kind === "creator" ? "creator" : "campaign";
  const isNew = !props.record;

  const [retainerVal, setRetainerVal] = useState(
    campaign ? String(campaign.monthly_retainer_cents) : "1500000",
  );
  const [baseVal, setBaseVal] = useState(
    campaign ? String(campaign.base_rate_cents) : "1000",
  );
  const [bonusVal, setBonusVal] = useState(
    campaign ? String(campaign.streak_bonus_cents) : "30000",
  );

  return (
    <dialog ref={dialog} data-animate={props.animate || undefined}
      onCancel={event => { event.preventDefault(); if (!busy) close(undefined, undefined, false); }}
      aria-label={`${isNew ? "Add" : "Edit"} ${item}`}
      className="cr-card cr-safe-bottom my-0 mr-0 ml-auto h-dvh max-h-dvh w-full max-w-[560px] overflow-y-auto overscroll-contain rounded-none p-5 text-[var(--text)] backdrop:bg-black/70">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{isNew ? "Add" : "Edit"} {item}</h2>
          <button type="button" className="cr-btn-secondary text-sm" disabled={busy} onClick={event => close(undefined, undefined, event.detail > 0)}>Close</button>
        </div>
        <form onSubmit={async event => {
          event.preventDefault();
          setBusy(true);
          try {
            const result = await saveRecord({ ok: false, message: "" }, new FormData(event.currentTarget));
            if (result.ok && result.saved) await close(result.message, result.saved as Creator | Campaign);
            else setNotice(result.message);
          } catch {
            setNotice("Could not confirm the save. Refresh and check the roster.");
          } finally {
            setBusy(false);
          }
        }} className="mt-4 border-t border-[var(--border)] pt-4">
          <input type="hidden" name="kind" value={props.kind} />
          {props.record && (
            <input type="hidden" name="id" value={props.record.id} />
          )}

          <fieldset
            disabled={busy}
            className="grid min-w-0 gap-4 border-0 p-0 text-[13px] text-[var(--text-2)] sm:grid-cols-2"
          >
            {props.kind === "creator" ? (
              <>
                <label className="block">
                  <span className="block text-[12px] font-semibold text-[var(--text)]">
                    Display name *
                  </span>
                  <input
                    required
                    name="display_name"
                    maxLength={120}
                    placeholder="Sofia Alvarez"
                    defaultValue={creator?.display_name}
                    className="cr-input mt-1.5 block w-full"
                  />
                </label>

                <label className="block">
                  <span className="block text-[12px] font-semibold text-[var(--text)]">
                    Creator handle *
                  </span>
                  <input
                    required
                    name="handle"
                    maxLength={80}
                    placeholder="@sofia.ugc"
                    defaultValue={creator?.handle}
                    className="cr-input mt-1.5 block w-full"
                  />
                </label>

                <label className="block">
                  <span className="block text-[12px] font-semibold text-[var(--text)]">
                    Portal email *
                  </span>
                  <input
                    required
                    name="email"
                    type="email"
                    maxLength={254}
                    placeholder="creator@email.com"
                    defaultValue={creator?.email}
                    className="cr-input mt-1.5 block w-full"
                  />
                </label>

                <label className="block">
                  <span className="block text-[12px] font-semibold text-[var(--text)]">
                    W-9 / tax status
                  </span>
                  <select
                    className="cr-input mt-1.5 block w-full"
                    name="w9_status"
                    defaultValue={creator?.w9_status ?? "missing"}
                  >
                    <option value="missing">Missing (blocks payout)</option>
                    <option value="pending">Pending review</option>
                    <option value="verified">Verified (ready for payout)</option>
                  </select>
                </label>

                <label className="block text-[12px] font-semibold">
                  Payout provider
                  <select className="cr-input mt-1.5 block w-full" name="payout_rail" defaultValue={creator?.payout_rail ?? "wise"}>
                    <option value="wise">Wise</option><option value="dots">Dots</option>
                    <option value="paypal">PayPal (manual)</option><option value="trolley">Trolley (manual)</option>
                  </select>
                </label>
                <p className="text-[12px] text-[var(--text-2)] sm:col-span-2">
                  Only the confirmed owner of this email address can view this creator&apos;s drafts
                  and earnings in <code className="font-mono">/portal</code>. The same email receives the payout. Double-check spelling
                  before saving.
                </p>
              </>
            ) : (
              <>
                <label className="block sm:col-span-2">
                  <span className="block text-[12px] font-semibold text-[var(--text)]">
                    Client name *
                  </span>
                  <input
                    required
                    name="client_name"
                    maxLength={120}
                    placeholder="CalAI"
                    defaultValue={campaign?.client_name}
                    className="cr-input mt-1.5 block w-full"
                  />
                </label>

                <label className="block">
                  <span className="flex flex-wrap items-center justify-between text-xs font-semibold text-[var(--text)]">
                    <span>Monthly retainer (cents) *</span>
                    <span className="font-mono text-[11px] font-semibold text-[var(--text)]">
                      = {formatDollarsFromCents(retainerVal)}
                    </span>
                  </span>
                  <input
                    type="number"
                    required
                    min="0"
                    max="2147483647"
                    step="1"
                    name="monthly_retainer_cents"
                    value={retainerVal}
                    onChange={(e) => setRetainerVal(e.target.value)}
                    className="cr-input mt-1.5 block w-full"
                  />
                </label>

                <label className="block">
                  <span className="flex flex-wrap items-center justify-between text-xs font-semibold text-[var(--text)]">
                    <span>Base rate per clip (cents) *</span>
                    <span className="font-mono text-[11px] font-semibold text-[var(--text)]">
                      = {formatDollarsFromCents(baseVal)}
                    </span>
                  </span>
                  <input
                    type="number"
                    required
                    min="0"
                    max="2147483647"
                    step="1"
                    name="base_rate_cents"
                    value={baseVal}
                    onChange={(e) => setBaseVal(e.target.value)}
                    className="cr-input mt-1.5 block w-full"
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className="flex flex-wrap items-center justify-between text-xs font-semibold text-[var(--text)]">
                    <span>21-day streak bonus (cents) *</span>
                    <span className="font-mono text-[11px] font-semibold text-[var(--text)]">
                      = {formatDollarsFromCents(bonusVal)}
                    </span>
                  </span>
                  <input
                    type="number"
                    required
                    min="0"
                    max="2147483647"
                    step="1"
                    name="streak_bonus_cents"
                    value={bonusVal}
                    onChange={(e) => setBonusVal(e.target.value)}
                    className="cr-input mt-1.5 block w-full"
                  />
                  <span className="mt-1 block text-[11px] text-[var(--text-2)]">
                    Stored as exact integer cents (for example, 1000 = $10.00) so payouts never lose
                    precision.
                  </span>
                </label>
              </>
            )}
          </fieldset>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={busy}
              className="cr-btn text-sm"
            >
              {busy ? "Saving…" : isNew ? `Save ${item}` : `Update ${item}`}
            </button>

            {notice && <p role="alert" className="text-sm text-[var(--danger)]">{notice}</p>}
          </div>
        </form>
    </dialog>
  );
}
