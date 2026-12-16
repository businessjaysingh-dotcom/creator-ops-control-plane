import { z } from "zod";
import { workspace } from "@/lib/session";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

const confirmation = z.object({
  batchId: z.string().uuid(),
  confirmed: z.literal(true),
}).strict();

export async function POST(request: Request) {
  const { orgId, user } = await workspace();
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return Response.json({ error: "JSON required." }, { status: 415 });
  const parsed = confirmation.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json({ error: "Confirm payment for this batch first." }, { status: 400 });

  const admin = getSupabaseAdmin();
  if (!admin)
    return Response.json({ error: "Payment recording is unavailable. Try again later." }, { status: 503 });
  const { data, error } = await admin.rpc("cadence_mark_batch_paid", {
    p_batch: parsed.data.batchId,
    p_org: orgId,
    p_owner: user.id,
  });
  if (error?.code === "P0002")
    return Response.json({ error: "Batch unavailable." }, { status: 404 });
  if (error?.code === "P0001")
    return Response.json({ error: "Approve the draft before marking it as paid." }, { status: 409 });
  if (error || (data !== "paid" && data !== "already_paid"))
    return Response.json({ error: "Could not confirm payment status. Refresh before retrying." }, { status: 503 });
  return Response.json({ status: "paid", alreadyPaid: data === "already_paid" });
}
