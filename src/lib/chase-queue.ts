import type { CreatorAuditResult } from "./payout-engine";
import { taxFormName, type TaxForm } from "./tax-forms";

export type Reason = "missing_w9" | "hold_for_audit";
export type ChaseHistory = {
  org_id: string; creator_id: string; reason: Reason; attempt_count: number;
  last_chased_at: string | null; next_chase_at: string | null;
};
type Creator = {
  id: string; handle: string; display_name: string; email: string | null;
  w9_status: string; tax_form_type?: TaxForm;
};
type Live = Pick<CreatorAuditResult, "creatorId" | "taxHeldCents" | "fraudHeldCents" | "taxFormType" | "w9Status">;
type Line = { creator_id: string; status: string; amount_cents: number };
type Batch = { id: string; org_id: string; period_label: string; draft: Line[] };
export type ChaseItem = {
  key: string; creatorId: string; handle: string; name: string; email: string | null;
  reason: Reason; form: string; label: string; cents: number;
  attempts: number; last: string | null; next: string | null;
};

export function buildChaseQueue(input: {
  orgId: string; period: string; roster: Creator[]; live: Live[]; batches: Batch[];
  ledger: (Line & { org_id: string; batch_id: string | null })[];
  history: ChaseHistory[];
}): ChaseItem[] {
  const { orgId, period, roster, live, batches, ledger, history } = input;
  const people = new Map(roster.map(c => [c.id, c]));
  const current = new Map(live.map(c => [c.creatorId, c]));
  const attempts = new Map(history.filter(h => h.org_id === orgId).map(h => [h.creator_id + h.reason, h]));
  const items = new Map<string, ChaseItem>();
  const frozen = new Set<string>();

  function add(id: string, reason: string, cents: number, source: "live" | "current" | "prior") {
    if (cents <= 0 || (reason !== "missing_w9" && reason !== "hold_for_audit")) return;
    const person = people.get(id);
    if (!person || (reason === "missing_w9" && person.w9_status === "verified")) return;
    const key = id + reason;
    // The live week estimates the same payout as its saved draft or posted lines.
    if (source === "current") frozen.add(key);
    if (source === "live" && frozen.has(key)) return;
    const existing = items.get(key);
    if (existing) {
      existing.cents += cents;
      return;
    }
    const record = attempts.get(key);
    const form = taxFormName(person.tax_form_type ?? current.get(id)?.taxFormType);
    items.set(key, {
      key, creatorId: id, name: person.display_name || person.handle, handle: person.handle,
      email: person.email?.trim() || null, reason, form, cents,
      label: reason === "missing_w9" ? form + " not verified" : "Views under review",
      attempts: record?.attempt_count ?? 0, last: record?.last_chased_at ?? null, next: record?.next_chase_at ?? null,
    });
  }

  const owned = batches.filter(b => b.org_id === orgId);
  const periods = new Map(owned.map(b => [b.id, b.period_label]));
  const posted = new Set<string>();
  for (const entry of ledger) {
    if (entry.org_id !== orgId) continue;
    if (entry.batch_id) posted.add(entry.batch_id);
    add(entry.creator_id, entry.status, entry.amount_cents,
      entry.batch_id && periods.get(entry.batch_id) === period ? "current" : "prior");
  }
  for (const batch of owned) {
    if (posted.has(batch.id)) continue;
    for (const line of batch.draft)
      add(line.creator_id, line.status, line.amount_cents, batch.period_label === period ? "current" : "prior");
  }
  for (const row of live) {
    add(row.creatorId, "missing_w9", row.taxHeldCents, "live");
    add(row.creatorId, "hold_for_audit", row.fraudHeldCents, "live");
  }
  return [...items.values()].sort((a, b) => Number(b.attempts >= 3) - Number(a.attempts >= 3)
    || a.handle.localeCompare(b.handle) || a.reason.localeCompare(b.reason));
}

export function chaseState(item: Pick<ChaseItem, "attempts" | "next">, now: number) {
  if (item.attempts >= 3) return "Escalated";
  if (item.attempts && item.next && Date.parse(item.next) > now) return "Waiting";
  return "Open";
}

export function chaseMessage(item: ChaseItem, agency: string, origin: string) {
  const intro = "Hi " + item.name + ", your payout from " + agency + " is on hold";
  const request = item.reason === "missing_w9"
    ? " because your " + item.form + " is not verified yet. Please send it to your agency contact."
    : " while we review your views. Can you send a quick 15-second screen recording scrolling your TikTok Analytics (watch time + viewer geography) so we can clear the routine audit?";
  return intro + request + " You can check status in your portal: " + origin + "/portal.";
}
