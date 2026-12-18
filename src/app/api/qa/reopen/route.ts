import { revalidatePath } from "next/cache";
import { z } from "zod";
import { workspace } from "@/lib/session";
import { batchedSubmissionIds, pendingCount } from "@/lib/submissions-store";
import { batchLockMessage } from "@/lib/qa-queue";

const reviewed = ["approved", "revision_requested", "rejected_duplicate"] as const;
const schema = z.object({
  clipId: z.string().uuid(),
  expectedStatus: z.enum(reviewed),
  expectedReviewedAt: z.string().datetime({ offset: true }).optional(),
  restoreStatus: z.enum(["pending_qa", ...reviewed]).default("pending_qa"),
  restoreNote: z.string().max(1200).nullable().default(null),
}).strict();

const failure = (error: string, status: number) => Response.json({ error }, { status });
const changed = () => failure("This review changed. Refresh and check the clip.", 409);
const unavailable = () => failure("Could not confirm the review. Refresh and try again.", 503);

export async function POST(request: Request) {
  const { db, orgId } = await workspace();
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("Check the clip and review status.", 400);
  const { clipId, expectedStatus, expectedReviewedAt, restoreStatus, restoreNote } = parsed.data;
  try {
    const { data: clip, error } = await db.from("video_submissions")
      .select("qa_status,reviewed_at").eq("org_id", orgId).eq("id", clipId).maybeSingle();
    if (error) return unavailable();
    if (!clip) return failure("Clip not found.", 404);
    if ((await batchedSubmissionIds(db, orgId, clipId)).has(clipId)) return failure(batchLockMessage, 409);
    if (clip.qa_status !== expectedStatus) return changed();

    // Guard the write as well as the read. Keep the stored review time for reviewed states.
    const update = db.from("video_submissions").update({
      qa_status: restoreStatus,
      review_note: restoreNote,
      ...(restoreStatus === "pending_qa" ? { reviewed_at: null }
        : restoreStatus === expectedStatus ? { reviewed_at: new Date().toISOString() } : {}),
    }).eq("org_id", orgId).eq("id", clipId).eq("qa_status", expectedStatus);
    const version = expectedReviewedAt ?? clip.reviewed_at;
    if (version) update.eq("reviewed_at", version);
    const saved = await update.select("id").maybeSingle();
    if (saved.error) return unavailable();
    if (!saved.data) return changed();
    revalidatePath("/app", "layout");
    const [count, deliveries] = await Promise.all([
      pendingCount({ db, orgId }),
      clip.reviewed_at ? db.from("webhook_deliveries").select("id", { count: "exact", head: true })
        .eq("org_id", orgId).eq("submission_id", clipId).gte("created_at", clip.reviewed_at) : null,
    ]);
    return Response.json({ ok: true, clipId, qaStatus: restoreStatus, reviewNote: restoreNote,
      pendingCount: count, alreadyDelivered: (deliveries?.count ?? 0) > 0 });
  } catch {
    return unavailable();
  }
}
