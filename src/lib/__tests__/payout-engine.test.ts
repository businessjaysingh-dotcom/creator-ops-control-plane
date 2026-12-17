import { describe, expect, it } from "vitest";
import { computeClientMargins, DEMO_CREATOR_ROSTER, ROSTER_SCALE_META } from "../demo-data";
import { buildVerifiedDisbursementBatch } from "../integrations";
import {
  calculateEngagementRate,
  calculateMilestoneBonusCents,
  computeLedgerIdempotencyKey,
  formatCents,
  runWeeklyPayoutAudit,
} from "../payout-engine";

describe("Deterministic Creator Payout, Burner-Fleet & Multi-Signal Anti-Fraud Engine", () => {
  it("computes accountant-exact Week 49 totals across 50 creators and 118 burner accounts", () => {
    const summary = runWeeklyPayoutAudit({
      periodLabel: "Week 49 · Dec 2 - Dec 8, 2026",
      creators: DEMO_CREATOR_ROSTER,
      rosterScaleMultiplier: ROSTER_SCALE_META,
    });

    expect(summary.creatorCount).toBe(50);
    expect(summary.burnerAccountCount).toBe(118);
    expect(summary.approvedVideoCount).toBe(412);
    expect(summary.totalBatchCents).toBe(1_482_000); // $14,820.00
    expect(summary.verifiedReadyCents).toBe(1_333_000); // $13,330.00
    expect(summary.fraudHeldCents).toBe(85_000); // $850.00
    expect(summary.taxHeldCents).toBe(64_000); // $640.00
    expect(summary.cashProtectedCents).toBe(149_000); // $1,490.00 total cash protected
    expect(summary.avgClientEcpmCents).toBe(118); // $1.18 eCPM
    expect(summary.rulesApplied.federal1099ThresholdCents).toBe(200_000); // 2026 OBBBA $2,000

    expect(
      summary.verifiedReadyCents + summary.fraudHeldCents + summary.taxHeldCents
    ).toBe(summary.totalBatchCents);
  });

  it("rolls up @sofia.ugc 3 burner accounts under Sofia Alvarez LLC to exactly $1,420.00", () => {
    const summary = runWeeklyPayoutAudit({
      periodLabel: "Week 49",
      creators: DEMO_CREATOR_ROSTER,
    });

    const sofia = summary.creators.find((c) => c.handle === "@sofia.ugc");
    expect(sofia).toBeDefined();
    expect(sofia?.legalEntityName).toBe("Sofia Alvarez LLC");
    expect(sofia?.socialAccounts).toHaveLength(3);
    expect(sofia?.readyToPayCents).toBe(142_000);
    expect(formatCents(sofia!.readyToPayCents)).toBe("$1,420.00");
    expect(sofia?.bucket).toBe("READY_TO_PAY");
  });

  it("requires 2+ corroborating signals for bot-view hold and generates a non-accusatory 15s analytics prompt", () => {
    const summary = runWeeklyPayoutAudit({
      periodLabel: "Week 49",
      creators: DEMO_CREATOR_ROSTER,
    });

    const maya = summary.creators.find((c) => c.handle === "@maya.creates");
    expect(maya).toBeDefined();
    expect(maya?.bucket).toBe("HOLD_FOR_AUDIT");
    expect(maya?.fraudHeldCents).toBe(85_000);
    expect(maya?.readyToPayCents).toBe(12_000);
    expect(maya?.videos[0].fraudSignals.length).toBeGreaterThanOrEqual(2);
    expect(maya?.analyticsProofPrompt).toContain("15-second screen recording");

    // Legit viral curiosity clip with low likes (1 signal only) MUST NOT be falsely held
    const legitViralAudit = runWeeklyPayoutAudit({
      periodLabel: "Week 49",
      creators: [
        {
          id: "cr-viral",
          handle: "@legit.viral",
          displayName: "Legit Viral",
          w9Status: "verified",
          payoutRail: "dots",
          payoutLast4: "5511",
          streakDays: 10,
          streakTarget: 21,
          streakBonusCents: 30_000,
          baselineEngagementRate: 0.035,
          videos: [
            {
              id: "lv-1",
              clipTitle: "Curiosity Hook Viral",
              clientName: "Field Notes",
              qaStatus: "approved",
              views: 120_000,
              views4hDelta: 35_000, // natural organic ramp (not 80k+ step spike)
              likes: 420, // 0.35% likes, but healthy comments & shares
              comments: 65,
              shares: 90,
              baseRateCents: 1_000,
            },
          ],
        },
      ],
    });
    expect(legitViralAudit.creators[0].bucket).toBe("READY_TO_PAY");
    expect(legitViralAudit.creators[0].fraudHeldCents).toBe(0);
  });

  it("catches cross-account duplicate video SHA-256 uploads across burner farms", () => {
    const dupAudit = runWeeklyPayoutAudit({
      periodLabel: "Week 49",
      creators: [
        {
          id: "cr-a",
          handle: "@farm.a",
          displayName: "Farm A",
          w9Status: "verified",
          payoutRail: "dots",
          payoutLast4: "1111",
          streakDays: 5,
          streakTarget: 21,
          streakBonusCents: 30_000,
          baselineEngagementRate: 0.04,
          videos: [
            {
              id: "dup-1",
              clipTitle: "Clip Copy 1",
              clientName: "Field Notes",
              videoSha256: "same_hash_123",
              qaStatus: "approved",
              views: 60_000,
              likes: 3_000,
              comments: 100,
              shares: 80,
              baseRateCents: 1_000,
            },
          ],
        },
        {
          id: "cr-b",
          handle: "@farm.b",
          displayName: "Farm B",
          w9Status: "verified",
          payoutRail: "dots",
          payoutLast4: "2222",
          streakDays: 5,
          streakTarget: 21,
          streakBonusCents: 30_000,
          baselineEngagementRate: 0.04,
          videos: [
            {
              id: "dup-2",
              clipTitle: "Clip Copy 2",
              clientName: "Field Notes",
              videoSha256: "same_hash_123",
              qaStatus: "approved",
              views: 55_000,
              likes: 2_800,
              comments: 90,
              shares: 75,
              baseRateCents: 1_000,
            },
          ],
        },
      ],
    });

    expect(dupAudit.creators[0].bucket).toBe("HOLD_FOR_AUDIT");
    expect(dupAudit.creators[1].bucket).toBe("HOLD_FOR_AUDIT");
    expect(dupAudit.creators[0].videos[0].fraudSignals[0]).toContain("Duplicate SHA-256");
  });

  it("enforces 2026 $2,000 federal / $600 state / Payout #1 W-9 compliance gate and skips held payees", () => {
    const summary = runWeeklyPayoutAudit({
      periodLabel: "Week 49",
      creators: DEMO_CREATOR_ROSTER,
    });

    const devon = summary.creators.find((c) => c.handle === "@devon.ugc");
    expect(devon?.bucket).toBe("COMPLIANCE_BLOCKED");
    expect(devon?.taxHeldCents).toBe(64_000);
    expect(devon?.readyToPayCents).toBe(0);

    // If agency disables Payout #1 gate and raises state cap to $2,000 (federal-only mode), Devon ($640) clears
    const federalOnly = runWeeklyPayoutAudit({
      periodLabel: "Week 49",
      creators: DEMO_CREATOR_ROSTER,
      rules: {
        gateFirstPayoutOnTaxForm: false,
        stateTaxThresholdCents: 200_000,
        federal1099ThresholdCents: 200_000,
      },
    });
    const devonFedOnly = federalOnly.creators.find((c) => c.handle === "@devon.ugc");
    expect(devonFedOnly?.bucket).toBe("READY_TO_PAY");
    expect(devonFedOnly?.readyToPayCents).toBe(64_000);

    const disbursement = buildVerifiedDisbursementBatch(summary.creators);
    expect(disbursement.skippedHeldCreators).toContain("@devon.ugc");
    expect(disbursement.disbursements.some((d) => d.handle === "@devon.ugc")).toBe(false);
  });

  it("computes live per-client gross margin P&L and excludes <1,000 views from milestones", () => {
    const summary = runWeeklyPayoutAudit({
      periodLabel: "Week 49",
      creators: DEMO_CREATOR_ROSTER,
    });
    const margins = computeClientMargins(summary.creators);
    expect(margins).toHaveLength(3);
    expect(margins[0].clientName).toBe("Field Notes");
    expect(margins[0].grossMarginPct).toBeGreaterThan(0);
    expect(margins[0].trueEcpmCents).toBeGreaterThan(0);

    expect(calculateMilestoneBonusCents(999).cents).toBe(0);
    expect(calculateEngagementRate({ views: 0, likes: 10, comments: 0, shares: 0 })).toBe(0);

    const keyA = computeLedgerIdempotencyKey(["Week 49", "cr-sofia", "sof-1"]);
    const keyB = computeLedgerIdempotencyKey(["  week 49 ", "CR-SOFIA", "SOF-1"]);
    expect(keyA).toBe(keyB);
  });
});
