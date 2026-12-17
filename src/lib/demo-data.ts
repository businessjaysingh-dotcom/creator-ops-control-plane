import type { ClientMarginRow, CreatorPayoutInput } from "./payout-engine";
import { evaluateVideoBriefCompliance, type VideoQaResult } from "./video-qa";

export interface DemoSubmissionClip {
  id: string;
  source?: "supabase" | "demo";
  creatorId: string;
  creatorHandle: string;
  socialHandle: string;
  clientName: string;
  briefRef: string;
  clipTitle: string;
  videoUrl?: string;
  airtableRecordId?: string | null;
  reviewNote?: string | null;
  durationLabel: string;
  durationSeconds: number;
  r2ObjectKey: string;
  videoSha256: string;
  isDuplicateHash?: boolean;
  duplicateMatchRef?: string;
  firstPassApprovalRate: number;
  flaggedTimestamp: string;
  flaggedSeconds: number;
  transcriptSnippet: string;
  qaStatus: "pending_qa" | "approved" | "revision_requested" | "rejected_duplicate";
  baseRateCents: number;
  streakText: string;
  w9Label: string;
  payoutRailLabel: string;
  qaResult: VideoQaResult;
}

export interface SparkCodeRadarItem {
  id: string;
  clientName: string;
  creatorHandle: string;
  clipTitle: string;
  sparkCode: string;
  activeSpendLabel: string;
  daysRemaining: number;
  expiresDateLabel: string;
  status: "expiring_soon" | "healthy" | "renewal_requested";
}

export interface SampleWatchlistItem {
  id: string;
  creatorHandle: string;
  clientName: string;
  itemType: "streak_missed" | "sample_unposted";
  daysElapsed: number;
  detail: string;
  nudged: boolean;
}

export interface IntegrationConnection {
  id: string;
  provider: "discord" | "airtable" | "viral_app" | "dots";
  name: string;
  role: string;
  status: "connected" | "warning" | "disconnected";
  scopeLabel: string;
  permissionLevel: "Read-only" | "Read + Write" | "Draft-only";
  lastEventLabel: string;
  healthNote: string;
  disconnectWarning: string;
}

export interface WebhookDeliveryLogItem {
  id: string;
  source?: "supabase" | "demo";
  submissionId?: string | null;
  provider: "discord" | "airtable" | "viral_app" | "dots";
  eventType: string;
  idempotencyKey: string;
  httpStatus: number;
  status: "delivered" | "failed" | "replayed";
  latencyMs: number;
  summary: string;
  timestampLabel: string;
  nextRetryLabel?: string;
}

export function buildInitialQaSubmissions(): DemoSubmissionClip[] {
  const rawClips = [
    {
      id: "clip-sofia-hook-b",
      creatorId: "cr-sofia",
      creatorHandle: "@sofia.ugc",
      socialHandle: "@sofia.macros",
      clientName: "Field Notes",
      briefRef: "Brief #FN-104",
      clipTitle: "Field Notes · Hook Variant B",
      durationLabel: "0:34",
      durationSeconds: 34,
      r2ObjectKey: "r2://cadence-raw/wk49/sofia_ca412_v2.mp4",
      videoSha256: "e8a14c9b22f0",
      firstPassApprovalRate: 91,
      flaggedTimestamp: "0:14",
      flaggedSeconds: 14,
      transcriptSnippet:
        "This app is clinically guaranteed to melt 10 lbs in two weeks if you scan every meal.",
      hookLandedSeconds: 1.4,
      appScreenVisibleSeconds: 2,
      audioClear: true,
      qaStatus: "pending_qa" as const,
      baseRateCents: 1000,
      streakText: "19 / 21 days ($300 unlock)",
      w9Label: "W-9 verified",
      payoutRailLabel: "Dots Instant (Friday)",
    },
    {
      id: "clip-tessa-morning",
      creatorId: "cr-tessa",
      creatorHandle: "@tessa.creates",
      socialHandle: "@tessa.glow2",
      clientName: "GlowTrack",
      briefRef: "Airtable Brief #GT-109",
      clipTitle: "GlowTrack · Morning Routine",
      durationLabel: "0:41",
      durationSeconds: 41,
      r2ObjectKey: "r2://cadence-raw/wk49/tessa_gt109_v1.mp4",
      videoSha256: "7b39f104ac19",
      firstPassApprovalRate: 74,
      flaggedTimestamp: "0:03",
      flaggedSeconds: 3,
      transcriptSnippet:
        "Good morning guys, today I want to slowly walk through my whole bathroom counter before showing the app.",
      hookLandedSeconds: 6.2,
      appScreenVisibleSeconds: 12,
      audioClear: true,
      qaStatus: "pending_qa" as const,
      baseRateCents: 1000,
      streakText: "14 / 21 days",
      w9Label: "W-9 verified",
      payoutRailLabel: "Wise Draft Batch",
    },
    {
      id: "clip-maya-dup",
      creatorId: "cr-maya",
      creatorHandle: "@maya.creates",
      socialHandle: "@maya.wellness",
      clientName: "Field Notes",
      briefRef: "Airtable Brief #CA-418",
      clipTitle: "Field Notes · Meal Prep Cut #04",
      durationLabel: "0:29",
      durationSeconds: 29,
      r2ObjectKey: "r2://cadence-raw/wk49/maya_ca418_reup.mp4",
      videoSha256: "99f2c01a88e4",
      isDuplicateHash: true,
      duplicateMatchRef: "Matches @maya.creates clip #CA-391 submitted 6 days ago (SHA-256 99f2c01a88e4)",
      firstPassApprovalRate: 62,
      flaggedTimestamp: "0:00",
      flaggedSeconds: 0,
      transcriptSnippet:
        "Here is how I scan every Sunday meal prep bowl in three seconds with Field Notes.",
      hookLandedSeconds: 1.5,
      appScreenVisibleSeconds: 2,
      audioClear: true,
      qaStatus: "pending_qa" as const,
      baseRateCents: 1000,
      streakText: "12 / 21 days",
      w9Label: "W-9 verified",
      payoutRailLabel: "Wise Draft Batch",
    },
    {
      id: "clip-marcus-19",
      creatorId: "cr-marcus",
      creatorHandle: "@marcus.clips",
      socialHandle: "@hydrate.marcus",
      clientName: "HydrateApp",
      briefRef: "Airtable Brief #HY-208",
      clipTitle: "HydrateApp · UGC #19",
      durationLabel: "0:28",
      durationSeconds: 28,
      r2ObjectKey: "r2://cadence-raw/wk49/marcus_hy208_v1.mp4",
      videoSha256: "31d0c884a120",
      firstPassApprovalRate: 96,
      flaggedTimestamp: "0:11",
      flaggedSeconds: 11,
      transcriptSnippet:
        "I set my daily hydration reminders inside HydrateApp and finally stopped crashing at 3pm.",
      hookLandedSeconds: 1.8,
      appScreenVisibleSeconds: 2,
      audioClear: true,
      qaStatus: "approved" as const,
      baseRateCents: 1000,
      streakText: "18 / 21 days",
      w9Label: "W-9 verified",
      payoutRailLabel: "Dots Instant (Friday)",
    },
    {
      id: "clip-kai-gym",
      creatorId: "cr-kai",
      creatorHandle: "@kai.tok",
      socialHandle: "@kai.macros4",
      clientName: "Field Notes",
      briefRef: "Airtable Brief #CA-415",
      clipTitle: "Field Notes · Gym POV #07",
      durationLabel: "0:22",
      durationSeconds: 22,
      r2ObjectKey: "r2://cadence-raw/wk49/kai_ca415_v1.mp4",
      videoSha256: "54bc11e90fa2",
      firstPassApprovalRate: 98,
      flaggedTimestamp: "0:10",
      flaggedSeconds: 10,
      transcriptSnippet:
        "Point your camera at your post-workout bowl and Field Notes logs protein and calories in two seconds.",
      hookLandedSeconds: 1.2,
      appScreenVisibleSeconds: 2,
      audioClear: true,
      qaStatus: "approved" as const,
      baseRateCents: 1000,
      streakText: "21 / 21 days ($300 unlocked)",
      w9Label: "W-8BEN valid (2028)",
      payoutRailLabel: "Dots Instant (Friday)",
    },
  ];

  return rawClips.map((c) => ({
    ...c,
    qaResult: evaluateVideoBriefCompliance({
      creatorHandle: c.creatorHandle,
      clientName: c.clientName,
      transcriptSnippet: c.transcriptSnippet,
      flaggedTimestamp: c.flaggedTimestamp,
      flaggedSeconds: c.flaggedSeconds,
      hookLandedSeconds: c.hookLandedSeconds,
      appScreenVisibleSeconds: c.appScreenVisibleSeconds,
      audioClear: c.audioClear,
    }),
  }));
}

export const INITIAL_SPARK_RADAR: SparkCodeRadarItem[] = [
  {
    id: "spk-1",
    clientName: "Field Notes",
    creatorHandle: "@sofia.ugc",
    clipTitle: "Field Notes · Macro Scanner POV #14",
    sparkCode: "#7419820411892301a4f",
    activeSpendLabel: "$1,450/day live TikTok spend",
    daysRemaining: 2,
    expiresDateLabel: "Dec 13, 2026",
    status: "expiring_soon",
  },
  {
    id: "spk-2",
    clientName: "HydrateApp",
    creatorHandle: "@marcus.clips",
    clipTitle: "HydrateApp · Desk Reset #19",
    sparkCode: "#882104992014518c2e",
    activeSpendLabel: "$820/day live TikTok spend",
    daysRemaining: 5,
    expiresDateLabel: "Dec 16, 2026",
    status: "expiring_soon",
  },
  {
    id: "spk-3",
    clientName: "Spendly",
    creatorHandle: "@nina.daily",
    clipTitle: "Spendly · Receipt Hack #08",
    sparkCode: "#501928374651920f11",
    activeSpendLabel: "$490/day live TikTok spend",
    daysRemaining: 6,
    expiresDateLabel: "Dec 17, 2026",
    status: "expiring_soon",
  },
  {
    id: "spk-4",
    clientName: "Field Notes",
    creatorHandle: "@kai.tok",
    clipTitle: "Field Notes · Gym POV #07",
    sparkCode: "#991230485710293d88",
    activeSpendLabel: "$1,120/day live TikTok spend",
    daysRemaining: 24,
    expiresDateLabel: "Jan 4, 2027",
    status: "healthy",
  },
];

export const INITIAL_SAMPLE_WATCHLIST: SampleWatchlistItem[] = [
  {
    id: "wl-1",
    creatorHandle: "@jordan.shop",
    clientName: "HydrateApp (TikTok Shop)",
    itemType: "sample_unposted",
    daysElapsed: 14,
    detail: "Sample kit delivered 14 days ago; 0 draft clips submitted in #submissions.",
    nudged: false,
  },
  {
    id: "wl-2",
    creatorHandle: "@elena.tok",
    clientName: "Field Notes (Daily Burner Fleet)",
    itemType: "streak_missed",
    daysElapsed: 2,
    detail: "Missed 2 consecutive daily posts on @elena.macros2 (3/day commitment).",
    nudged: false,
  },
  {
    id: "wl-3",
    creatorHandle: "@chris.ugc",
    clientName: "Spendly (TikTok Shop)",
    itemType: "sample_unposted",
    daysElapsed: 7,
    detail: "Day-7 sample check-in due (recovering silent sample creators boosts output 15-25%).",
    nudged: false,
  },
];

export const INITIAL_CONNECTIONS: IntegrationConnection[] = [
  {
    id: "conn-discord",
    provider: "discord",
    name: "Discord Gateway Bot + R2 Archive",
    role: "Listens to #submissions, archives videos to Cloudflare R2 ($0 egress) before 24h CDN expiry",
    status: "connected",
    scopeLabel: "#submissions · #payout-alerts",
    permissionLevel: "Read + Write",
    lastEventLabel: "2m ago",
    healthNote: "Persistent Gateway WebSocket healthy · R2 bucket cadence-raw-prod active",
    disconnectWarning: "Inbound clip QA and 1-click creator revision replies will stop immediately.",
  },
  {
    id: "conn-airtable",
    provider: "airtable",
    name: "Airtable Briefs & Roster",
    role: "Syncs campaign briefs, rate cards, and approved clip statuses via 1 base-wide webhook",
    status: "connected",
    scopeLabel: "Base: Apex Creator Ops (v2)",
    permissionLevel: "Read + Write",
    lastEventLabel: "11m ago",
    healthNote: "Auto-refresh cron healthy (next 5-day webhook renewal in 3d 14h)",
    disconnectWarning: "New campaign briefs and Airtable status write-backs will pause until reconnected.",
  },
  {
    id: "conn-viral",
    provider: "viral_app",
    name: "viral.app / Shortimize Adapter",
    role: "Appends 4-hour view/engagement snapshots and triggers exact Day-14 attribution locks",
    status: "connected",
    scopeLabel: "118 burner handles tracked · 8h cadence",
    permissionLevel: "Read-only",
    lastEventLabel: "18m ago",
    healthNote: "Signed webhooks verified · Shortimize fallback standby ready",
    disconnectWarning: "View milestone tracking and multi-signal bot velocity checks will stop updating.",
  },
  {
    id: "conn-dots",
    provider: "dots",
    name: "Dots Payouts + Wise Draft Rail",
    role: "Native W-9 / W-8BEN tax gating, 2026 1099-NEC e-filing, and idempotent Friday disbursements",
    status: "connected",
    scopeLabel: "Production Ledger · Human-approved batches only",
    permissionLevel: "Draft-only",
    lastEventLabel: "Yesterday 16:40",
    healthNote: "Svix HMAC verification active · Wise Business draft batch fallback enabled",
    disconnectWarning: "Friday payout disbursement will switch to manual CSV export only.",
  },
];

export const INITIAL_WEBHOOK_LOGS: WebhookDeliveryLogItem[] = [
  {
    id: "wh-101",
    provider: "discord",
    eventType: "submission.ingested_r2",
    idempotencyKey: "disc_13194820118",
    httpStatus: 200,
    status: "delivered",
    latencyMs: 142,
    summary: "Archived @sofia.ugc clip to r2://cadence-raw/wk49/sofia_ca412_v2.mp4 (SHA-256 verified)",
    timestampLabel: "10:01:14 EST",
  },
  {
    id: "wh-102",
    provider: "viral_app",
    eventType: "post.snapshot_recorded",
    idempotencyKey: "vapp_9928410023",
    httpStatus: 200,
    status: "delivered",
    latencyMs: 88,
    summary: "Flagged 2-signal anomaly on @maya.creates (+138k views in 4h, 0 shares) -> HOLD_FOR_AUDIT",
    timestampLabel: "09:44:02 EST",
  },
  {
    id: "wh-103",
    provider: "airtable",
    eventType: "webhook.auto_refreshed",
    idempotencyKey: "atbl_refresh_wk49",
    httpStatus: 200,
    status: "delivered",
    latencyMs: 215,
    summary: "Extended Airtable base webhook expiration by 7 days (prevents silent Day-7 expiry)",
    timestampLabel: "08:00:05 EST",
  },
  {
    id: "wh-104",
    provider: "dots",
    eventType: "payee.tax_form_pending",
    idempotencyKey: "svix_01JH92K8M4",
    httpStatus: 502,
    status: "failed",
    latencyMs: 1210,
    summary: "Temporary upstream timeout fetching W-9 status for @devon.ugc (safe to replay)",
    timestampLabel: "07:15:39 EST",
    nextRetryLabel: "Auto-retry in 12m (or replay now)",
  },
];

export const CLIENT_RETAINERS_DEMO = [
  {
    clientId: "cli-calai",
    clientName: "Field Notes",
    monthlyRetainerCents: 3_600_000, // $36,000/mo
    weeklyRetainerEquivalentCents: 900_000, // $9,000/wk
    additionalCommittedPayCents: 340_000,
    additionalVerifiedViews: 6_800_000,
    activeBurners: 44,
    warmingBurners: 8,
    shadowbannedBurners: 3,
  },
  {
    clientId: "cli-hydrate",
    clientName: "HydrateApp",
    monthlyRetainerCents: 1_800_000, // $18,000/mo
    weeklyRetainerEquivalentCents: 450_000, // $4,500/wk
    additionalCommittedPayCents: 185_000,
    additionalVerifiedViews: 2_950_000,
    activeBurners: 26,
    warmingBurners: 5,
    shadowbannedBurners: 1,
  },
  {
    clientId: "cli-spendly",
    clientName: "Spendly",
    monthlyRetainerCents: 1_400_000, // $14,000/mo
    weeklyRetainerEquivalentCents: 350_000, // $3,500/wk
    additionalCommittedPayCents: 120_000,
    additionalVerifiedViews: 1_700_000,
    activeBurners: 22,
    warmingBurners: 7,
    shadowbannedBurners: 2,
  },
];

export function computeClientMargins(
  creators: ReturnType<typeof import("./payout-engine").runWeeklyPayoutAudit>["creators"]
): ClientMarginRow[] {
  return CLIENT_RETAINERS_DEMO.map((client) => {
    let directPay = 0;
    let directHeld = 0;
    let directViews = 0;

    for (const c of creators) {
      for (const v of c.videos) {
        if (v.clientName === client.clientName) {
          directPay += v.totalPayableCents;
          directHeld += v.heldCents;
          if (v.fraudStatus === "clean") directViews += v.views;
        }
      }
    }

    const committedCreatorPayCents = directPay + client.additionalCommittedPayCents;
    const verifiedViews = directViews + client.additionalVerifiedViews;
    const grossMarginPct =
      client.weeklyRetainerEquivalentCents > 0
        ? Math.round(
            ((client.weeklyRetainerEquivalentCents - committedCreatorPayCents) /
              client.weeklyRetainerEquivalentCents) *
              1000
          ) / 10
        : 0;
    const trueEcpmCents =
      verifiedViews > 0
        ? Math.round((client.weeklyRetainerEquivalentCents / verifiedViews) * 1000)
        : 0;

    return {
      clientId: client.clientId,
      clientName: client.clientName,
      monthlyRetainerCents: client.monthlyRetainerCents,
      weeklyRetainerEquivalentCents: client.weeklyRetainerEquivalentCents,
      committedCreatorPayCents,
      heldRiskCents: directHeld,
      grossMarginPct,
      verifiedViews,
      trueEcpmCents,
      activeBurners: client.activeBurners,
      warmingBurners: client.warmingBurners,
      shadowbannedBurners: client.shadowbannedBurners,
    };
  });
}

/**
 * Seeded Week 49 Agency Roster (accountant-exact integer-cent math, with burner farms grouped by legal payee).
 */
export const DEMO_CREATOR_ROSTER: CreatorPayoutInput[] = [
  {
    id: "cr-sofia",
    legalEntityName: "Sofia Alvarez LLC",
    handle: "@sofia.ugc",
    displayName: "Sofia Alvarez",
    taxFormType: "w9",
    w9Status: "verified",
    ytdPaidCents: 1_840_000,
    payoutRail: "dots",
    payoutLast4: "4812",
    streakDays: 19,
    streakTarget: 21,
    streakBonusCents: 30_000,
    baselineEngagementRate: 0.052,
    priorBatchBaseVideos: 17,
    socialAccounts: [
      { handle: "@sofia.ugc", platform: "tiktok", owner: "creator", healthStatus: "active" },
      {
        handle: "@sofia.macros",
        platform: "tiktok",
        owner: "agency_farm",
        healthStatus: "active",
        deviceTag: "iPhone-14-09",
      },
      {
        handle: "@cal.tips.sofia",
        platform: "instagram",
        owner: "agency_farm",
        healthStatus: "active",
        deviceTag: "iPhone-14-09",
      },
    ],
    videos: [
      {
        id: "sof-1",
        clipTitle: "Field Notes · Macro Scanner POV #14",
        clientName: "Field Notes",
        socialHandle: "@sofia.macros",
        videoSha256: "119a89f0be01",
        qaStatus: "approved",
        lockStatus: "locked_day_14",
        views: 148_200,
        views4hDelta: 22_400,
        likes: 7_410,
        comments: 312,
        shares: 290,
        baseRateCents: 1_000,
        overrideMilestoneCents: 50_000,
        milestoneLabel: "100k+ view milestone (Day-14 locked)",
      },
      {
        id: "sof-2",
        clipTitle: "Field Notes · Late Night Snack #11",
        clientName: "Field Notes",
        socialHandle: "@sofia.ugc",
        videoSha256: "dd9ebe41e902",
        qaStatus: "approved",
        lockStatus: "locked_day_14",
        views: 112_400,
        views4hDelta: 18_100,
        likes: 5_620,
        comments: 215,
        shares: 198,
        baseRateCents: 1_000,
        overrideMilestoneCents: 50_000,
        milestoneLabel: "100k+ view milestone (Day-14 locked)",
      },
      {
        id: "sof-3",
        clipTitle: "HydrateApp · Morning Desk #04",
        clientName: "HydrateApp",
        socialHandle: "@cal.tips.sofia",
        videoSha256: "aec266baaf03",
        qaStatus: "approved",
        lockStatus: "locked_day_14",
        views: 57_800,
        views4hDelta: 9_200,
        likes: 2_890,
        comments: 110,
        shares: 96,
        baseRateCents: 1_000,
        overrideMilestoneCents: 21_000,
        milestoneLabel: "50k+ view milestone (Day-14 locked)",
      },
      {
        id: "sof-4",
        clipTitle: "Field Notes · Weekly Base Clips (18 clips across 3 accounts)",
        clientName: "Field Notes",
        socialHandle: "@sofia.macros",
        videoSha256: "3970f9d24504",
        qaStatus: "approved",
        lockStatus: "locked_day_14",
        views: 42_600,
        views4hDelta: 4_800,
        likes: 2_140,
        comments: 84,
        shares: 61,
        baseRateCents: 18_000,
        overrideMilestoneCents: 0,
        milestoneLabel: "18 approved base clips ($10 each)",
      },
      {
        id: "sof-5",
        clipTitle: "Field Notes · Hook Variant B (Draft)",
        clientName: "Field Notes",
        socialHandle: "@sofia.macros",
        videoSha256: "e8a14c9b22f0",
        qaStatus: "revision_requested",
        lockStatus: "tracking",
        views: 0,
        likes: 0,
        comments: 0,
        shares: 0,
        baseRateCents: 1_000,
      },
    ],
  },
  {
    id: "cr-marcus",
    legalEntityName: "Marcus Vance Media",
    handle: "@marcus.clips",
    displayName: "Marcus Vance",
    taxFormType: "w9",
    w9Status: "verified",
    ytdPaidCents: 910_000,
    payoutRail: "dots",
    payoutLast4: "9031",
    streakDays: 18,
    streakTarget: 21,
    streakBonusCents: 30_000,
    baselineEngagementRate: 0.058,
    priorBatchBaseVideos: 16,
    socialAccounts: [
      { handle: "@marcus.clips", platform: "tiktok", owner: "creator", healthStatus: "active" },
      {
        handle: "@hydrate.marcus",
        platform: "tiktok",
        owner: "agency_farm",
        healthStatus: "active",
        deviceTag: "iPhone-15-03",
      },
    ],
    videos: [
      {
        id: "mar-1",
        clipTitle: "HydrateApp · Desk Reset #19",
        clientName: "HydrateApp",
        socialHandle: "@hydrate.marcus",
        videoSha256: "31d0c884a120",
        qaStatus: "approved",
        lockStatus: "locked_day_14",
        views: 194_200,
        views4hDelta: 31_000,
        likes: 10_920,
        comments: 510,
        shares: 420,
        baseRateCents: 18_000,
        overrideMilestoneCents: 75_000,
        milestoneLabel: "150k+ performance tier",
      },
    ],
  },
  {
    id: "cr-maya",
    legalEntityName: "Maya Brooks",
    handle: "@maya.creates",
    displayName: "Maya Brooks",
    taxFormType: "w9",
    w9Status: "verified",
    ytdPaidCents: 410_000,
    payoutRail: "wise",
    payoutLast4: "7720",
    streakDays: 12,
    streakTarget: 21,
    streakBonusCents: 30_000,
    baselineEngagementRate: 0.042,
    priorBatchBaseVideos: 11,
    socialAccounts: [
      { handle: "@maya.creates", platform: "tiktok", owner: "creator", healthStatus: "active" },
      {
        handle: "@maya.wellness",
        platform: "tiktok",
        owner: "agency_farm",
        healthStatus: "shadowbanned",
        deviceTag: "iPhone-13-11",
      },
    ],
    videos: [
      {
        id: "may-1",
        clipTitle: "Field Notes · Clip #88 (Multi-Signal Anomaly)",
        clientName: "Field Notes",
        socialHandle: "@maya.wellness",
        videoSha256: "77aa9012f011",
        qaStatus: "approved",
        lockStatus: "tracking",
        views: 142_000,
        views4hDelta: 138_400,
        likes: 57,
        comments: 0,
        shares: 0,
        baseRateCents: 12_000,
        overrideMilestoneCents: 85_000,
        milestoneLabel: "Suspected view spike bonus",
      },
    ],
  },
  {
    id: "cr-devon",
    legalEntityName: "Devon Morales",
    handle: "@devon.ugc",
    displayName: "Devon Morales",
    taxFormType: "none",
    w9Status: "missing",
    ytdPaidCents: 0,
    payoutRail: "dots",
    payoutLast4: "1104",
    streakDays: 14,
    streakTarget: 21,
    streakBonusCents: 30_000,
    baselineEngagementRate: 0.048,
    priorBatchBaseVideos: 13,
    socialAccounts: [
      { handle: "@devon.ugc", platform: "tiktok", owner: "creator", healthStatus: "active" },
    ],
    videos: [
      {
        id: "dev-1",
        clipTitle: "Spendly · Grocery Split (14 clips)",
        clientName: "Spendly",
        socialHandle: "@devon.ugc",
        videoSha256: "20b88f104e21",
        qaStatus: "approved",
        lockStatus: "locked_day_14",
        views: 96_800,
        views4hDelta: 12_600,
        likes: 4_310,
        comments: 195,
        shares: 140,
        baseRateCents: 14_000,
        overrideMilestoneCents: 50_000,
        milestoneLabel: "100k cumulative milestone",
      },
    ],
  },
  {
    id: "cr-kai",
    legalEntityName: "Kai Takahashi (W-8BEN · JP)",
    handle: "@kai.tok",
    displayName: "Kai Takahashi",
    taxFormType: "w8ben",
    w9Status: "verified",
    taxFormExpiresAt: "2028-12-31",
    ytdPaidCents: 2_310_000,
    payoutRail: "dots",
    payoutLast4: "6409",
    streakDays: 21,
    streakTarget: 21,
    streakBonusCents: 30_000,
    baselineEngagementRate: 0.071,
    priorBatchBaseVideos: 23,
    socialAccounts: [
      { handle: "@kai.tok", platform: "tiktok", owner: "creator", healthStatus: "active" },
      {
        handle: "@kai.macros4",
        platform: "tiktok",
        owner: "agency_farm",
        healthStatus: "active",
        deviceTag: "iPhone-15-08",
      },
      {
        handle: "@kai.lifts.app",
        platform: "tiktok",
        owner: "agency_farm",
        healthStatus: "active",
        deviceTag: "iPhone-15-08",
      },
      {
        handle: "@kai.protein.pov",
        platform: "instagram",
        owner: "agency_farm",
        healthStatus: "warming",
        deviceTag: "iPhone-15-12",
      },
    ],
    videos: [
      {
        id: "kai-1",
        clipTitle: "Field Notes · Gym POV Series (24 clips across 4 accounts)",
        clientName: "Field Notes",
        socialHandle: "@kai.macros4",
        videoSha256: "54bc11e90fa2",
        qaStatus: "approved",
        lockStatus: "locked_day_14",
        views: 482_900,
        views4hDelta: 48_000,
        likes: 31_400,
        comments: 1_820,
        shares: 1_540,
        baseRateCents: 24_000,
        overrideMilestoneCents: 150_000,
        milestoneLabel: "400k+ breakout milestone",
      },
    ],
  },
  {
    id: "cr-nina",
    legalEntityName: "Nina Patel",
    handle: "@nina.daily",
    displayName: "Nina Patel",
    taxFormType: "w9",
    w9Status: "verified",
    ytdPaidCents: 680_000,
    payoutRail: "wise",
    payoutLast4: "3390",
    streakDays: 15,
    streakTarget: 21,
    streakBonusCents: 30_000,
    baselineEngagementRate: 0.046,
    priorBatchBaseVideos: 14,
    socialAccounts: [
      { handle: "@nina.daily", platform: "tiktok", owner: "creator", healthStatus: "active" },
      {
        handle: "@nina.budget",
        platform: "tiktok",
        owner: "agency_farm",
        healthStatus: "active",
        deviceTag: "iPhone-14-02",
      },
    ],
    videos: [
      {
        id: "nin-1",
        clipTitle: "Spendly · Receipt Hack Series (15 clips)",
        clientName: "Spendly",
        socialHandle: "@nina.budget",
        videoSha256: "aa1290bc7741",
        qaStatus: "approved",
        lockStatus: "locked_day_14",
        views: 128_500,
        views4hDelta: 14_200,
        likes: 5_400,
        comments: 310,
        shares: 205,
        baseRateCents: 15_000,
        overrideMilestoneCents: 40_000,
        milestoneLabel: "100k+ campaign bonus",
      },
    ],
  },
];

export const ROSTER_SCALE_META = {
  totalCreators: 50,
  totalBurnerAccounts: 118,
  totalApprovedVideos: 412,
  additionalReadyCents: 827_000,
  additionalVerifiedViews: 11_450_000,
};
