import { expect, it } from "vitest";
import { calculatePerformanceCents, parsePayoutRule } from "../performance-payout";

const tiers = [{ views: 1500, bonus_cents: 251 }, { views: 2500, bonus_cents: 500 }];
const rule = parsePayoutRule({
  base_per_clip_cents: 3005, min_view_floor: 1500, cpm_cents_per_1k: 125, cpm_cap_cents: null,
  milestones_json: tiers, payout_window_days: 14,
});

it("signals the unchanged flat-rate path only when the rule is absent", () => {
  expect(calculatePerformanceCents({ rule: null, views: 9000 })).toEqual({ fallback: true });
  expect(() => parsePayoutRule({})).toThrow();
});

it.each([
  [1499, true, 0, 0],
  [1500, false, 251, 125],
  [1501, false, 251, 125],
  [1999, false, 251, 125],
  [2000, false, 251, 250],
  [2499, false, 251, 250],
  [2500, false, 751, 250],
] as const)("applies the view floor, tiers and whole thousands at %i views", (views, belowFloor, milestoneCents, cpmCents) => {
  const result = calculatePerformanceCents({ rule, views });
  expect(result).toEqual({
    belowFloor, baseCents: 3005, milestoneCents, cpmCents, totalCents: 3005 + milestoneCents + cpmCents,
    milestoneTiersReached: tiers.filter(t => views >= t.views).map(t => t.views),
  });
});

it("still pays only base below the floor even if a tier is already reached", () => {
  expect(calculatePerformanceCents({ rule: { ...rule, min_view_floor: 5000 }, views: 4500 }))
    .toMatchObject({ milestoneTiersReached: [], totalCents: 3005, belowFloor: true });
});

it("skips previously paid tiers and subtracts prior CPM only after the cap", () => {
  const capped = { ...rule, cpm_cap_cents: 320 };
  expect(calculatePerformanceCents({ rule: capped, views: 10000,
    alreadyPaidMilestoneViews: [1500], alreadyPaidPerformanceCents: 125 })).toMatchObject({
    milestoneTiersReached: [2500], milestoneCents: 500, cpmCents: 195, totalCents: 3700,
  });
  expect(calculatePerformanceCents({ rule: capped, views: 10000,
    alreadyPaidMilestoneViews: new Set([1500, 2500]), alreadyPaidPerformanceCents: 400 }))
    .toMatchObject({ milestoneTiersReached: [], milestoneCents: 0, cpmCents: 0, totalCents: 3005 });
  expect(calculatePerformanceCents({ rule: { ...rule, cpm_cap_cents: 0 }, views: 10000 }).cpmCents).toBe(0);
});

it("accepts the inclusive window limits and strips unrelated database fields", () => {
  for (const days of [1, 90]) {
    const row = { ...rule, milestones_json: [], payout_window_days: days };
    expect(parsePayoutRule({ ...row, org_id: "ignored" })).toEqual(row);
  }
});

it.each([
  { base_per_clip_cents: -1 }, { base_per_clip_cents: 0.01 }, { min_view_floor: -1 },
  { min_view_floor: 1.1 }, { cpm_cents_per_1k: -1 }, { cpm_cap_cents: -1 }, { cpm_cap_cents: 0.99 },
  { payout_window_days: 0 }, { payout_window_days: 91 }, { payout_window_days: 1.5 },
  { milestones_json: [...tiers].reverse() }, { milestones_json: [tiers[0], tiers[0]] },
  { milestones_json: [{ views: 0, bonus_cents: 1 }] }, { milestones_json: [{ views: 1, bonus_cents: 0 }] },
  { milestones_json: [{ views: 1, bonus_cents: 0.5 }] },
  { milestones_json: Array.from({ length: 11 }, (_, i) => ({ views: i + 1, bonus_cents: 100 })) },
])("rejects invalid rule %j", patch => {
  expect(() => parsePayoutRule({ ...rule, ...patch })).toThrow();
});

it("rejects invalid counts and unsafe totals instead of rounding cents", () => {
  for (const views of [-1, NaN, 1.1, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    expect(() => calculatePerformanceCents({ rule, views })).toThrow();
  }
  expect(() => calculatePerformanceCents({ rule, views: 3000, alreadyPaidPerformanceCents: 1.5 })).toThrow();
  expect(() => calculatePerformanceCents({
    rule: { ...rule, cpm_cents_per_1k: 2147483647 }, views: Number.MAX_SAFE_INTEGER,
  })).toThrow();
});
