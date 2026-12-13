import { workspace } from "@/lib/session";
import { weeklyAudit } from "@/lib/audit";
import { buildLines, week } from "@/lib/payout-close";
import { z } from "zod";

export async function POST(req: Request) {
  const { db, orgId, user } = await workspace();
  const parsed = z
    .object({ refresh: z.string().uuid().optional(), monday: week.optional() })
    .strict()
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return Response.json({ error: "Invalid draft request." }, { status: 400 });
  const { refresh, monday } = parsed.data;
  const { summary, conflictingRates, unlinked, roster, clips } =
    await weeklyAudit(monday);
  if (
    conflictingRates ||
    unlinked ||
    !summary.creatorCount ||
    !summary.totalBatchCents
  )
    return Response.json(
      {
        error:
          "Link all approvals and resolve campaign rates before saving a nonzero draft.",
      },
      { status: 409 },
    );
  let lines;
  try {
    lines = buildLines(summary, roster, clips);
  } catch {
    return Response.json(
      { error: "Check creator emails, assignments and totals." },
      { status: 409 },
    );
  }
  const values = {
    total_cents: summary.totalBatchCents,
    ready_cents: summary.verifiedReadyCents,
    held_cents: summary.fraudHeldCents + summary.taxHeldCents,
    posting_lines: lines,
  };
  const table = db.from("payout_batches");
  const query = refresh
    ? table
        .update(values)
        .eq("id", refresh)
        .eq("org_id", orgId)
        .eq("owner_user_id", user.id)
        .eq("status", "draft")
        .eq("period_label", summary.periodLabel)
    : table.insert({
        ...values,
        org_id: orgId,
        owner_user_id: user.id,
        period_label: summary.periodLabel,
      });
  const { error } = await query.select("id").single();
  if (error)
    return Response.json(
      {
        error:
          error.code === "23505"
            ? "A batch already exists for this week."
            : "Could not save draft. Refresh or check migration 004.",
      },
      { status: 409 },
    );
  return Response.json({ ok: true });
}
