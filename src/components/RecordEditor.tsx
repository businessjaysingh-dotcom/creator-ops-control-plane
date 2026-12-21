"use client";

import { useEffect, useState, useRef } from "react";
import { briefFields, parseBrief } from "@/lib/brief";
import TaxFormSelect from "./TaxFormSelect";
import { defaultTaxForm } from "@/lib/tax-forms";
import PayoutRuleFields, { validateRuleDraft, type RuleChange } from "./PayoutRuleFields";
import { saveCampaignPayoutRule } from "@/app/app/payout-rule-actions";
import { saveRecord } from "@/app/app/roster-actions";

import { dollars, type Creator, type Campaign } from "@/lib/roster";

type Props = (
  | { kind: "creator"; record?: Creator }
  | { kind: "campaign"; record?: Campaign }
) & { campaigns: Campaign[]; animate: boolean; onClose: (message?: string, saved?: Creator | Campaign) => void };

function formatDollarsFromCents(value: string) {
  return value === "" ? "" : "= " + dollars(Number(value));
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
  const originalForm = creator?.tax_form_type ?? defaultTaxForm;
  const [taxForm, setTaxForm] = useState(originalForm);
  const campaign = props.kind === "campaign" ? props.record : undefined;
  const brief = parseBrief(campaign?.brief_rules_json);
  const item = props.kind === "creator" ? "creator" : "campaign";
  const [ruleChange, setRuleChange] = useState<RuleChange>();
  const [recordId, setRecordId] = useState(props.record?.id);
  const isNew = !recordId;

  const [retainerVal, setRetainerVal] = useState(
    campaign ? String(campaign.monthly_retainer_cents) : "",
  );
  const [baseVal, setBaseVal] = useState(
    campaign ? String(campaign.base_rate_cents) : "",
  );
  const [bonusVal, setBonusVal] = useState(
    campaign ? String(campaign.streak_bonus_cents) : "",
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
          const rule = ruleChange && validateRuleDraft(ruleChange, baseVal);
          if (rule && !rule.success) {
            const issue = rule.error.issues[0];
            setNotice(issue.code === "custom" ? issue.message : issue.path[0] === "milestones_json"
              ? "Each milestone needs a positive view count and a bonus of at least $0.01."
              : "Check your payout amounts. Use nonnegative dollars with up to two decimal places.");
            return;
          }
          setBusy(true);
          setNotice("");
          let campaignSaved = false;
          try {
            const result = await saveRecord({ ok: false, message: "" }, new FormData(event.currentTarget));
            if (!result.ok || !result.saved) {
              setNotice(result.message);
              return;
            }
            if (props.kind === "campaign" && rule !== undefined) {
              // A failed second write must retry against the newly created campaign.
              campaignSaved = true;
              setRecordId(result.saved.id);
              const saved = await saveCampaignPayoutRule({ campaignId: result.saved.id, rule: rule?.data ?? null });
              if (!saved.ok) {
                setNotice("Campaign saved. " + saved.message);
                return;
              }
            }
            await close(result.message, result.saved as Creator | Campaign);
          } catch {
            setNotice(campaignSaved ? "Campaign saved. Couldn’t confirm the payout rules. Try again."
              : "Could not confirm the save. Refresh and check the roster.");
          } finally {
            setBusy(false);
          }
        }} className="mt-4 border-t border-[var(--border)] pt-4">
          <input type="hidden" name="kind" value={props.kind} />
          {recordId && <input type="hidden" name="id" value={recordId} />}

          <fieldset
            disabled={busy}
            className="grid min-w-0 gap-3 border-0 sm:gap-4 p-0 text-[13px] text-[var(--text-2)] sm:grid-cols-2"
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
                    spellCheck={false}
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
                    spellCheck={false}
                    name="email"
                    aria-describedby="portal-hint"
                    type="email"
                    maxLength={254}
                    placeholder="creator@email.com"
                    defaultValue={creator?.email}
                    className="cr-input mt-1.5 block w-full"
                  />
                  <span id="portal-hint" className="mt-1.5 block text-xs">Used for portal access and payouts.</span>
                </label>

                <label className="block text-xs font-semibold text-[var(--text)]">
                  Tax form
                  <span className="mt-1.5 block">
                    <TaxFormSelect value={taxForm} onChange={setTaxForm} />
                  </span>
                </label>
                <label className="block">
                  <span className="block text-[12px] font-semibold text-[var(--text)]">
                    Verification status
                  </span>
                  <select
                    className="cr-input mt-1.5 block w-full"
                    name="w9_status"
                    key={taxForm}
                    defaultValue={taxForm === originalForm ? creator?.w9_status ?? "missing" : "missing"}
                  >
                    <option value="missing">Missing (blocks payout)</option>
                    <option value="pending">Pending review</option>
                    <option value="verified">Verified (ready for payout)</option>
                  </select>
                </label>

                <label className="block text-xs font-semibold text-[var(--text)]">
                  Pays via
                  <select className="cr-input mt-1.5 block w-full" name="payout_rail" defaultValue={creator?.payout_rail ?? "wise"}>
                    <option value="wise">Wise</option><option value="dots">Dots</option>
                    <option value="paypal">PayPal (manual)</option><option value="trolley">Trolley (manual)</option>
                  </select>
                </label>
                <label className="block min-w-0 text-xs font-semibold text-[var(--text)]">
                  Campaign (optional)
                  <select className="cr-input mt-1.5 block w-full" name="default_campaign_id"
                    defaultValue={creator?.default_campaign_id ?? ""}>
                    <option value="">Use latest campaign this week</option>
                    {props.campaigns.map(row => <option key={row.id} value={row.id}>{row.client_name}</option>)}
                  </select>
                </label>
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
                    placeholder="Field Notes"
                    defaultValue={campaign?.client_name}
                    className="cr-input mt-1.5 block w-full"
                  />
                </label>

                <label className="block">
                  <span className="flex flex-wrap items-center justify-between text-xs font-semibold text-[var(--text)]">
                    <span>Monthly retainer (cents) *</span>
                    <span className="font-mono text-[11px] font-semibold text-[var(--text)]">
                      {formatDollarsFromCents(retainerVal)}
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
                      {formatDollarsFromCents(baseVal)}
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
                      {formatDollarsFromCents(bonusVal)}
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
                </label>
              </>
            )}
            <div className="sm:col-span-2">
              <label htmlFor="weekly-target" className="text-xs font-semibold text-[var(--text)]">
                {props.kind === "creator" ? "Weekly clip target override (optional)" : "Weekly clip target"}
              </label>
              <input id="weekly-target" type="number" name="weekly_clip_target" inputMode="numeric"
                min="0" max="50" step="1" required={props.kind === "campaign"} autoComplete="off"
                defaultValue={props.kind === "creator" ? creator?.weekly_clip_target ?? "" : campaign?.weekly_clip_target ?? 0}
                aria-describedby="target-hint" className="cr-input mt-1.5 block w-full tabular-nums" />
              <p id="target-hint" className="mt-1.5 text-xs leading-relaxed">
                {props.kind === "creator" && "Leave blank to use the campaign target. "}
                Enter 1 to 50 clips per week, or 0 for no target.
              </p>
            </div>
            {props.kind === "campaign" && (
              <fieldset className="grid min-w-0 gap-3 border-t border-[var(--border)] pt-3 sm:col-span-2 sm:grid-cols-2">
                <legend className="pr-3 text-sm font-semibold text-[var(--text)]">Campaign brief (optional)</legend>
                <p className="sm:col-span-2">Creators can read this on the intake form and in their portal. Leave out rates and private notes.</p>
                {briefFields.map(([key, label, limit]) => (
                  <label key={key} className="min-w-0">
                    <span className="font-medium text-[var(--text)]">{label}</span>
                    <textarea name={key} maxLength={limit} rows={3} autoComplete="off"
                      defaultValue={brief[key]} className="cr-input mt-1.5 block w-full resize-y" />
                  </label>
                ))}
              </fieldset>
            )}
            {props.kind === "campaign" && (
              <PayoutRuleFields campaignId={campaign?.id} baseRate={baseVal} change={ruleChange}
                onChange={value => { setNotice(""); setRuleChange(value); }} />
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
