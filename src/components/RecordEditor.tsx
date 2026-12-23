"use client";

import { useEffect, useState, useRef } from "react";
import { briefFields, briefSchema, parseBrief } from "@/lib/brief";
import TaxFormSelect from "./TaxFormSelect";
import { defaultTaxForm } from "@/lib/tax-forms";
import PayoutRuleFields, { validateRuleDraft, type RuleChange } from "./PayoutRuleFields";
import { saveCampaignPayoutRule } from "@/app/app/payout-rule-actions";
import { saveRecord } from "@/app/app/roster-actions";

import { Tabs } from "./ui/Radix";
import { centsToDollars, dollarsToCents } from "@/lib/money-input";
import type { Creator, Campaign } from "@/lib/roster";

type Props = (
  | { kind: "creator"; record?: Creator }
  | { kind: "campaign"; record?: Campaign }
) & { campaigns: Campaign[]; animate: boolean; onClose: (message?: string, saved?: Creator | Campaign) => void };

const amounts = [
  ["monthly_retainer_cents", "Monthly retainer ($)"],
  ["base_rate_cents", "Base rate per clip ($)"],
  ["streak_bonus_cents", "21-day streak bonus ($)"],
] as const;

function useAmount(cents?: number) {
  const [value, setValue] = useState(cents === undefined ? "" : centsToDollars(cents));
  const parsed = dollarsToCents(value);
  return { value, setValue, cents: parsed === null ? "" : String(parsed) };
}

function ruleField(form: HTMLFormElement, path: (string | number)[], draft: NonNullable<RuleChange>) {
  const rules = form.querySelector<HTMLElement>("[data-rules]")!;
  const [key, index, field] = path;
  if (key === "milestones_json") {
    const tier = typeof index === "number" ? index : draft.tiers.findIndex((row, i) =>
      i > 0 && Number(row.views) <= Number(draft.tiers[i - 1].views));
    return rules.querySelectorAll('[role="group"]')[tier]?.querySelectorAll("input")[field === "bonus_cents" ? 1 : 0];
  }
  const fields = ["base_per_clip_cents", "min_view_floor", "cpm_cents_per_1k", "cpm_cap_cents", "payout_window_days"];
  return rules.querySelectorAll("input")[fields.indexOf(String(key))];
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

  const [tab, setTab] = useState("rates");
  const amountFields = {
    monthly_retainer_cents: useAmount(campaign?.monthly_retainer_cents),
    base_rate_cents: useAmount(campaign?.base_rate_cents),
    streak_bonus_cents: useAmount(campaign?.streak_bonus_cents),
  };
  // An incomplete rate must never reach validation or saveRecord.
  const baseVal = amountFields.base_rate_cents.cents || "0";
  const weeklyTarget = (
    <div className={props.kind === "creator" ? "sm:col-span-2" : "min-w-0"}>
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
  );

  function showError(message: string, field?: HTMLElement | null) {
    setNotice(message);
    if (!field) return;
    setTab(field.closest("[data-brief]") ? "brief" : "rates");
    // Wait until Radix has exposed the target panel and the footer has its final height.
    requestAnimationFrame(() => {
      field.setAttribute("aria-invalid", "true");
      field.focus({ preventScroll: true });
      field.scrollIntoView({ block: "center" });
    });
  }

  function validateCampaign(form: HTMLFormElement, data: FormData) {
    const name = form.querySelector<HTMLInputElement>('[name="client_name"]')!;
    if (!name.value.trim() || !name.validity.valid) {
      showError("Enter a client name of up to 120 characters.", name);
      return false;
    }
    const invalidAmount = amounts.find(([key]) => !amountFields[key].cents);
    if (invalidAmount) {
      const [key, label] = invalidAmount;
      showError(label + " must be $0 to $21,474,836.47 with up to two decimal places.",
        form.querySelector<HTMLInputElement>(`[data-amount="${key}"]`));
      return false;
    }
    const target = form.querySelector<HTMLInputElement>("#weekly-target")!;
    if (!/^\d+$/.test(target.value) || !target.validity.valid) {
      showError("Enter a whole number from 0 to 50 for the weekly clip target.", target);
      return false;
    }
    const invalid = form.querySelector<HTMLInputElement | HTMLTextAreaElement>("input:invalid, textarea:invalid");
    if (invalid) {
      showError(invalid.validationMessage, invalid);
      return false;
    }
    const result = briefSchema.safeParse(Object.fromEntries(data));
    if (!result.success) {
      const issue = result.error.issues[0];
      showError(issue.message, form.querySelector<HTMLTextAreaElement>(`textarea[name="${issue.path[0]}"]`));
      return false;
    }
    return true;
  }

  const closeButton = <button type="button" className="cr-btn-secondary text-sm" disabled={busy}
    onClick={event => close(undefined, undefined, event.detail > 0)}>Close</button>;

  return (
    <dialog ref={dialog} data-editor={props.kind} data-animate={props.animate || undefined}
      onCancel={event => { event.preventDefault(); if (!busy) close(undefined, undefined, false); }}
      aria-label={`${isNew ? "Add" : "Edit"} ${item}`}
      className="cr-card cr-safe-bottom my-0 mr-0 ml-auto h-dvh max-h-dvh w-full max-w-[560px] overflow-y-auto overscroll-contain rounded-none p-5 text-[var(--text)] backdrop:bg-black/70">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{isNew ? "Add" : "Edit"} {item}</h2>
          {props.kind === "creator" && closeButton}
        </div>
        <form noValidate={props.kind === "campaign"} onInput={event => {
          if (props.kind === "campaign") {
            event.currentTarget.querySelector('[aria-invalid="true"]')?.removeAttribute("aria-invalid");
            setNotice("");
          }
        }} onSubmit={async event => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          if (props.kind === "campaign" && !validateCampaign(form, data)) return;
          const rule = ruleChange && validateRuleDraft(ruleChange, baseVal);
          if (rule && !rule.success) {
            const issue = rule.error.issues[0];
            showError(issue.code === "custom" ? issue.message : issue.path[0] === "milestones_json"
              ? "Each milestone needs a positive view count and a bonus of at least $0.01."
              : "Check your payout amounts. Use nonnegative dollars with up to two decimal places.",
              ruleField(form, issue.path, ruleChange!));
            return;
          }
          setBusy(true);
          setNotice("");
          let campaignSaved = false;
          try {
            const result = await saveRecord({ ok: false, message: "" }, data);
            if (!result.ok || !result.saved) {
              if (props.kind === "campaign" && result.message.includes("Weekly targets")) {
                showError(result.message, form.querySelector<HTMLInputElement>("#weekly-target"));
              } else setNotice(result.message);
              return;
            }
            if (props.kind === "campaign" && rule !== undefined) {
              // A failed second write must retry against the newly created campaign.
              campaignSaved = true;
              setRecordId(result.saved.id);
              const saved = await saveCampaignPayoutRule({ campaignId: result.saved.id, rule: rule?.data ?? null });
              if (!saved.ok) {
                setTab("rates");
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
                {weeklyTarget}
              </>
            ) : (
              <Tabs.Root value={tab} onValueChange={setTab} className="min-w-0 sm:col-span-2">
                <Tabs.List aria-label="Campaign settings">
                  <Tabs.Trigger value="rates" className="max-sm:px-2 max-sm:text-[13px]">Rates &amp; Payout Rules</Tabs.Trigger>
                  <Tabs.Trigger value="brief" className="max-sm:px-2 max-sm:text-[13px]">Brief &amp; Details</Tabs.Trigger>
                </Tabs.List>
                <Tabs.Content value="rates" forceMount hidden={tab !== "rates"}>
                  <div className="grid min-w-0 gap-4 pt-5 sm:grid-cols-2">
                    <label className="block text-xs font-semibold text-[var(--text)] sm:col-span-2">
                      Client name *
                      <input required name="client_name" maxLength={120} placeholder="Field Notes"
                        defaultValue={campaign?.client_name} className="cr-input mt-1.5 block w-full font-normal" />
                    </label>
                    {amounts.map(([key, label]) => {
                      const amount = amountFields[key];
                      return (
                        <div key={key}>
                          <label className="block text-xs font-semibold text-[var(--text)]">
                            {label}
                            <span className="relative mt-1.5 block">
                              {!amount.value.trimStart().startsWith("$") && (
                                <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm font-normal text-[var(--text-muted)]">$</span>
                              )}
                              <input required inputMode="decimal" autoComplete="off" data-amount={key}
                                value={amount.value} onChange={event => amount.setValue(event.target.value)}
                                className="cr-input block w-full pl-7 font-normal tabular-nums" />
                            </span>
                          </label>
                          <input type="hidden" name={key} value={amount.cents} />
                        </div>
                      );
                    })}
                    {weeklyTarget}
                    <div data-rules className="sm:col-span-2">
                      <PayoutRuleFields campaignId={campaign?.id} baseRate={baseVal} change={ruleChange}
                        onChange={value => { setNotice(""); setRuleChange(value); }} />
                    </div>
                  </div>
                </Tabs.Content>
                <Tabs.Content value="brief" data-brief forceMount hidden={tab !== "brief"} className="pt-5">
                  <fieldset className="grid min-w-0 gap-4">
                    <legend className="mb-2 text-sm font-semibold text-[var(--text)]">Campaign brief (optional)</legend>
                    <p className="max-w-prose">Creators can read this on the intake form and in their portal. Leave out rates and private notes.</p>
                    {briefFields.map(([key, label, limit]) => (
                      <label key={key} className="min-w-0">
                        <span className="font-medium text-[var(--text)]">{label}</span>
                        <textarea name={key} maxLength={limit} rows={3} autoComplete="off"
                          defaultValue={brief[key]} className="cr-input mt-1.5 block w-full resize-y" />
                      </label>
                    ))}
                  </fieldset>
                </Tabs.Content>
              </Tabs.Root>
            )}
          </fieldset>

          <footer className="mt-4 flex flex-wrap items-center gap-3">
            {notice && <p role="alert" className="w-full text-sm text-[var(--danger)]">{notice}</p>}
            {props.kind === "campaign" && closeButton}
            <button
              type="submit"
              disabled={busy}
              className="cr-btn inline-grid place-items-center text-sm"
            >
              <span className={busy ? "col-start-1 row-start-1 invisible" : "col-start-1 row-start-1"}>
                {isNew ? `Save ${item}` : `Update ${item}`}
              </span>
              <span className={busy ? "col-start-1 row-start-1" : "col-start-1 row-start-1 invisible"} aria-hidden={!busy}>
                Saving...
              </span>
            </button>
          </footer>
        </form>
    </dialog>
  );
}
