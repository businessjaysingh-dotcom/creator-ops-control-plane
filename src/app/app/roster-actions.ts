"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { creatorFields, missingTargetColumns, w9Change } from "@/lib/roster";
import { previewCreators, csvLimit } from "@/lib/creator-csv";
import { workspace } from "@/lib/session";

const cents = z
  .string()
  .regex(/^\d+$/, "Enter whole cents.")
  .transform(Number)
  .pipe(z.number().int().max(2147483647));
const id = z.string().uuid().optional();

const targetError = "Enter a whole number from 0 to 50 for the weekly clip target.";
const target = z.string().trim().regex(/^\d+$/, targetError)
  .transform(Number).pipe(z.number().int().min(0).max(50, targetError));
const blank = z.literal("").transform(() => null);

const schema = z.discriminatedUnion("kind", [
  creatorFields.extend({
    kind: z.literal("creator"), id, payout_rail: creatorFields.shape.payout_rail.optional(),
    default_campaign_id: blank.or(z.string().uuid()).optional(),
    weekly_clip_target: blank.or(target).optional(),
  }).strict(),
  z
    .object({
      kind: z.literal("campaign"),
      id,
      client_name: z.string().trim().min(1).max(120),
      monthly_retainer_cents: cents,
      base_rate_cents: cents,
      streak_bonus_cents: cents,
      weekly_clip_target: target.optional(),
    })
    .strict(),
]);

export async function saveRecord(
  _previous: { ok: boolean; message: string },
  form: FormData,
) {
  const { db, orgId, user } = await workspace();
  const fields = Object.fromEntries(
    [...form].filter(([key]) => !key.startsWith("$ACTION_")),
  );
  const parsed = schema.safeParse(fields);
  if (!parsed.success)
    return { ok: false, message: parsed.error.issues[0].message };
  if (parsed.data.kind === "creator" && parsed.data.default_campaign_id) {
    const { data, error } = await db.from("campaigns").select("id")
      .eq("org_id", orgId).eq("owner_user_id", user.id).eq("id", parsed.data.default_campaign_id).single();
    if (error || !data) return { ok: false, message: "Choose a campaign from this agency." };
  }
  const { kind, id, ...values } = parsed.data;
  const table = kind === "creator" ? "creators" : "campaigns";
  function write(record: Record<string, unknown>) {
    const query = id
      ? db.from(table).update(record).eq("org_id", orgId).eq("owner_user_id", user.id).eq("id", id)
      : db.from(table).insert({ ...record, org_id: orgId, owner_user_id: user.id });
    return query.select("id").single();
  }
  let result = await write(values);
  if (missingTargetColumns(result.error)) {
    const hasTarget = kind === "creator" ? values.weekly_clip_target != null : !!values.weekly_clip_target;
    if (hasTarget || ("default_campaign_id" in values && values.default_campaign_id)) {
      return { ok: false, message: "Weekly targets and campaign assignments aren’t available yet. No changes were saved." };
    }
    // Keep ordinary edits available before 010. Never silently discard a requested target.
    const legacy = { ...values };
    delete legacy.weekly_clip_target;
    if ("default_campaign_id" in legacy) delete legacy.default_campaign_id;
    result = await write(legacy);
  }
  const { data, error } = result;
  if (error || !data)
    return {
      ok: false,
      message:
        error?.code === "23505"
          ? "That handle is already in this agency."
          : "Could not save this record. Refresh and try again.",
    };
  revalidatePath("/app", "layout");
  revalidatePath("/portal");
  return {
    ok: true,
    saved: { ...values, id: data.id },
    message: id
      ? "Changes saved."
      : kind === "creator"
        ? "Creator added."
        : "Campaign added.",
  };
}

export async function toggleW9(input: unknown) {
  const { db, orgId, user } = await workspace();
  const change = w9Change.safeParse(input);
  if (!change.success) return { ok: false, message: "Invalid W-9 change." };
  const { id, previous, next } = change.data;
  const { data, error } = await db.from("creators").update({ w9_status: next })
    .eq("org_id", orgId).eq("owner_user_id", user.id).eq("id", id)
    .eq("w9_status", previous).select("id").single();
  if (error || !data) return { ok: false, message: "Could not confirm this change. Refresh the roster." };
  revalidatePath("/app");
  revalidatePath("/portal");
  const message = { verified: "W-9 verified.", missing: "W-9 marked missing.", pending: "W-9 pending review." };
  return { ok: true, message: message[next] };
}

export async function importCreators(csv: string) {
  const { db, orgId, user } = await workspace();
  const rows = previewCreators(csv);
  if (!rows.length || rows.length > csvLimit || rows.some(row => !row.creator || row.errors.length)) {
    return { ok: false, message: "Fix the highlighted rows before importing." };
  }
  const values = rows.map(row => ({ ...row.creator, org_id: orgId, owner_user_id: user.id }));
  const { data, error } = await db.from("creators").upsert(values, { onConflict: "org_id,handle" })
    .select("id,display_name,handle,email,w9_status,payout_rail");
  if (error) return { ok: false, message: "Import failed. Check your file and try again." };
  revalidatePath("/app", "layout");
  revalidatePath("/portal");
  return { ok: true, saved: data, message: `Imported ${values.length} creator${values.length === 1 ? "" : "s"}.` };
}
