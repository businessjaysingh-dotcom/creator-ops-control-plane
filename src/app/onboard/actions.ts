"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { z } from "zod";
import { onboardOrgId } from "@/lib/intake";
import { intakeLimit } from "@/lib/intake-limit";
import { creatorFields } from "@/lib/roster";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { taxFormTypes } from "@/lib/tax-forms";

const profile = creatorFields.omit({ w9_status: true }).extend({
  legal_name: z.string().trim().max(120).optional(),
  tax_form_type: taxFormTypes,
  website: z.string().optional(),
}).strict();

const thanks = { ok: true, message: "Thanks, your agency will review your details." };
const retry = { ok: false, message: "We couldn’t save your details. Please try again." };
const invalid = { ok: false, message: "Check your profile details and try again." };

export async function onboardCreator(agency: unknown, input: unknown) {
  const orgId = onboardOrgId(agency);
  if (!orgId) return { ok: false, message: "This onboarding link is invalid. Ask your agency for a new link." };

  const requestHeaders = await headers();
  if (Number(requestHeaders.get("content-length")) > 8192 || !input || typeof input !== "object") return invalid;
  if ("website" in input && input.website) return thanks;
  const blocked = await intakeLimit({ headers: requestHeaders }, "onboard");
  if (blocked) return { ok: false, message: (await blocked.json()).error as string };

  // Also bound decoded values on chunked requests without Content-Length.
  let bytes = 0;
  for (const [key, value] of Object.entries(input)) {
    if (typeof value !== "string" || value.includes("\0")) return invalid;
    bytes += Buffer.byteLength(key) + Buffer.byteLength(value);
    if (bytes > 4096) return invalid;
  }
  const parsed = profile.safeParse(input);
  if (!parsed.success) return invalid;
  const { handle, display_name, legal_name, email, tax_form_type, payout_rail } = parsed.data;
  const db = getSupabaseAdmin();
  if (!db) return retry;

  try {
    const { data: org } = await db.from("organizations").select("owner_user_id").eq("id", orgId).single();
    if (!org?.owner_user_id) return retry;

    const id = randomUUID();
    const { error } = await db.from("creators").insert({
      id, org_id: orgId, owner_user_id: org.owner_user_id,
      handle, display_name, email, payout_rail, w9_status: "pending",
    });
    if (error) return error.code === "23505" ? thanks : retry;

    const payee = await db.from("legal_payees").insert({
      id, org_id: orgId, legal_name: legal_name || display_name, primary_handle: handle,
      tax_form_type, tax_form_status: "pending",
      ...(payout_rail === "paypal" ? {} : { payout_rail }),
    });
    if (!payee.error) return thanks;

    // Never remove an existing creator or undo an agency review.
    await db.from("creators").delete().eq("org_id", orgId).eq("id", id)
      .eq("owner_user_id", org.owner_user_id).eq("w9_status", "pending");
    return retry;
  } catch {
    return retry;
  }
}
