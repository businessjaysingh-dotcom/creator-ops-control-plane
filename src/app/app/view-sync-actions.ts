"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { workspace } from "@/lib/session";
import { weeklyAudit } from "@/lib/audit";
import { week } from "@/lib/payout-close";
import { freezePayoutViews, lockFailure } from "@/lib/payout-lock";
import { runViewSync } from "@/lib/view-sync/run";

const refreshInput = z.object({ livePostId: z.string().uuid() }).strict();

export async function refreshPostViews(input: { livePostId: string }) {
  const { orgId } = await workspace();
  const parsed = refreshInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Invalid post." };

  try {
    const { counts, message } = await runViewSync({ orgId, livePostId: parsed.data.livePostId });
    const ok = counts.synced + counts.unavailable > 0;
    if (ok) revalidatePath("/app", "layout");
    return { ok, message };
  } catch {
    return { ok: false, message: "Couldn’t refresh views. Try again later." };
  }
}

export async function lockPayoutViews(input: { monday: string }) {
  const { db, orgId } = await workspace();
  const parsed = z.object({ monday: week }).strict().safeParse(input);
  if (!parsed.success) return { ok: false, message: "Choose a valid approval week." };
  try {
    const audit = await weeklyAudit(parsed.data.monday);
    if (audit.trackingIssue) return { ok: false, message: audit.trackingIssue };
    if (audit.unlinked || audit.conflictingRates || !audit.summary.totalBatchCents) {
      return { ok: false, message: "Link all approvals and resolve campaign rates before saving a nonzero draft." };
    }
    await freezePayoutViews(db, orgId, audit.lockCandidates);
    return { ok: true };
  } catch {
    return { ok: false, message: lockFailure };
  }
}
