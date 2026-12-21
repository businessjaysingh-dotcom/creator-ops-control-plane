import { orgConnections } from "@/lib/org-connections";
import { deliverSlack, payoutMessage } from "@/lib/slack-delivery";
import { z } from "zod";
import { workspace } from "@/lib/session";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { weeklyAudit } from "@/lib/audit";
import { buildLines, fingerprint, week } from "@/lib/payout-close";

const confirmation = z
  .object({
    batchId: z.string().uuid(),
    digest: z.string().regex(/^[a-f0-9]{64}$/),
    confirmed: z.literal("yes"),
  })
  .strict();
const stale = () =>
  Response.json(
    {
      error:
        "Draft changed or approvals are incomplete. Refresh the draft and review it again.",
    },
    { status: 409 },
  );

export async function POST(request: Request) {
  const { db, orgId, user } = await workspace();
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return Response.json({ error: "JSON required." }, { status: 415 });
  const parsed = confirmation.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { error: "Confirm the reviewed batch first." },
      { status: 400 },
    );
  const { batchId, digest } = parsed.data;
  const { data: b } = await db
    .from("payout_batches")
    .select("status,period_label")
    .eq("org_id", orgId)
    .eq("owner_user_id", user.id)
    .eq("id", batchId)
    .single();
  if (!b)
    return Response.json({ error: "Batch unavailable." }, { status: 404 });
  if (b.status === "approved")
    return Response.json({ ok: true, result: "already_posted" });
  const monday = week.safeParse(b.period_label.replace(/^Week of /, ""));
  if (b.status !== "draft" || !monday.success) return stale();
  const audit = await weeklyAudit(monday.data, "settle").catch(() => null);
  if (
    !audit || audit.trackingIssue ||
    audit.unlinked ||
    audit.conflictingRates ||
    audit.summary.periodLabel !== b.period_label
  )
    return stale();
  let lines;
  try {
    lines = buildLines(audit.summary, audit.roster, audit.clips);
    if (fingerprint(lines) !== digest) return stale();
  } catch {
    return stale();
  }
  const admin = getSupabaseAdmin();
  if (!admin)
    return Response.json({ error: "Posting unavailable." }, { status: 503 });
  const { data, error } = await admin.rpc("cadence_post_batch", {
    p_org: orgId,
    p_owner: user.id,
    p_batch: batchId,
    p_period: b.period_label,
    p_lines: lines,
  });
  if (error?.code === "23505")
    return Response.json(
      { error: "A ledger item was already posted. No new entries were added." },
      { status: 409 },
    );
  if (error || !["posted", "already_posted"].includes(data)) return stale();
  // Notify only after the atomic RPC commits. An already-posted result
  // (including a concurrent approval) must never send a second message.
  let deliveryWarning: string | undefined;
  if (data === "posted") {
    try {
      const { slack } = await orgConnections();
      if (slack) {
        const delivery = await deliverSlack(slack, {
          eventType: "payout.approved", eventId: batchId,
          ...payoutMessage(b.period_label, lines),
        });
        if (delivery.status === "failed") deliveryWarning = "Batch approved. Retry Slack in Connections.";
      }
    } catch {
      deliveryWarning = "Batch approved. Check Slack before retrying because delivery could not be confirmed.";
    }
  }
  return Response.json({ ok: true, result: data, deliveryWarning });
}
