import { z } from "zod";

const nonnegative = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const column = nonnegative.max(2147483647);
export const maxTiers = 10;

export const payoutRuleSchema = z.object({
  base_per_clip_cents: column,
  min_view_floor: column,
  cpm_cents_per_1k: column,
  cpm_cap_cents: column.nullable(),
  payout_window_days: z.number().int().min(1).max(90),
  milestones_json: z.array(z.object({
    views: nonnegative.positive(),
    bonus_cents: nonnegative.positive(),
  }).strict()).max(maxTiers).refine(
    tiers => tiers.every((tier, index) => !index || tier.views > tiers[index - 1].views),
    "Enter milestone views in increasing order, with no duplicates.",
  ),
});

export type PayoutRule = z.infer<typeof payoutRuleSchema>;

export function parsePayoutRule(row: unknown): PayoutRule {
  // Select only rule fields from a database row. Invalid rules must not silently fall back.
  return payoutRuleSchema.parse(row);
}

type Calculation = {
  rule: PayoutRule | null;
  views: number;
  alreadyPaidMilestoneViews?: Iterable<number>;
  alreadyPaidPerformanceCents?: number;
};

export function calculatePerformanceCents({
  rule, views, alreadyPaidMilestoneViews = [], alreadyPaidPerformanceCents = 0,
}: Calculation) {
  if (rule === null) return { fallback: true } as const;

  nonnegative.parse(views);
  nonnegative.parse(alreadyPaidPerformanceCents);
  const baseCents = rule.base_per_clip_cents;
  const belowFloor = views < rule.min_view_floor;
  const paid = new Set(alreadyPaidMilestoneViews);
  const reached = belowFloor ? [] : rule.milestones_json.filter(tier =>
    tier.views <= views && !paid.has(tier.views));
  const milestoneCents = reached.reduce((sum, tier) => sum + tier.bonus_cents, 0);

  // Apply the lifetime cap before subtracting previous CPM payments.
  const gross = belowFloor ? 0 : Math.floor(views / 1000) * rule.cpm_cents_per_1k;
  const capped = Math.min(gross, rule.cpm_cap_cents ?? gross);
  if (!Number.isSafeInteger(capped)) throw new RangeError("CPM exceeds safe integer cents.");
  const cpmCents = Math.max(0, capped - alreadyPaidPerformanceCents);
  const totalCents = baseCents + milestoneCents + cpmCents;
  if (!Number.isSafeInteger(totalCents)) throw new RangeError("Total exceeds safe integer cents.");
  return {
    baseCents, milestoneCents, milestoneTiersReached: reached.map(tier => tier.views),
    cpmCents, totalCents, belowFloor,
  };
}
