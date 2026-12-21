import { taxFormName, taxFormTypes } from "./tax-forms";
import crypto from "node:crypto";
import { z } from "zod";

export const PayoutRailSchema = z.enum(["dots", "wise", "trolley", "paypal"]);
export const W9StatusSchema = z.enum(["verified", "pending", "missing", "expired"]);
export const TaxFormTypeSchema = z.enum([...taxFormTypes.options, "none"]);

export interface AgencyPolicyRules {
  /** Gate Payout #1 on verified W-9 / W-8BEN before federal/state threshold */
  gateFirstPayoutOnTaxForm: boolean;
  /** 2026 Federal 1099-NEC threshold under OBBBA (P.L. 119-21): $2,000 */
  federal1099ThresholdCents: number;
  /** Non-conforming US state 1099 threshold: $600 */
  stateTaxThresholdCents: number;
  /** Hard-cutoff view attribution lock window in days */
  attributionWindowDays: 7 | 14 | 30;
  /** Posting streak target and bonus */
  streakTargetDays: number;
  streakBonusCents: number;
  /** Exclude clips under 1,000 views from client SLA eCPM calculation */
  excludeUnder1kViewsFromEcpm: boolean;
}

export const DEFAULT_AGENCY_RULES: AgencyPolicyRules = {
  gateFirstPayoutOnTaxForm: true,
  federal1099ThresholdCents: 200_000, // $2,000.00 (2026 OBBBA Federal 1099-NEC)
  stateTaxThresholdCents: 60_000, // $600.00 (non-conforming state threshold)
  attributionWindowDays: 14,
  streakTargetDays: 21,
  streakBonusCents: 30_000, // $300.00
  excludeUnder1kViewsFromEcpm: true,
};

export interface BurnerSocialAccount {
  handle: string;
  platform: "tiktok" | "instagram";
  owner: "creator" | "agency_farm";
  healthStatus: "active" | "warming" | "shadowbanned" | "banned";
  deviceTag?: string;
}

export interface CreatorVideoMetric {
  id: string;
  clipTitle: string;
  clientName: string;
  socialHandle?: string;
  videoSha256?: string;
  qaStatus: "pending_qa" | "approved" | "revision_requested";
  views: number;
  /** 4-hour view velocity spike used in multi-signal bot check */
  views4hDelta?: number;
  likes: number;
  comments: number;
  shares: number;
  baseRateCents: number;
  overrideMilestoneCents?: number;
  milestoneLabel?: string;
  performanceHoldReason?: string;
  lockStatus?: "locked_day_14" | "locked" | "tracking" | "missing_or_privated";
}

export interface CreatorPayoutInput {
  id: string;
  legalEntityName?: string;
  handle: string;
  displayName: string;
  socialAccounts?: BurnerSocialAccount[];
  taxFormType?: z.infer<typeof TaxFormTypeSchema>;
  w9Status: z.infer<typeof W9StatusSchema>;
  taxFormExpiresAt?: string | null;
  ytdPaidCents?: number;
  payoutRail: z.infer<typeof PayoutRailSchema>;
  payoutLast4: string;
  streakDays: number;
  streakTarget: number;
  streakBonusCents: number;
  baselineEngagementRate: number;
  priorBatchBaseVideos?: number;
  videos: CreatorVideoMetric[];
}

export interface VideoAuditLine {
  videoId: string;
  clipTitle: string;
  clientName: string;
  socialHandle: string;
  qaStatus: "pending_qa" | "approved" | "revision_requested";
  lockStatus: "locked_day_14" | "locked" | "tracking" | "missing_or_privated";
  views: number;
  engagementRate: number;
  baseCents: number;
  milestoneCents: number;
  milestoneReason: string;
  fraudStatus: "clean" | "hold_for_audit";
  fraudSignals: string[];
  fraudReason: string | null;
  totalPayableCents: number;
  heldCents: number;
  idempotencyKey: string;
}

export interface CreatorAuditResult {
  creatorId: string;
  legalEntityName: string;
  handle: string;
  displayName: string;
  socialAccounts: BurnerSocialAccount[];
  taxFormType: z.infer<typeof TaxFormTypeSchema>;
  w9Status: z.infer<typeof W9StatusSchema>;
  taxFormExpiresAt: string | null;
  ytdPaidCents: number;
  payoutRail: z.infer<typeof PayoutRailSchema>;
  payoutLast4: string;
  approvedVideoCount: number;
  streakDays: number;
  streakTarget: number;
  streakUnlocked: boolean;
  streakBonusCents: number;
  verifiedViews: number;
  avgEngagementRate: number;
  grossCalculatedCents: number;
  baseCents: number;
  bonusCents: number;
  readyToPayCents: number;
  fraudHeldCents: number;
  taxHeldCents: number;
  status: "READY" | "HOLD_FOR_AUDIT" | "MISSING_W9";
  bucket: "READY_TO_PAY" | "HOLD_FOR_AUDIT" | "COMPLIANCE_BLOCKED";
  holdSummary: string | null;
  analyticsProofPrompt: string | null;
  videos: VideoAuditLine[];
  idempotencyKey: string;
}

export interface WeeklyAuditSummary {
  periodLabel: string;
  rulesApplied: AgencyPolicyRules;
  creatorCount: number;
  burnerAccountCount: number;
  approvedVideoCount: number;
  totalBatchCents: number;
  verifiedReadyCents: number;
  fraudHeldCents: number;
  taxHeldCents: number;
  cashProtectedCents: number;
  totalVerifiedViews: number;
  avgClientEcpmCents: number;
  exceptions: Array<{
    creatorId: string;
    legalEntityName: string;
    handle: string;
    code: "HOLD_FOR_AUDIT" | "MISSING_W9";
    heldCents: number;
    headline: string;
    detail: string;
    signals: string[];
    analyticsProofPrompt: string | null;
  }>;
  creators: CreatorAuditResult[];
}

export interface ClientMarginRow {
  clientId: string;
  clientName: string;
  monthlyRetainerCents: number;
  weeklyRetainerEquivalentCents: number;
  committedCreatorPayCents: number;
  heldRiskCents: number;
  grossMarginPct: number;
  verifiedViews: number;
  trueEcpmCents: number;
  activeBurners: number;
  warmingBurners: number;
  shadowbannedBurners: number;
}

const MIN_VIEWS_FOR_MILESTONE = 1_000;
const BOT_FRAUD_MIN_VIEWS = 25_000;
const BOT_FRAUD_ENGAGEMENT_FLOOR = 0.005; // 0.50% floor
const VELOCITY_SPIKE_4H_MIN = 80_000;

export function formatCents(cents: number): string {
  const dollars = cents / 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(dollars);
}

export function computeLedgerIdempotencyKey(parts: Array<string | number>): string {
  return crypto
    .createHash("sha256")
    .update(parts.map((p) => String(p).trim().toLowerCase()).join("|"))
    .digest("hex")
    .slice(0, 24);
}

export function calculateEngagementRate(v: {
  views: number;
  likes: number;
  comments: number;
  shares: number;
}): number {
  if (v.views <= 0) return 0;
  return (v.likes + v.comments + v.shares) / v.views;
}

export function calculateMilestoneBonusCents(views: number): {
  cents: number;
  label: string;
} {
  if (views < MIN_VIEWS_FOR_MILESTONE) {
    return { cents: 0, label: "Below 1,000 view floor (excluded)" };
  }
  if (views >= 250_000) return { cents: 85_000, label: "250k+ view milestone" };
  if (views >= 100_000) return { cents: 50_000, label: "100k+ view milestone" };
  if (views >= 50_000) return { cents: 21_000, label: "50k+ view milestone" };
  if (views >= 25_000) return { cents: 17_000, label: "25k+ view milestone" };
  return { cents: 0, label: "Base rate only" };
}

/**
 * Pure deterministic integer-cent payout, burner-fleet rollup & multi-signal anti-fraud engine.
 * ZERO LLM math: every cent, streak threshold, 2026 OBBBA $2,000 Federal / $600 State tax gate,
 * multi-signal bot check, and SHA-256 idempotency key is computed deterministically.
 */
export function runWeeklyPayoutAudit(params: {
  periodLabel: string;
  creators: CreatorPayoutInput[];
  rules?: Partial<AgencyPolicyRules>;
  totalClientRetainerCents?: number;
  rosterScaleMultiplier?: {
    totalCreators: number;
    totalBurnerAccounts?: number;
    totalApprovedVideos: number;
    additionalReadyCents: number;
    additionalVerifiedViews: number;
  };
}): WeeklyAuditSummary {
  const rules: AgencyPolicyRules = {
    ...DEFAULT_AGENCY_RULES,
    ...(params.rules ?? {}),
  };

  // Workspace-wide SHA-256 duplicate video detector across burner farms
  const hashCounts = new Map<string, number>();
  for (const c of params.creators) {
    for (const v of c.videos) {
      if (v.videoSha256 && v.qaStatus === "approved") {
        hashCounts.set(v.videoSha256, (hashCounts.get(v.videoSha256) ?? 0) + 1);
      }
    }
  }

  const results: CreatorAuditResult[] = [];
  const exceptions: WeeklyAuditSummary["exceptions"] = [];

  for (const creator of params.creators) {
    const videoLines: VideoAuditLine[] = [];
    let approvedCount = 0;
    let baseCents = 0;
    let bonusCents = 0;
    let fraudHeldCents = 0;
    let verifiedViews = 0;
    let totalWeightedInteractions = 0;
    let totalViewsForEngagement = 0;

    for (const v of creator.videos) {
      const engagementRate = calculateEngagementRate(v);
      const isApproved = v.qaStatus === "approved";
      const socialHandle = v.socialHandle ?? creator.handle;

      if (!isApproved) {
        videoLines.push({
          videoId: v.id,
          clipTitle: v.clipTitle,
          clientName: v.clientName,
          socialHandle,
          qaStatus: v.qaStatus,
          lockStatus: v.lockStatus ?? "tracking",
          views: v.views,
          engagementRate,
          baseCents: 0,
          milestoneCents: 0,
          milestoneReason:
            v.qaStatus === "revision_requested"
              ? "Fix requested in QA before payout unlock"
              : "Awaiting QA approval",
          fraudStatus: "clean",
          fraudSignals: [],
          fraudReason: null,
          totalPayableCents: 0,
          heldCents: 0,
          idempotencyKey: computeLedgerIdempotencyKey([params.periodLabel, creator.id, v.id]),
        });
        continue;
      }

      approvedCount += 1;
      const vBase = v.baseRateCents;
      const calcMilestone =
        v.overrideMilestoneCents !== undefined
          ? { cents: v.overrideMilestoneCents, label: v.milestoneLabel || "View milestone bonus" }
          : calculateMilestoneBonusCents(v.views);

      // Multi-signal anti-fraud triangulation (prevents false holds on legit viral rage-bait clips)
      const fraudSignals: string[] = [];
      const baselineDrift =
        v.views >= BOT_FRAUD_MIN_VIEWS &&
        engagementRate < BOT_FRAUD_ENGAGEMENT_FLOOR &&
        engagementRate < creator.baselineEngagementRate * 0.25;
      if (baselineDrift) {
        fraudSignals.push(
          `Baseline drift: ${(engagementRate * 100).toFixed(2)}% eng vs ${(
            creator.baselineEngagementRate * 100
          ).toFixed(1)}% rolling 10-video avg`
        );
      }

      const velocityFlatShares =
        v.views >= BOT_FRAUD_MIN_VIEWS &&
        (v.views4hDelta ?? v.views) >= VELOCITY_SPIKE_4H_MIN &&
        v.comments + v.shares <= 5;
      if (velocityFlatShares) {
        fraudSignals.push(
          `Velocity spike: +${(v.views4hDelta ?? v.views).toLocaleString(
            "en-US"
          )} views in 4h with ${v.comments} comments & ${v.shares} shares`
        );
      }

      const isDuplicateHash = Boolean(
        v.videoSha256 && (hashCounts.get(v.videoSha256) ?? 0) > 1
      );
      if (isDuplicateHash) {
        fraudSignals.push(`Duplicate SHA-256 clip uploaded across multiple accounts`);
      }

      // Unavailable performance evidence holds the bonus independently of fraud checks.
      const holdForAudit = !!v.performanceHoldReason || fraudSignals.length >= 2 || isDuplicateHash;

      const fraudReason = v.performanceHoldReason ?? (holdForAudit
        ? `${v.views.toLocaleString("en-US")} views logged with ${fraudSignals.length} corroborating anomalies (${fraudSignals.join(
            "; "
          )}). Milestone bonus paused cleanly pending a 15-second live TikTok Analytics recording.`
        : null);

      baseCents += vBase;
      bonusCents += calcMilestone.cents;
      totalViewsForEngagement += v.views;
      totalWeightedInteractions += v.likes + v.comments + v.shares;

      if (holdForAudit) {
        fraudHeldCents += calcMilestone.cents;
      } else if (!rules.excludeUnder1kViewsFromEcpm || v.views >= MIN_VIEWS_FOR_MILESTONE) {
        verifiedViews += v.views;
      }

      videoLines.push({
        videoId: v.id,
        clipTitle: v.clipTitle,
        clientName: v.clientName,
        socialHandle,
        qaStatus: v.qaStatus,
        lockStatus: v.lockStatus ?? "locked_day_14",
        views: v.views,
        engagementRate,
        baseCents: vBase,
        milestoneCents: calcMilestone.cents,
        milestoneReason: calcMilestone.label,
        fraudStatus: holdForAudit ? "hold_for_audit" : "clean",
        fraudSignals,
        fraudReason,
        totalPayableCents: holdForAudit ? vBase : vBase + calcMilestone.cents,
        heldCents: holdForAudit ? calcMilestone.cents : 0,
        idempotencyKey: computeLedgerIdempotencyKey([params.periodLabel, creator.id, v.id]),
      });
    }

    const effectiveStreakTarget = params.rules?.streakTargetDays ?? creator.streakTarget;
    const effectiveStreakBonus = params.rules?.streakBonusCents ?? creator.streakBonusCents;
    const streakUnlocked = creator.streakDays >= effectiveStreakTarget;
    const streakCents = streakUnlocked ? effectiveStreakBonus : 0;
    bonusCents += streakCents;

    const grossCalculatedCents = baseCents + bonusCents;
    const postFraudPayableCents = grossCalculatedCents - fraudHeldCents;
    const projectedYtdCents = (creator.ytdPaidCents ?? 0) + postFraudPayableCents;

    // 2026 OBBBA Tax Compliance Gate:
    // Payout #1 W-9/W-8BEN gate OR crossing State ($600) / 2026 Federal ($2,000) threshold
    const taxMissingOrExpired = creator.w9Status !== "verified";
    const crossedStateThreshold = projectedYtdCents >= rules.stateTaxThresholdCents;
    const crossedFederalThreshold = projectedYtdCents >= rules.federal1099ThresholdCents;
    const missingW9Hold =
      taxMissingOrExpired &&
      postFraudPayableCents > 0 &&
      (rules.gateFirstPayoutOnTaxForm || crossedStateThreshold || crossedFederalThreshold);

    const taxHeldCents = missingW9Hold ? postFraudPayableCents : 0;
    const readyToPayCents = postFraudPayableCents - taxHeldCents;

    let status: CreatorAuditResult["status"] = "READY";
    let bucket: CreatorAuditResult["bucket"] = "READY_TO_PAY";
    let holdSummary: string | null = null;
    let analyticsProofPrompt: string | null = null;
    const legalEntityName = creator.legalEntityName ?? creator.displayName;

    if (fraudHeldCents > 0) {
      status = "HOLD_FOR_AUDIT";
      bucket = "HOLD_FOR_AUDIT";
      const flaggedClip = videoLines.find((vl) => vl.fraudStatus === "hold_for_audit");
      holdSummary = flaggedClip?.fraudReason || "Multi-signal view anomaly held for ops audit.";
      analyticsProofPrompt = `Hey ${creator.handle}: your ${formatCents(
        readyToPayCents
      )} base pay is queued for Friday. For the ${formatCents(
        fraudHeldCents
      )} bonus on "${flaggedClip?.clipTitle || "your clip"}", can you drop a quick 15-second screen recording scrolling your TikTok Analytics (watch time + viewer geography) so we can clear the routine audit?`;
      exceptions.push({
        creatorId: creator.id,
        legalEntityName,
        handle: creator.handle,
        code: "HOLD_FOR_AUDIT",
        heldCents: fraudHeldCents,
        headline: `${legalEntityName} (${creator.handle}) · ${flaggedClip?.clipTitle || "Clip Anomaly"}`,
        detail: holdSummary,
        signals: flaggedClip?.fraudSignals ?? [],
        analyticsProofPrompt,
      });
    } else if (missingW9Hold) {
      status = "MISSING_W9";
      bucket = "COMPLIANCE_BLOCKED";
      const triggerReason = crossedFederalThreshold
        ? `crossed the 2026 $${(rules.federal1099ThresholdCents / 100).toLocaleString(
            "en-US"
          )} federal 1099-NEC threshold`
        : crossedStateThreshold
        ? `crossed the $${(rules.stateTaxThresholdCents / 100).toLocaleString(
            "en-US"
          )} state reporting threshold (2026 federal cap is $${(
            rules.federal1099ThresholdCents / 100
          ).toLocaleString("en-US")})`
        : "reached the first payout";
      holdSummary = `${taxFormName(creator.taxFormType)} verification needed. This creator ${triggerReason}. Verify the form before approving the payout.`;
      const totalApprovedForHeadline = approvedCount + (creator.priorBatchBaseVideos || 0);
      exceptions.push({
        creatorId: creator.id,
        legalEntityName,
        handle: creator.handle,
        code: "MISSING_W9",
        heldCents: taxHeldCents,
        headline: `${legalEntityName} (${creator.handle}) · ${totalApprovedForHeadline} Approved Clips`,
        detail: holdSummary,
        signals: [
          `Payout #1 tax gate: ${rules.gateFirstPayoutOnTaxForm ? "ON" : "OFF"}`,
          `2026 Federal 1099-NEC: $${(rules.federal1099ThresholdCents / 100).toLocaleString("en-US")} · State: $${(
            rules.stateTaxThresholdCents / 100
          ).toLocaleString("en-US")}`,
        ],
        analyticsProofPrompt: null,
      });
    }

    const avgEngagementRate =
      totalViewsForEngagement > 0 ? totalWeightedInteractions / totalViewsForEngagement : 0;

    const socialAccounts: BurnerSocialAccount[] = creator.socialAccounts ?? [
      { handle: creator.handle, platform: "tiktok", owner: "creator", healthStatus: "active" },
    ];

    results.push({
      creatorId: creator.id,
      legalEntityName,
      handle: creator.handle,
      displayName: creator.displayName,
      socialAccounts,
      taxFormType: creator.taxFormType ?? (creator.w9Status === "verified" ? "w9" : "none"),
      w9Status: creator.w9Status,
      taxFormExpiresAt: creator.taxFormExpiresAt ?? null,
      ytdPaidCents: creator.ytdPaidCents ?? 0,
      payoutRail: creator.payoutRail,
      payoutLast4: creator.payoutLast4,
      approvedVideoCount: approvedCount + (creator.priorBatchBaseVideos || 0),
      streakDays: creator.streakDays,
      streakTarget: effectiveStreakTarget,
      streakUnlocked,
      streakBonusCents: streakCents,
      verifiedViews,
      avgEngagementRate,
      grossCalculatedCents,
      baseCents,
      bonusCents,
      readyToPayCents,
      fraudHeldCents,
      taxHeldCents,
      status,
      bucket,
      holdSummary,
      analyticsProofPrompt,
      videos: videoLines,
      idempotencyKey: computeLedgerIdempotencyKey([params.periodLabel, creator.id, "batch"]),
    });
  }

  const baseTotal = results.reduce((s, r) => s + r.grossCalculatedCents, 0);
  const baseReady = results.reduce((s, r) => s + r.readyToPayCents, 0);
  const fraudHeldCents = results.reduce((s, r) => s + r.fraudHeldCents, 0);
  const taxHeldCents = results.reduce((s, r) => s + r.taxHeldCents, 0);
  const baseViews = results.reduce((s, r) => s + r.verifiedViews, 0);
  const baseApprovedVideos = results.reduce((s, r) => s + r.approvedVideoCount, 0);
  const baseBurners = results.reduce((s, r) => s + r.socialAccounts.length, 0);

  const extraReady = params.rosterScaleMultiplier?.additionalReadyCents || 0;
  const extraViews = params.rosterScaleMultiplier?.additionalVerifiedViews || 0;

  const totalBatchCents = baseTotal + extraReady;
  const verifiedReadyCents = baseReady + extraReady;
  const totalVerifiedViews = baseViews + extraViews;
  const totalRetainerCents = params.totalClientRetainerCents ?? 1_500_000;
  const avgClientEcpmCents =
    totalVerifiedViews > 0 ? Math.round((totalRetainerCents / totalVerifiedViews) * 1000) : 0;

  return {
    periodLabel: params.periodLabel,
    rulesApplied: rules,
    creatorCount: params.rosterScaleMultiplier?.totalCreators ?? results.length,
    burnerAccountCount: params.rosterScaleMultiplier?.totalBurnerAccounts ?? baseBurners,
    approvedVideoCount: params.rosterScaleMultiplier?.totalApprovedVideos ?? baseApprovedVideos,
    totalBatchCents,
    verifiedReadyCents,
    fraudHeldCents,
    taxHeldCents,
    cashProtectedCents: fraudHeldCents + taxHeldCents,
    totalVerifiedViews,
    avgClientEcpmCents,
    exceptions,
    creators: results,
  };
}
