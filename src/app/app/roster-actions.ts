"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { workspace } from "@/lib/session";

const cents = z
  .string()
  .regex(/^\d+$/, "Enter whole cents.")
  .transform(Number)
  .pipe(z.number().int().max(2147483647));
const id = z.string().uuid().optional();

const schema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("creator"),
      id,
      handle: z
        .string()
        .trim()
        .regex(/^@?[^@\s]{1,79}$/, "Enter a handle without spaces.")
        .transform((h) => "@" + h.replace(/^@/, "").toLowerCase()),
      display_name: z.string().trim().min(1).max(120),
      email: z.string().trim().email().max(254).toLowerCase(),
      payout_rail: z.enum(["wise", "dots", "paypal", "trolley"]).optional(),
      w9_status: z.enum(["missing", "pending", "verified"]),
    })
    .strict(),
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
  revalidatePath("/app");
  revalidatePath("/portal");
  return {
    ok: true,
    message: id
      ? "Changes saved."
      : kind === "creator"
        ? "Creator added."
        : "Campaign added.",
  };
}
