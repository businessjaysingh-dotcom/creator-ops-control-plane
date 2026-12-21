"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { workspace } from "@/lib/session";

const chase = z.object({
  creatorId: z.string().uuid(),
  reason: z.enum(["missing_w9", "hold_for_audit"]),
  channel: z.enum(["copy", "email", "manual"]),
}).strict();

export async function recordChase(input: z.infer<typeof chase>) {
  const { db, orgId } = await workspace();
  const parsed = chase.safeParse(input);
  if (!parsed.success) return { ok: false };
  const { creatorId, reason, channel } = parsed.data;
  const { error } = await db.rpc("cadence_record_chase", {
    p_org_id: orgId, p_creator_id: creatorId, p_reason: reason, p_channel: channel,
  });
  if (error) return { ok: false };
  revalidatePath("/app");
  return { ok: true };
}
