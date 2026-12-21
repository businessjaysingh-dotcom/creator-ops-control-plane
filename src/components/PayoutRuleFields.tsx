"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { loadCampaignPayoutRule } from "@/app/app/payout-rule-actions";
import { maxTiers, payoutRuleSchema, type PayoutRule } from "@/lib/performance-payout";

type Tier = { id: number; views: string; bonus: string };
type Draft = {
  base?: string; floor: string; cpm: string; cap: string; days: string; tiers: Tier[];
};
// Undefined leaves the stored row alone. Only an explicit flat-rate choice deletes it.
export type RuleChange = Draft | null | undefined;
const dollars = (cents: number) => (cents / 100).toFixed(2);

function draftFor(rule?: PayoutRule): Draft {
  return {
    base: rule && dollars(rule.base_per_clip_cents),
    floor: String(rule?.min_view_floor ?? 0),
    cpm: dollars(rule?.cpm_cents_per_1k ?? 0),
    cap: rule?.cpm_cap_cents == null ? "" : dollars(rule.cpm_cap_cents),
    days: String(rule?.payout_window_days ?? 14),
    tiers: rule?.milestones_json.map(({ views, bonus_cents }, id) =>
      ({ id, views: String(views), bonus: dollars(bonus_cents) })) ?? [],
  };
}

function cents(value: string) {
  if (!/^(?:\d+|\d*\.\d{1,2})$/.test(value)) return NaN;
  const [whole, fraction = ""] = value.split(".");
  return Number(whole + fraction.padEnd(2, "0"));
}

const count = (value: string) => /^\d+$/.test(value) ? Number(value) : NaN;

export function validateRuleDraft(draft: Draft, baseRate: string) {
  return payoutRuleSchema.safeParse({
    base_per_clip_cents: draft.base === undefined ? count(baseRate) : cents(draft.base),
    min_view_floor: count(draft.floor),
    cpm_cents_per_1k: cents(draft.cpm),
    cpm_cap_cents: draft.cap === "" ? null : cents(draft.cap),
    payout_window_days: count(draft.days),
    milestones_json: draft.tiers.map(tier => ({ views: count(tier.views), bonus_cents: cents(tier.bonus) })),
  });
}

function Field({ label, value, onChange, money, optional, min = 0, max = 2147483647 }: {
  label: string; value: string; onChange: (value: string) => void;
  money?: boolean; optional?: boolean; min?: number; max?: number;
}) {
  return (
    <label className="block min-w-0 text-xs font-medium text-[var(--text)]">
      {label}
      <span className="relative mt-1.5 block">
        {money && <span aria-hidden className="absolute inset-y-0 left-3 flex items-center text-sm text-[var(--text-muted)]">$</span>}
        <input required={!optional} autoComplete="off" inputMode={money ? "decimal" : "numeric"}
          type={money ? "text" : "number"} min={money ? undefined : min} max={money ? undefined : max}
          placeholder={optional ? "No cap" : undefined} value={value}
          className="cr-input block w-full min-w-0 text-sm font-normal tabular-nums"
          style={money ? { paddingLeft: 28 } : undefined}
          onChange={event => onChange(event.target.value)}
          onBlur={() => {
            if (money && Number.isSafeInteger(cents(value)) && value !== dollars(cents(value))) onChange(dollars(cents(value)));
          }} />
      </span>
    </label>
  );
}

export default function PayoutRuleFields({ campaignId, baseRate, change, onChange }: {
  campaignId?: string; baseRate: string; change: RuleChange; onChange: (value: RuleChange) => void;
}) {
  const [initial, setInitial] = useState<RuleChange>(campaignId ? undefined : null);
  const [failed, setFailed] = useState(false);
  const nextId = useRef(maxTiers);
  useEffect(() => {
    if (!campaignId) return;
    let active = true;
    loadCampaignPayoutRule(campaignId).then(result => {
      if (!active) return;
      if (!result.ok) setFailed(true);
      else setInitial(result.rule ? draftFor(result.rule) : null);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [campaignId]);

  const draft = change === undefined ? initial : change;
  const action = "inline-flex min-h-11 items-center gap-1 text-[13px] font-medium text-[var(--text-2)] hover:text-[var(--text)]";
  return (
    <fieldset className="min-w-0 border-t border-[var(--border)] pt-2 sm:col-span-2">
      <legend className="pr-3 text-sm font-semibold text-[var(--text)]">Performance payout rules</legend>
      {failed ? <p role="alert">Couldn’t load payout rules. You can still save campaign details.</p>
        : draft === undefined ? <p role="status">Loading rules…</p>
        : !draft ? (
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <span>{initial ? "Saving will remove performance rules." : "Flat rate per clip"}</span>
            <button type="button" className={action} onClick={() => onChange(initial ? undefined : draftFor())}>
              {initial ? "Undo" : "Add performance rules"}
            </button>
          </div>
        ) : (
          <>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2">
              <p className="text-xs">Posting still uses the campaign base rate</p>
              <button type="button" className={action} onClick={() => onChange(initial ? null : undefined)}>Use flat rate</button>
            </div>
            <div className="grid min-w-0 grid-cols-2 gap-3 sm:gap-4">
              <Field label="Base pay per clip" money value={draft.base ?? (baseRate ? dollars(Number(baseRate)) : "")}
                onChange={base => onChange({ ...draft, base })} />
              <Field label="Minimum view floor" value={draft.floor} onChange={floor => onChange({ ...draft, floor })} />
              <Field label="CPM per 1,000 views" money value={draft.cpm} onChange={cpm => onChange({ ...draft, cpm })} />
              <Field label="CPM cap (optional)" money optional value={draft.cap} onChange={cap => onChange({ ...draft, cap })} />
              <Field label="Payout window (days)" min={1} max={90} value={draft.days} onChange={days => onChange({ ...draft, days })} />
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-1">
              <h3 className="font-medium text-[var(--text)]">Milestones</h3>
              {draft.tiers.length < maxTiers ? (
                <button type="button" className={action} onClick={() => onChange({
                  ...draft, tiers: [...draft.tiers, { id: nextId.current++, views: "", bonus: "" }],
                })}><Plus size={15} aria-hidden /> Add milestone</button>
              ) : <span className="py-3 text-xs">10 of 10 milestones</span>}
            </div>
            {draft.tiers.map((tier, index) => {
              const edit = (patch: Partial<Tier>) => onChange({ ...draft,
                tiers: draft.tiers.map(row => row.id === tier.id ? { ...row, ...patch } : row) });
              return (
                <div key={tier.id} role="group" aria-label={"Milestone " + (index + 1)}
                  className="mb-3 grid grid-cols-[1fr_1fr_44px] items-end gap-2">
                  <Field label="Views" min={1} max={Number.MAX_SAFE_INTEGER} value={tier.views} onChange={views => edit({ views })} />
                  <Field label="Bonus" money value={tier.bonus} onChange={bonus => edit({ bonus })} />
                  <button type="button" aria-label={"Remove milestone " + (index + 1)}
                    className="grid size-11 place-items-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
                    onClick={() => onChange({ ...draft, tiers: draft.tiers.filter(row => row.id !== tier.id) })}>
                    <Trash2 size={16} aria-hidden />
                  </button>
                </div>
              );
            })}
            <p className="text-xs text-[var(--text-muted)]">Each milestone pays once. Enter view counts from lowest to highest.</p>
          </>
        )}
    </fieldset>
  );
}
