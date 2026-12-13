import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { getSupabaseAdmin } from "./supabase-admin";

export function canSign() {
  return (process.env.CADENCE_INTAKE_SECRET?.length ?? 0) >= 32;
}

export function signIntake(value: string) {
  if (!canSign()) throw new Error("Intake signing unavailable");
  return createHmac("sha256", process.env.CADENCE_INTAKE_SECRET!)
    .update(value)
    .digest("base64url");
}

export function validSignature(value: string, signature: string) {
  if (!canSign()) return false;
  const supplied = Buffer.from(signature);
  const expected = Buffer.from(signIntake(value));
  return (
    supplied.length === expected.length && timingSafeEqual(supplied, expected)
  );
}

export function intakePath(orgId: string) {
  if (orgId === process.env.CADENCE_AGENCY_ORG_ID) return "/submit";
  if (!canSign()) return "/app?view=roster";
  return "/submit?agency=" + orgId + "." + signIntake("agency:" + orgId);
}

export function intakeOrgId(agency?: string) {
  if (agency === undefined) return process.env.CADENCE_AGENCY_ORG_ID;
  const [id, sig, ...extra] = agency.split(".");
  return !extra.length &&
    z.string().uuid().safeParse(id).success &&
    sig &&
    validSignature("agency:" + id, sig)
    ? id
    : undefined;
}

export async function intakeContext(agency?: string) {
  const orgId = intakeOrgId(agency);
  const supabase = getSupabaseAdmin();
  if (!supabase || !orgId) return null;
  const { data: org } = await supabase
    .from("organizations")
    .select("id,owner_user_id")
    .eq("id", orgId)
    .single();
  return org ? { org, supabase } : null;
}
