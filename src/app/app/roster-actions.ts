"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { creatorFields, w9Change } from "@/lib/roster";
import { previewCreators, csvLimit } from "@/lib/creator-csv";
import { workspace } from "@/lib/session";

const cents = z
  .string()
  .regex(/^\d+$/, "Enter whole cents.")
  .transform(Number)
  .pipe(z.number().int().max(2147483647));
const id = z.string().uuid().optional();

const schema = z.discriminatedUnion("kind", [
  creatorFields.extend({
    kind: z.literal("creator"), id, payout_rail: creatorFields.shape.payout_rail.optional(),
  }).strict(),
  z
    .object({
      kind: z.literal("campaign"),
      id,
      client_name: z.string().trim().min(1).max(120),
      monthly_retainer_cents: cents,
      base_rate_cents: cents,
      streak_bonus_cents: cents,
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
  const { kind, id, ...values } = parsed.data;
  const table = kind === "creator" ? "creators" : "campaigns";
  const query = id
    ? db
        .from(table)
        .update(values)
        .eq("org_id", orgId)
        .eq("owner_user_id", user.id)
        .eq("id", id)
    : db
        .from(table)
        .insert({ ...values, org_id: orgId, owner_user_id: user.id });
  const { data, error } = await query.select("id").single();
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
