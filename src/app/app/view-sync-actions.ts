"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { workspace } from "@/lib/session";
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
