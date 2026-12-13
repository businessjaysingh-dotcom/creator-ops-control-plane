"use client";

import { useActionState, useState } from "react";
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
      cls: "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]",
    };
  }
  if (status === "pending") {
    return {
      label: "W-9 pending",
      cls: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]",
    };
  }
  return {
    label: "W-9 missing",
    cls: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]",
  };
}

export default function RecordEditor(props: Props) {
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
    <details
      className={
        isNew
          ? "rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 open:border-solid open:border-[#1D4ED8]/40 open:bg-white"
          : "border-t border-[#E2E8F0] px-5 py-3.5 transition-colors hover:bg-[#F8FAFC]/70 open:bg-[#F8FAFC]/50"
      }
    >
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 text-[13px]">
        {isNew ? (
          <span className="font-semibold text-[#1D4ED8]">+ Add {item}</span>
        ) : creator ? (
          <>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="font-semibold text-[#0F172A]">
                {creator.display_name}
              </span>
              <span className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#334155]">
                {creator.handle}
              </span>
              <span className="text-[12px] text-[#475569]">{creator.email}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                  w9Badge(creator.w9_status).cls
                }`}
              >
                {w9Badge(creator.w9_status).label}
              </span>
              <span className="text-[12px] font-semibold text-[#1D4ED8]">Edit</span>
            </div>
          </>
        ) : campaign ? (
          <>
            <div className="flex min-w-0 flex-wrap items-center gap-2.5">
              <span className="font-semibold text-[#0F172A]">
                {campaign.client_name}
              </span>
              <span className="font-mono text-[12px] tabular-nums text-[#475569]">
                {formatDollarsFromCents(campaign.monthly_retainer_cents)}/mo ·{" "}
                {formatDollarsFromCents(campaign.base_rate_cents)}/clip ·{" "}
                {formatDollarsFromCents(campaign.streak_bonus_cents)} streak
              </span>
            </div>
            <span className="text-[12px] font-semibold text-[#1D4ED8]">Edit</span>
          </>
        ) : null}
      </summary>

      <form action={action} className="mt-4 border-t border-[#E2E8F0] pt-4">
        <input type="hidden" name="kind" value={props.kind} />
        {props.record && (
          <input type="hidden" name="id" value={props.record.id} />
        )}

        <fieldset
          disabled={busy}
          className="grid gap-4 border-0 p-0 text-[13px] text-[#334155] sm:grid-cols-2"
        >
          {props.kind === "creator" ? (
            <>
              <label className="block">
                <span className="block text-[12px] font-semibold text-[#0F172A]">
                  Display name *
                </span>
                <input
                  required
                  name="display_name"
                  maxLength={120}
                  placeholder="Sofia Alvarez"
                  defaultValue={creator?.display_name}
                  className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px] text-[#0F172A] focus:border-[#1D4ED8]"
                />
              </label>

              <label className="block">
                <span className="block text-[12px] font-semibold text-[#0F172A]">
                  Creator handle *
                </span>
                <input
                  required
                  name="handle"
                  maxLength={80}
                  placeholder="@sofia.ugc"
                  defaultValue={creator?.handle}
                  className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-[13px] text-[#0F172A] focus:border-[#1D4ED8]"
                />
              </label>

              <label className="block">
                <span className="block text-[12px] font-semibold text-[#0F172A]">
                  Portal email *
                </span>
                <input
                  required
                  name="email"
                  type="email"
                  maxLength={254}
                  placeholder="creator@email.com"
                  defaultValue={creator?.email}
                  className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px] text-[#0F172A] focus:border-[#1D4ED8]"
                />
              </label>

              <label className="block">
                <span className="block text-[12px] font-semibold text-[#0F172A]">
                  W-9 / tax status
                </span>
                <select
                  className="mt-1.5 block w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px] text-[#0F172A] focus:border-[#1D4ED8]"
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
                <select className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm" name="payout_rail" defaultValue={creator?.payout_rail ?? "wise"}>
                  <option value="wise">Wise</option><option value="dots">Dots</option>
                  <option value="paypal">PayPal (manual)</option><option value="trolley">Trolley (manual)</option>
                </select>
              </label>
              <p className="text-[12px] text-[#475569] sm:col-span-2">
                Only the confirmed owner of this email address can view this creator&apos;s drafts
                and earnings in <code className="font-mono">/portal</code>. The same email receives the payout. Double-check spelling
                before saving.
              </p>
            </>
          ) : (
            <>
              <label className="block sm:col-span-2">
                <span className="block text-[12px] font-semibold text-[#0F172A]">
                  Client name *
                </span>
                <input
                  required
                  name="client_name"
                  maxLength={120}
                  placeholder="CalAI"
                  defaultValue={campaign?.client_name}
                  className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px] text-[#0F172A] focus:border-[#1D4ED8]"
                />
              </label>

              <label className="block">
                <span className="flex items-center justify-between text-[12px] font-semibold text-[#0F172A]">
                  <span>Monthly retainer (cents) *</span>
                  <span className="font-mono text-[11px] font-semibold text-[#15803D]">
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
                  className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-[13px] text-[#0F172A] focus:border-[#1D4ED8]"
                />
              </label>

              <label className="block">
                <span className="flex items-center justify-between text-[12px] font-semibold text-[#0F172A]">
                  <span>Base rate per clip (cents) *</span>
                  <span className="font-mono text-[11px] font-semibold text-[#15803D]">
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
                  className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-[13px] text-[#0F172A] focus:border-[#1D4ED8]"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="flex items-center justify-between text-[12px] font-semibold text-[#0F172A]">
                  <span>21-day streak bonus (cents) *</span>
                  <span className="font-mono text-[11px] font-semibold text-[#15803D]">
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
                  className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-[13px] text-[#0F172A] focus:border-[#1D4ED8]"
                />
                <span className="mt-1 block text-[11px] text-[#475569]">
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
            className="press-btn rounded-lg bg-[#1D4ED8] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
          >
            {busy ? "Saving…" : isNew ? `Save ${item}` : `Update ${item}`}
          </button>

          {result.message && (
            <span
              role={result.ok ? "status" : "alert"}
              className={`inline-flex items-center gap-1.5 text-[12px] font-medium ${
                result.ok ? "text-[#15803D]" : "text-[#B91C1C]"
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
    </details>
  );
}
