import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";
import { buildChaseQueue, chaseMessage, chaseState } from "../chase-queue";
import { recordChase } from "@/app/app/chase-actions";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("../session", () => ({ workspace: async () => ({ db: { rpc }, orgId: "org" }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const creator = { id: "c", handle: "@kai", display_name: "Kai", email: "", w9_status: "pending", tax_form_type: "w8bene" as const };
const live = { creatorId: "c", taxHeldCents: 500, fraudHeldCents: 1700, w9Status: "pending" as const, taxFormType: "w8bene" as const };
const line = { creator_id: "c", status: "missing_w9", amount_cents: 500 };
const draft = { org_id: "org", id: "draft", period_label: "now", draft: [line] };
const entry = { ...line, org_id: "org", batch_id: "old" };
const next = "2026-12-23T12:00:00Z";
const history = { creator_id: "c", org_id: "org", reason: "missing_w9" as const, attempt_count: 2,
  last_chased_at: "2026-12-21T12:00:00Z", next_chase_at: next };
const base = { orgId: "org", period: "now", roster: [creator], live: [], batches: [], ledger: [], history: [history] };

it("includes live, historical draft and posted holds without duplicating a saved estimate", () => {
  const rows = buildChaseQueue({ ...base, live: [live], batches: [draft], ledger: [entry] });
  expect(rows).toHaveLength(2);
  expect(rows.find(r => r.reason === "missing_w9")).toMatchObject({
    label: "W-8BEN-E not verified", cents: 1000, attempts: 2, email: null,
  });
  expect(rows.find(r => r.reason === "hold_for_audit")).toMatchObject({ label: "Views under review", cents: 1700 });
  expect(buildChaseQueue({ ...base, batches: [draft] })[0].cents).toBe(500);
  expect(buildChaseQueue({ ...base, ledger: [entry] })[0].cents).toBe(500);
  expect(buildChaseQueue({ ...base, batches: [draft], ledger: [{ ...entry, batch_id: draft.id }] })[0].cents).toBe(500);
  expect(buildChaseQueue({ ...base, batches: [{ ...draft, org_id: "other" }], ledger: [{ ...entry, org_id: "other" }] })).toEqual([]);
});

it("snoozes until exactly 48 hours, then sorts the third attempt first even while snoozed", () => {
  const due = Date.parse(next);
  const [item] = buildChaseQueue({ ...base, ledger: [entry] });
  expect(chaseState(item, due - 1)).toBe("Waiting");
  expect(chaseState(item, due)).toBe("Open");
  const rows = buildChaseQueue({ ...base, live: [live], history: [{ ...history, attempt_count: 3 }] });
  expect(rows[0].reason).toBe("missing_w9");
  expect(chaseState(rows[0], due - 1)).toBe("Escalated");
  expect(chaseState(rows[1], due - 1)).toBe("Open");
});

it("closes tax holds on verification, keeps audit holds until every source clears and reuses history", () => {
  const verified = { ...base, roster: [{ ...creator, w9_status: "verified" }], ledger: [entry], batches: [draft] };
  expect(buildChaseQueue(verified)).toEqual([]);
  const audit = { ...line, status: "hold_for_audit" };
  expect(buildChaseQueue({ ...verified, live: [live] })).toHaveLength(1);
  expect(buildChaseQueue({ ...verified, batches: [{ ...draft, draft: [audit] }] })).toHaveLength(1);
  expect(buildChaseQueue({ ...verified, ledger: [{ ...entry, ...audit }] })).toHaveLength(1);
  expect(buildChaseQueue({ ...verified, ledger: [{ ...entry, status: "approved" }] })).toEqual([]);
  expect(buildChaseQueue({ ...base, ledger: [entry] })[0].attempts).toBe(2);
});

it("drafts the right form and analytics request without sending or mutating payment data", () => {
  const rows = buildChaseQueue({ ...base, live: [live] });
  const messages = rows.map(row => chaseMessage(row, "Studio", "https://example.org")).join(" ");
  expect(messages).toContain("Hi Kai, your payout from Studio is on hold because your W-8BEN-E is not verified yet.");
  expect(messages).toContain("https://example.org/portal.");
  expect(messages).toContain("15-second screen recording");
  expect(messages).toContain("watch time + viewer geography");
  const client = readFileSync("src/app/app/_views/ChaseQueue.tsx", "utf8");
  const server = readFileSync("src/app/app/chase-actions.ts", "utf8");
  expect(client).toContain("mailto:");
  expect(client).toContain("navigator.clipboard.writeText");
  expect(client + server).not.toMatch(/\bfetch\(|sendMail|webhook|\.from\(/);
});

it("only records a validated action within the current workspace", async () => {
  const creatorId = randomUUID();
  rpc.mockResolvedValue({ error: null });
  expect(await recordChase({ creatorId: "bad", reason: "missing_w9", channel: "manual" })).toEqual({ ok: false });
  expect(rpc).not.toHaveBeenCalled();
  expect(await recordChase({ creatorId, reason: "missing_w9", channel: "copy" })).toEqual({ ok: true });
  expect(rpc).toHaveBeenCalledWith("cadence_record_chase", {
    p_org_id: "org", p_creator_id: creatorId, p_reason: "missing_w9", p_channel: "copy",
  });
});
