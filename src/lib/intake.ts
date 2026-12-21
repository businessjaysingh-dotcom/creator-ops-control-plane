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

export function onboardPath(orgId: string) {
  if (!canSign()) return undefined;
  return "/onboard?agency=" + orgId + "." + signIntake("onboard:v1:" + orgId);
}

export function onboardOrgId(agency: unknown) {
  if (typeof agency !== "string" || agency.length !== 80) return;
  const [id, sig] = agency.split(".");
  if (!z.string().uuid().safeParse(id).success || sig?.length !== 43) return;
  return validSignature("onboard:v1:" + id, sig) ? id : undefined;
}

export function intakePath(orgId: string) {
  if (orgId === process.env.CADENCE_AGENCY_ORG_ID) return "/submit";
  if (!canSign()) return "/app?view=roster";
  return "/submit?agency=" + orgId + "." + signIntake("agency:" + orgId);
}

// Bind newly copied campaign links to the name, so dropping the prefill
// cannot turn a creator link into an agency-wide brief directory.
export function campaignAgency(orgId: string, name: string) {
  if (!canSign()) return undefined;
  return orgId + ".c." + signIntake("campaign:" + orgId + ":" + name.trim());
}

export function intakeOrgId(agency?: string, campaign?: string) {
  if (agency === undefined) return process.env.CADENCE_AGENCY_ORG_ID;
  const [id, sig, ...extra] = agency.split(".");
  if (sig === "c") {
    if (!campaign?.trim() || extra.length !== 1 || !z.string().uuid().safeParse(id).success) return;
    return validSignature("campaign:" + id + ":" + campaign.trim(), extra[0]) ? id : undefined;
  }
  return !extra.length &&
    z.string().uuid().safeParse(id).success &&
    sig &&
    validSignature("agency:" + id, sig)
    ? id
    : undefined;
}

export async function intakeContext(agency?: string, campaign?: string) {
  const orgId = intakeOrgId(agency, campaign);
  const supabase = getSupabaseAdmin();
  if (!supabase || !orgId) return null;
  const { data: org } = await supabase
    .from("organizations")
    .select("id,owner_user_id")
    .eq("id", orgId)
    .single();
  return org ? { org, supabase } : null;
}
