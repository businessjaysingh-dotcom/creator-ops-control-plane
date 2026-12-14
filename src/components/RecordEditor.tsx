"use client";

import { useActionState, useState, useRef } from "react";
import { saveRecord } from "@/app/app/roster-actions";
import { AlertIcon, CheckIcon } from "@/components/Icons";

type Creator = {
  id: string;
  handle: string;
  display_name: string;
  email: string;
  w9_status: string;
  payout_rail:string;
};
type Campaign = {
  id: string;
  client_name: string;
  monthly_retainer_cents: number;
  base_rate_cents: number;
  streak_bonus_cents: number;
};
type Props =
  | { kind: "creator"; record?: Creator }
  | { kind: "campaign"; record?: Campaign };

function formatDollarsFromCents(raw: string | number | undefined): string {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n < 0) return "$0.00";
  return (n / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
}

function w9Badge(status: string): { label: string; cls: string } {
  if (status === "verified") {
    return {
      label: "W-9 verified",
      cls: "cr-pill-ok",
    };
  }
  if (status === "pending") {
    return {
      label: "W-9 pending",
      cls: "cr-pill-held",
    };
  }
  return {
    label: "W-9 missing",
    cls: "cr-pill-held",
  };
}

export default function RecordEditor(props: Props) {
  const opener = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const label = "block font-mono text-xs text-[var(--text-muted)] sm:sr-only";
  const [result, action, busy] = useActionState(saveRecord, {
    ok: false,
    message: "",
  });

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
    <>
      <button type="button" aria-haspopup="dialog" ref={opener} onClick={() => dialog.current?.showModal()}
        className={isNew ? "cr-btn-secondary text-sm" : "flex min-h-14 w-full flex-col items-start gap-4 border-t border-[var(--border)] p-5 text-left text-sm hover:bg-[var(--surface-2)] sm:flex-row sm:items-center sm:justify-between"}>
        {isNew ? `+ Add ${item}` : (
          <>
            <span className="grid min-w-0 grow gap-3 sm:grid-cols-3">
              {creator && <>
                <span><span className={label}>Creator</span>{creator.display_name}</span>
                <span><span className={label}>Handle</span>{creator.handle}</span>
                <span><span className={label}>Portal email</span>{creator.email}</span>
              </>}
              {campaign && <>
                <span className="sm:col-span-3"><span className={label}>Client</span>{campaign.client_name}</span>
                <span className="font-mono tabular-nums"><span className={label}>Monthly retainer</span>{formatDollarsFromCents(campaign.monthly_retainer_cents)}/mo</span>
                <span className="font-mono tabular-nums"><span className={label}>Base rate</span>{formatDollarsFromCents(campaign.base_rate_cents)}/clip</span>
                <span className="font-mono tabular-nums"><span className={label}>Streak bonus</span>{formatDollarsFromCents(campaign.streak_bonus_cents)} streak</span>
              </>}
            </span>
            {creator && <span className={w9Badge(creator.w9_status).cls}>{w9Badge(creator.w9_status).label}</span>}
            <span className="font-medium">Edit</span>
          </>
        )}
      </button>
      <dialog
        onKeyDown={event => {
          if (event.key !== "Tab") return;
          const fields = event.currentTarget.querySelectorAll<HTMLElement>(
            "button:enabled, input:enabled:not([type=hidden]), select:enabled",
          );
          const first = fields[0];
          const last = fields[fields.length - 1];
          if (event.target === (event.shiftKey ? first : last)) {
            event.preventDefault();
            (event.shiftKey ? last : first).focus();
          }
        }}
        ref={dialog} onClose={() => opener.current?.focus()} aria-label={`${isNew ? "Add" : "Edit"} ${item}`}
        className="cr-card cr-safe-bottom m-auto max-h-[90dvh] w-[calc(100%-32px)] max-w-[600px] overflow-y-auto overscroll-contain rounded-2xl p-5 text-[var(--text)] backdrop:bg-[var(--bg)]/80">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{isNew ? "Add" : "Edit"} {item}</h2>
          <button type="button" className="cr-btn-secondary text-sm" onClick={() => dialog.current?.close()}>Close</button>
        </div>
        <form action={action} className="mt-4 border-t border-[var(--border)] pt-4">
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

            {result.message && (
              <span
                role={result.ok ? "status" : "alert"}
                className={`inline-flex items-center gap-1.5 text-[12px] font-medium ${
                  result.ok ? "text-[var(--text)]" : "text-[var(--danger)]"
                }`}
              >
                {result.ok ? (
                  <CheckIcon className="h-3.5 w-3.5" />
                ) : (
                  <AlertIcon className="h-3.5 w-3.5" />
                )}
                <span>{result.message}</span>
              </span>
            )}
          </div>
        </form>
      </dialog>
    </>
  );
}
