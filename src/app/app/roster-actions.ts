"use server";

import { briefFields, briefSchema } from "@/lib/brief";
import { campaignAgency } from "@/lib/intake";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { taxFormName } from "@/lib/tax-forms";
import { payeeForms, savePayeeForms } from "@/lib/payee-forms";
import { creatorFields, missingTargetColumns, w9Change } from "@/lib/roster";
import { previewCreators, csvLimit } from "@/lib/creator-csv";
import { workspace } from "@/lib/session";

const cents = z
  .string()
  .regex(/^\d+$/, "Enter whole cents.")
  .transform(Number)
  .pipe(z.number().int().max(2147483647));
const id = z.string().uuid().optional();

const formError = { ok: false, saved: undefined, message: "Could not finish saving tax forms. Refresh and check the affected creators before retrying." };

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
      brief_rules_json: briefSchema.optional(),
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
  const context = await workspace();
  const { db, orgId, user } = context;
  const fields = Object.fromEntries(
    [...form].filter(([key]) => !key.startsWith("$ACTION_")),
  );
  if (fields.kind === "campaign" && briefFields.some(([key]) => form.has(key))) {
    const brief = Object.fromEntries(briefFields.map(([key]) => [key, fields[key]]));
    for (const [key] of briefFields) delete fields[key];
    Object.assign(fields, { brief_rules_json: brief });
  }
  const parsed = schema.safeParse(fields);
  if (!parsed.success)
    return { ok: false, message: parsed.error.issues[0].message };
  if (parsed.data.kind === "creator" && parsed.data.default_campaign_id) {
    const { data, error } = await db.from("campaigns").select("id")
      .eq("org_id", orgId).eq("owner_user_id", user.id).eq("id", parsed.data.default_campaign_id).single();
    if (error || !data) return { ok: false, message: "Choose a campaign from this agency." };
  }
  const { kind, id, ...values } = parsed.data;
  const creator = parsed.data.kind === "creator" ? parsed.data : null;
  const forms = creator ? await payeeForms(context) : null;
  let previousHandle: string | undefined;
  let alreadyVerified = false;
  if (creator && id && forms) {
    const current = await db.from("creators").select("handle,w9_status").eq("org_id", orgId)
      .eq("owner_user_id", user.id).eq("id", id).single();
    if (current.error || !current.data) return { ok: false, message: "Refresh the roster and try again." };
    previousHandle = current.data.handle;
    alreadyVerified = current.data.w9_status === "verified" &&
      (!creator.tax_form_type || creator.tax_form_type === forms.type({ id, handle: current.data.handle }));
  }
  if ("tax_form_type" in values) delete values.tax_form_type;
  if ("w9_status" in values && values.w9_status === "verified" && !alreadyVerified) values.w9_status = "missing";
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
  if (creator && forms) {
    const tax_form_type = creator.tax_form_type ?? forms.type({ id: data.id, handle: previousHandle ?? creator.handle });
    const saved = await savePayeeForms(context, forms, [{ ...creator, id: data.id, previousHandle, tax_form_type, alreadyVerified }]);
    if (!saved) return formError;
    Object.assign(values, { tax_form_type, w9_status: creator.w9_status });
  }
  revalidatePath("/app", "layout");
  revalidatePath("/portal");
  return {
    ok: true,
    saved: { ...values, id: data.id, ...("client_name" in values
      ? { agencyToken: campaignAgency(orgId, values.client_name) } : {}) },
    message: id
      ? "Changes saved."
      : kind === "creator"
        ? "Creator added."
        : "Campaign added.",
  };
}

export async function toggleW9(input: unknown) {
  const context = await workspace();
  const { db, orgId, user } = context;
  const change = w9Change.safeParse(input);
  if (!change.success) return { ok: false, message: "Invalid tax form change." };
  const { id, previous, next, previousForm, nextForm } = change.data;
  const stale = { ok: false, message: "Could not confirm this change. Refresh the roster." };
  const forms = await payeeForms(context);
  const current = await db.from("creators").select("id,handle,display_name")
    .eq("org_id", orgId).eq("owner_user_id", user.id).eq("id", id).eq("w9_status", previous).single();
  if (current.error || !current.data || forms.type(current.data) !== previousForm) return stale;
  const { data, error } = await db.from("creators").update({ w9_status: next === "verified" ? "missing" : next })
    .eq("org_id", orgId).eq("owner_user_id", user.id).eq("id", id)
    .eq("w9_status", previous).select("id").single();
  if (error || !data) return stale;
  if (!await savePayeeForms(context, forms, [{ ...current.data, tax_form_type: nextForm, w9_status: next }])) return formError;
  revalidatePath("/app", "layout");
  revalidatePath("/portal");
  const message = { verified: "verified", missing: "marked missing", pending: "pending review" };
  return { ok: true, message: `${taxFormName(nextForm)} ${message[next]}.` };
}

export async function importCreators(csv: string) {
  const context = await workspace();
  const { db, orgId, user } = context;
  const rows = previewCreators(csv);
  if (!rows.length || rows.length > csvLimit || rows.some(row => !row.creator || row.errors.length)) {
    return { ok: false, message: "Fix the highlighted rows before importing." };
  }
  const forms = await payeeForms(context);
  const requested = new Map(rows.map(row => [row.creator!.handle, row.creator!]));
  const values = rows.map(row => {
    const { handle, display_name, email, payout_rail, w9_status } = row.creator!;
    return { handle, display_name, email, payout_rail, w9_status: w9_status === "verified" ? "missing" : w9_status,
      org_id: orgId, owner_user_id: user.id };
  });
  const { data, error } = await db.from("creators").upsert(values, { onConflict: "org_id,handle" })
    .select("id,handle");
  if (error || !data || data.length !== rows.length) return { ok: false, message: "Import failed. Check your file and try again." };
  const saved = data.map(({ id, handle }) => ({ ...requested.get(handle)!, id }));
  if (!await savePayeeForms(context, forms, saved)) return formError;
  revalidatePath("/app", "layout");
  revalidatePath("/portal");
  return { ok: true, saved, message: `Imported ${values.length} creator${values.length === 1 ? "" : "s"}.` };
}
