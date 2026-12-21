import { payoutEvidence } from "./payout-lock";
import { payeeForms } from "./payee-forms";
import { workspace } from "./session";
import { runWeeklyPayoutAudit, type CreatorPayoutInput } from "./payout-engine";

export async function weeklyAudit(monday?: string, mode: "preview" | "settle" = "preview") {
  const { db, orgId } = await workspace();
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  if (monday) start.setTime(Date.parse(monday + "T00:00:00Z"));
  const end = new Date(start.getTime() + 7 * 86400000);
  const periodLabel = "Week of " + start.toISOString().slice(0, 10);
  const [roster, campaigns, videos, forms] = await Promise.all([
    db.from("creators").select("*", { count: "exact" }).eq("org_id", orgId),
    db.from("campaigns").select("*", { count: "exact" }).eq("org_id", orgId),
    db
      .from("video_submissions")
      .select("*", { count: "exact" })
      .eq("org_id", orgId)
      .eq("qa_status", "approved")
      .gte("reviewed_at", start.toISOString())
      .lt("reviewed_at", end.toISOString()),
    payeeForms({ db, orgId }),
  ]);
  for (const result of [roster, campaigns, videos]) {
    if (result.error || result.count !== result.data.length)
      throw new Error("Incomplete audit data.");
  }
  const linked = videos.data!.filter(
    (v) =>
      roster.data!.some((c) => c.id === v.creator_id) &&
      campaigns.data!.some((c) => c.id === v.campaign_id),
  );
  const evidence = await payoutEvidence(db, orgId, linked, mode === "settle");
  let conflictingRates = false;
  const creators: CreatorPayoutInput[] = roster.data!.flatMap((c) => {
    const clips = linked.filter((v) => v.creator_id === c.id);
    if (!clips.length) return [];
    const campaign = campaigns.data!.find(
      (a) => a.id === clips[0].campaign_id,
    )!;
    if (
      c.streak_days >= c.streak_target &&
      clips.some(
        (v) =>
          campaigns.data!.find((a) => a.id === v.campaign_id)
            ?.streak_bonus_cents !== campaign.streak_bonus_cents,
      )
    )
      conflictingRates = true;
    return [
      {
        id: c.id,
        handle: c.handle,
        displayName: c.display_name,
        w9Status: c.w9_status,
        taxFormType: forms.type(c),
        payoutRail: c.payout_rail,
        payoutLast4: c.payout_last4,
        streakDays: c.streak_days,
        streakTarget: c.streak_target,
        streakBonusCents: campaign.streak_bonus_cents,
        baselineEngagementRate: c.baseline_engagement_rate,
        videos: clips.map((v) => {
          const client = campaigns.data!.find((a) => a.id === v.campaign_id)!;
          const estimate = evidence.estimates.get(v.id);
          const metrics = estimate?.sample ?? v;
          return {
            id: v.id,
            clipTitle: v.clip_title,
            clientName: client.client_name,
            qaStatus: v.qa_status,
            views: metrics.views,
            likes: metrics.likes,
            comments: metrics.comments,
            shares: metrics.shares,
            videoSha256: v.video_sha256,
            baseRateCents: client.base_rate_cents,
            // Never show legacy milestones for a rule whose evidence is missing.
            ...(evidence.pending.has(v.id) && { overrideMilestoneCents: 0, milestoneLabel: "Waiting for views" }),
            ...(estimate && {
              views4hDelta: estimate.sample.views_4h_delta,
              overrideMilestoneCents: estimate.detail.milestone_cents + estimate.detail.cpm_cents,
              milestoneLabel: "Performance pay",
              lockStatus: estimate.detail.unavailable ? "missing_or_privated" as const
                : estimate.locked ? "locked" as const : "tracking" as const,
              performanceHoldReason: estimate.detail.unavailable
                ? "Post unavailable. Verify the last recorded views before paying the performance bonus." : undefined,
            }),
          };
        }),
      },
    ];
  });
  const summary = runWeeklyPayoutAudit({
    periodLabel,
    creators,
    totalClientRetainerCents: 0,
  });
  return {
    orgId,
    approvals: videos.data!.map(({ id, video_sha256 }) => ({ id, video_sha256 })),
    summary,
    roster: roster.data!,
    clips: linked.map(clip => ({ ...clip, performance: evidence.estimates.get(clip.id)?.detail })),
    lockCandidates: evidence.candidates,
    trackingIssue: evidence.issue,
    conflictingRates,
    unlinked: videos.data!.length - linked.length,
  };
}
