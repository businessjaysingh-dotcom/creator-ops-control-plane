import { lockPayoutViews } from "@/app/app/view-sync-actions";
import { lockFailure } from "@/lib/payout-lock";
import { weekStart } from "@/lib/roster";
import { workspace } from "@/lib/session";
import { weeklyAudit } from "@/lib/audit";
import { buildLines, lineTotals, week } from "@/lib/payout-close";
import { z } from "zod";

export async function POST(req: Request) {
  const { db, orgId, user } = await workspace();
  const parsed = z
    .object({ refresh: z.string().uuid().optional(), monday: week.optional() })
    .strict()
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return Response.json({ error: "Invalid draft request." }, { status: 400 });
  const { refresh, monday = weekStart(new Date()).toISOString().slice(0, 10) } = parsed.data;
  // Reject stale or foreign draft requests before freezing any view counts.
  const existing = await db.from("payout_batches").select("id,status")
    .eq("org_id", orgId).eq("owner_user_id", user.id).eq("period_label", "Week of " + monday).maybeSingle();
  if (existing.error || (refresh ? existing.data?.id !== refresh || existing.data.status !== "draft" : existing.data)) {
    return Response.json({ error: "Check the saved batch for this week before retrying." }, { status: 409 });
  }
  const locked = await lockPayoutViews({ monday });
  if (!locked.ok) return Response.json({ error: locked.message }, { status: 409 });

  // Re-read the winning snapshot, including after a concurrent save or retry.
  const audit = await weeklyAudit(monday, "settle").catch(() => null);
  if (!audit || audit.trackingIssue) {
    return Response.json({ error: audit?.trackingIssue ?? lockFailure }, { status: 409 });
  }
  const { summary, conflictingRates, unlinked, roster, clips } = audit;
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
  const values = { ...lineTotals(lines), posting_lines: lines };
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
