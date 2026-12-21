import { taxFormName } from "./tax-forms";
import type { WeeklyAuditSummary } from "./payout-engine";
import { snapshot } from "./payout-close";
import { dollars, rosterHref } from "./roster";

type Audit = {
  orgId: string;
  summary: WeeklyAuditSummary;
  trackingIssue?: string;
  conflictingRates: boolean;
  unlinked: number;
  approvals: { id: string; video_sha256: string | null }[];
};
type Batch = {
  id: string; org_id: string; period_label: string; status: string; posting_lines: unknown;
};
type Entry = {
  org_id: string; batch_id: string | null; creator_id: string; submission_id: string | null; amount_cents: number;
};
export type PreflightItem = {
  title: string; reason: string; badge: "Blocking" | "Held" | "Advisory"; href: string; action: string;
};

function savedHistory(orgId: string, period: string, batches: Batch[], ledger: Entry[]) {
  const posted = new Map<string, Entry[]>();
  for (const entry of ledger) {
    if (entry.org_id !== orgId || !entry.batch_id) continue;
    const rows = posted.get(entry.batch_id) ?? [];
    rows.push(entry);
    posted.set(entry.batch_id, rows);
  }

  const submissions = new Set<string>();
  const history = new Map<string, { cents: number; count: number }>();
  for (const batch of batches) {
    if (batch.org_id !== orgId) continue;
    const entries = posted.get(batch.id);
    for (const row of entries ?? []) {
      if (row.submission_id) submissions.add(row.submission_id);
    }
    // The weekly audit names periods by ISO Monday. A draft has no posted ledger yet.
    if (!/^Week of \d{4}-\d{2}-\d{2}$/.test(batch.period_label) || batch.period_label >= period) continue;
    const lines = entries ?? (batch.status === "draft" ? snapshot.safeParse(batch.posting_lines).data : undefined);
    if (!lines) continue;
    const totals = new Map<string, number>();
    for (const line of lines) {
      totals.set(line.creator_id, (totals.get(line.creator_id) ?? 0) + line.amount_cents);
    }
    for (const [id, cents] of totals) {
      const prior = history.get(id) ?? { cents: 0, count: 0 };
      history.set(id, { cents: prior.cents + cents, count: prior.count + 1 });
    }
  }
  return { submissions, history };
}

export function payoutPreflight(orgId: string, audit: Audit, batches: Batch[], ledger: Entry[]): PreflightItem[] {
  if (audit.orgId !== orgId) throw new Error("Payout audit belongs to another workspace.");
  const { summary, conflictingRates, unlinked, approvals } = audit;
  const items: PreflightItem[] = [];
  if (audit.trackingIssue) items.push({
    title: "Check performance tracking", badge: "Blocking", reason: audit.trackingIssue,
    href: "/app?view=watch", action: "Check posts",
  });
  if (conflictingRates) items.push({
    title: "Conflicting campaign rates", badge: "Blocking",
    reason: "One creator has different streak bonus rates across campaigns. Match them before saving.",
    href: "/app?view=roster#campaigns", action: "Edit rates in Roster",
  });
  if (unlinked) items.push({
    title: "Unlinked approved clips", badge: "Blocking",
    reason: `${unlinked} approved ${unlinked === 1 ? "clip needs" : "clips need"} a creator or campaign.`,
    href: "/app?view=qa", action: "Link in Daily QA",
  });

  const { submissions, history } = savedHistory(orgId, summary.periodLabel, batches, ledger);
  const hashes = new Set<string>();
  const repeats = new Set<string>();
  let duplicate = false;
  for (const clip of approvals) {
    if (submissions.has(clip.id)) repeats.add(clip.id);
    const hash = clip.video_sha256?.trim().toLowerCase();
    if (!hash) continue;
    if (hashes.has(hash)) duplicate = true;
    hashes.add(hash);
  }
  if (repeats.size || duplicate) items.push({
    title: "Possible duplicate clips", badge: "Blocking",
    reason: [
      repeats.size && `${repeats.size} approved ${repeats.size === 1 ? "clip is" : "clips are"} already in a saved batch.`,
      duplicate && "The same video was approved more than once this week.",
    ].filter(Boolean).join(" "),
    href: "/app?view=qa", action: "Check in Daily QA",
  });

  const creators = [...summary.creators].sort((a, b) => a.handle.localeCompare(b.handle, "en"));
  const tax = creators.filter(c => c.taxHeldCents > 0);
  if (tax.length) items.push({
    title: "Missing tax form verification", badge: "Held",
    reason: `${tax.length} ${tax.length === 1 ? "creator needs" : "creators need"} verification for CSV export: ${tax.map(c => `${c.handle} (${taxFormName(c.taxFormType)})`).join(", ")}.`,
    href: tax.length === 1 ? rosterHref({}, tax[0].creatorId) : rosterHref({ filter: "Held" }),
    action: tax.length > 1 ? "Review tax forms in Roster" :
      tax[0].taxFormType === "none" ? "Review tax form" : `Review ${taxFormName(tax[0].taxFormType)}`,
  });
  const held = creators.filter(c => c.fraudHeldCents > 0);
  if (held.length) items.push({
    title: "Views need review", badge: "Held",
    reason: held.some(c => c.videos.some(v => v.lockStatus === "missing_or_privated"))
      ? "Check unavailable posts and held view counts before exporting payments."
      : `Unusual views put CSV payments on hold for ${held.map(c => c.handle).join(", ")}.`,
    href: "/app?view=watch", action: "Check Watchlist",
  });

  for (const creator of creators) {
    const reasons: string[] = [];
    const zero = creator.videos.filter(v => v.qaStatus === "approved" && v.baseCents + v.milestoneCents === 0);
    if (zero.length) reasons.push(`${zero.length} approved ${zero.length === 1 ? "clip pays" : "clips pay"} $0.00.`);
    const total = creator.readyToPayCents + creator.taxHeldCents + creator.fraudHeldCents;
    const prior = history.get(creator.creatorId);
    if (prior && total * prior.count > 2 * prior.cents) {
      reasons.push(`${dollars(total)} this week is more than twice the previous batch average of ${dollars(prior.cents / prior.count)}.`);
    }
    if (reasons.length) items.push({
      title: "Odd amount for " + creator.handle, badge: "Advisory", reason: reasons.join(" "),
      href: rosterHref({}, creator.creatorId), action: "Check creator",
    });
  }
  return items;
}
