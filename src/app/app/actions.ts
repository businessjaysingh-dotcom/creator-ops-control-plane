"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { session, workspace } from "@/lib/session";
import { z } from "zod";

export async function signOut() {
  const { db } = await session();
  const { error } = await db.auth.signOut({ scope: "local" });
  if (error) throw new Error("Sign-out failed.");
  redirect("/login");
}

export async function assignClip(form: FormData) {
  const { db, orgId } = await workspace();
  const uuid = z.string().uuid();
  const creator_id = uuid.parse(form.get("creator"));
  const campaign_id = uuid.parse(form.get("campaign"));
  for (const [table, id] of [
    ["creators", creator_id],
    ["campaigns", campaign_id],
  ]) {
    await db
      .from(table)
      .select("id")
      .eq("org_id", orgId)
      .eq("id", id)
      .single()
      .throwOnError();
  }
  await db
    .from("video_submissions")
    .update({ creator_id, campaign_id })
    .eq("org_id", orgId)
    .eq("id", uuid.parse(form.get("clip")))
    .select("id")
    .single()
    .throwOnError();
  revalidatePath("/app");
}

export async function updateCampaign(form: FormData) {
  const { db, orgId } = await workspace();
  const cents = z.coerce.number().int().nonnegative().max(2147483647);
  await db
    .from("campaigns")
    .update({
      monthly_retainer_cents: cents.parse(form.get("retainer")),
      base_rate_cents: cents.parse(form.get("base")),
      streak_bonus_cents: cents.parse(form.get("bonus")),
    })
    .eq("org_id", orgId)
    .eq("id", z.string().uuid().parse(form.get("id")))
    .select("id")
    .single()
    .throwOnError();
  revalidatePath("/app");
}

export async function renewSpark(form: FormData) {
  const { db, orgId } = await workspace();
  await db
    .from("live_posts")
    .update({
      spark_code: z.string().trim().min(1).parse(form.get("code")),
      spark_expires_at:
        z.string().date().parse(form.get("expiry")) + "T00:00:00Z",
    })
    .eq("org_id", orgId)
    .eq("id", z.string().uuid().parse(form.get("id")))
    .select("id")
    .single()
    .throwOnError();
  revalidatePath("/app");
}
