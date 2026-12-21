import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { onboardCreator } from "@/app/onboard/actions";
import { campaignAgency, intakeOrgId, intakePath, onboardOrgId, onboardPath, signIntake } from "../intake";
import { intakeLimit } from "../intake-limit";

const { from, rpc, headers } = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), headers: vi.fn() }));
vi.mock("../supabase-admin", () => ({ getSupabaseAdmin: () => ({ from, rpc }) }));
vi.mock("next/headers", () => ({ headers }));

const org = randomUUID(), owner = randomUUID();
const token = () => onboardPath(org)!.split("=")[1];
const fields = { handle: " Kai ", display_name: " Kai Lee ", email: "KAI@example.org", payout_rail: "wise", tax_form_type: "w9" };
const thanks = { ok: true, message: "Thanks, your agency will review your details." };
const creator = vi.fn(), payee = vi.fn(), remove = vi.fn();
const filter = vi.fn();
let minute = 0;
beforeEach(() => {
  vi.stubEnv("CADENCE_INTAKE_SECRET", randomUUID());
  vi.stubEnv("VERCEL", "1");
  vi.spyOn(Date, "now").mockReturnValue(++minute * 60000);
  headers.mockReturnValue(new Headers({ "x-vercel-forwarded-for": "192.0.2.9" }));
  rpc.mockResolvedValue({ data: 0 });
  creator.mockResolvedValue({ error: null });
  payee.mockResolvedValue({ error: null });
  const query = { eq: filter, single: async () => ({ data: { owner_user_id: owner } }) };
  filter.mockReturnValue(query);
  remove.mockReturnValue(query);
  from.mockImplementation(table => ({
    organizations: { select: () => query },
    creators: { insert: creator, delete: remove },
    legal_payees: { insert: payee },
  })[table as string]);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

it("binds the token to the onboarding purpose and the exact agency", () => {
  const other = randomUUID();
  const signed = token();
  expect(onboardOrgId(signed)).toBe(org);
  expect(intakeOrgId(signed)).toBeUndefined();
  for (const bad of [undefined, [signed], signed + ".", signed.replace(org, other),
    signed.slice(0, -1) + (signed.endsWith("a") ? "b" : "a"),
    org + "." + signIntake("agency:" + org), intakePath(org).split("=")[1], campaignAgency(org, "Launch"),
    "bad." + signIntake("onboard:v1:bad")]) expect(onboardOrgId(bad)).toBeUndefined();
  vi.stubEnv("CADENCE_INTAKE_SECRET", randomUUID());
  expect(onboardOrgId(signed)).toBeUndefined();
  vi.stubEnv("CADENCE_INTAKE_SECRET", "");
  expect(onboardPath(org)).toBeUndefined();
});

it.each(["w9", "w8ben", "w8bene"])("inserts a pending creator and matching pending %s payee", async tax_form_type => {
  expect(await onboardCreator(token(), { ...fields, tax_form_type })).toEqual(thanks);
  expect(filter).toHaveBeenCalledWith("id", org);
  const id = creator.mock.calls[0][0].id;
  expect(id).toBeTruthy();
  expect(creator).toHaveBeenCalledWith({ id, org_id: org, owner_user_id: owner, handle: "@kai",
    display_name: "Kai Lee", email: "kai@example.org", payout_rail: "wise", w9_status: "pending" });
  expect(payee).toHaveBeenCalledWith({ id, org_id: org, primary_handle: "@kai", legal_name: "Kai Lee",
    tax_form_type, tax_form_status: "pending", payout_rail: "wise" });
});

it("uses an optional legal name and omits unsupported PayPal on the payee", async () => {
  expect(await onboardCreator(token(), { ...fields, payout_rail: "paypal", legal_name: " Kai LLC " })).toEqual(thanks);
  expect(payee.mock.calls[0][0].legal_name).toBe("Kai LLC");
  expect(payee.mock.calls[0][0]).not.toHaveProperty("payout_rail");
});

it("never overwrites a duplicate or reveals whether the handle exists", async () => {
  creator.mockResolvedValueOnce({ error: { code: "23505" } });
  expect(await onboardCreator(token(), fields)).toEqual(thanks);
  expect(payee).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();
});

it("only deletes this request's pending creator when the payee insert fails", async () => {
  payee.mockResolvedValueOnce({ error: { code: "23505" } });
  expect((await onboardCreator(token(), fields)).ok).toBe(false);
  expect(remove).toHaveBeenCalledOnce();
  expect(filter.mock.calls.slice(1)).toEqual([["org_id", org], ["id", creator.mock.calls[0][0].id],
    ["owner_user_id", owner], ["w9_status", "pending"]]);
});

it("rejects injections and oversized fields, silently ignores traps and never trusts a submit token", async () => {
  for (const extra of [{ org_id: randomUUID() }, { display_name: "foo\0" }, { legal_name: " ".repeat(4097) },
    { w9_status: "verified" }, { tax_form_type: "none" }])
    expect((await onboardCreator(token(), { ...fields, ...extra })).ok).toBe(false);
  expect(await onboardCreator(token(), { ...fields, website: "bot" })).toEqual(thanks);
  expect((await onboardCreator(intakePath(org).split("=")[1], fields)).ok).toBe(false);
  headers.mockReturnValue(new Headers({ "content-length": "8193" }));
  expect((await onboardCreator(token(), fields)).ok).toBe(false);
  expect(from).not.toHaveBeenCalled();
});

it("blocks the ninth request with 429 before any writes and hashes the bucket", async () => {
  for (let i = 0; i < 8; i++) expect(await intakeLimit({ headers: headers() }, "onboard")).toBeNull();
  expect(rpc).toHaveBeenCalledWith("cadence_limit_intake", { p_limit: 8, p_bucket: expect.stringMatching(/^[a-f0-9]{64}$/) });
  expect((await intakeLimit({ headers: headers() }, "onboard"))?.status).toBe(429);
  expect(await onboardCreator(token(), fields)).toEqual({ ok: false, message: "Too many attempts. Try again in 60 seconds." });
  expect(from).not.toHaveBeenCalled();
});
