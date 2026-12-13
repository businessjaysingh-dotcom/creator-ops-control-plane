import { workspace } from "@/lib/session";
import { weeklyAudit } from "@/lib/audit";

export async function POST() {
  const { db, orgId, user } = await workspace();
  const { summary, conflictingRates, unlinked } = await weeklyAudit();
  if (conflictingRates)
    return Response.json(
      { error: "Resolve conflicting campaign streak rates first." },
      { status: 409 },
    );
  if (unlinked || !summary.creatorCount)
    return Response.json(
      { error: "Link approved clips to creators and campaigns first." },
      { status: 409 },
    );
  const { error } = await db.from("payout_batches").insert({
    org_id: orgId,
    owner_user_id: user.id,
    period_label: summary.periodLabel,
    total_cents: summary.totalBatchCents,
    ready_cents: summary.verifiedReadyCents,
    held_cents: summary.fraudHeldCents + summary.taxHeldCents,
  });
  if (error)
    return Response.json(
      {
        error:
          error.code === "23505"
            ? "A batch already exists for this week."
            : "Cannot save the draft.",
      },
      { status: 409 },
    );
  return Response.json({ ok: true, summary });
}
