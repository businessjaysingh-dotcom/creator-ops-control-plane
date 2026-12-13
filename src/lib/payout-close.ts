import { createHash } from "node:crypto";
import { z } from "zod";
import type { WeeklyAuditSummary } from "./payout-engine";

export const lineSchema = z
  .object({
    creator_id: z.string().uuid(),
    submission_id: z.string().uuid().nullable(),
    campaign_id: z.string().uuid().nullable(),
    entry_type: z.enum(["base_video", "view_milestone", "streak_bonus"]),
    amount_cents: z.number().int().positive().max(2147483647),
    status: z.enum(["approved", "missing_w9", "hold_for_audit"]),
    name: z.string().trim().min(1),
    email: z.string().email(),
    rail: z.enum(["wise", "dots", "paypal", "trolley"]),
  })
  .strict();
export type Line = z.infer<typeof lineSchema>;
export const snapshot = z.array(lineSchema).nonempty();
export const week = z
  .string()
  .date()
  .refine(
    (d) =>
      new Date(d + "T00:00:00Z").getUTCDay() === 1 &&
      d <= new Date().toISOString().slice(0, 10),
  );

export function buildLines(
  summary: WeeklyAuditSummary,
  roster: { id: string; email: string }[],
  clips: { id: string; campaign_id: string }[],
) {
  const lines: Line[] = [];
  for (const c of summary.creators) {
    function add(
      type: Line["entry_type"],
      amount: number,
      submission: string | null,
      hold = false,
    ) {
      if (amount === 0) return;
      lines.push(
        lineSchema.parse({
          creator_id: c.creatorId,
          submission_id: submission,
          campaign_id: submission
            ? clips.find((v) => v.id === submission)?.campaign_id
            : null,
          entry_type: type,
          amount_cents: amount,
          status: hold
            ? "hold_for_audit"
            : c.taxHeldCents > 0
              ? "missing_w9"
              : "approved",
          name: c.displayName,
          email: roster.find((r) => r.id === c.creatorId)?.email,
          rail: c.payoutRail,
        }),
      );
    }
    for (const v of c.videos) {
      if (v.qaStatus !== "approved") continue;
      add("base_video", v.baseCents, v.videoId);
      add(
        "view_milestone",
        v.milestoneCents,
        v.videoId,
        v.fraudStatus === "hold_for_audit",
      );
    }
    add("streak_bonus", c.streakBonusCents, null);
  }
  const gross = lines.reduce((sum, l) => sum + l.amount_cents, 0);
  const ready = lines.reduce(
    (sum, l) => sum + (l.status === "approved" ? l.amount_cents : 0),
    0,
  );
  if (
    gross !== summary.totalBatchCents ||
    ready !== summary.verifiedReadyCents ||
    gross - ready !== summary.taxHeldCents + summary.fraudHeldCents
  )
    throw new Error("Earnings do not reconcile.");
  // A frozen approval must still be exportable after the roster changes.
  for (const r of recipients(lines)) {
    if (r.ready && (r.rail === "wise" || r.rail === "dots")) {
      cell(r.email);
      if (r.rail === "wise") cell(r.name);
    }
  }
  return lines.sort((a, b) => key(a).localeCompare(key(b)));
}

function key(l: Line) {
  return [l.creator_id, l.submission_id, l.entry_type].join(":");
}
function sha(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
export function fingerprint(lines: Line[]) {
  // Reparse to normalize JSONB property order, preserving the reviewed array.
  return sha(JSON.stringify(snapshot.parse(lines)));
}

export function recipients(lines: Line[]) {
  const totals = new Map<
    string,
    {
      id: string;
      name: string;
      email: string;
      rail: string;
      ready: number;
      held: number;
    }
  >();
  for (const l of lines) {
    const r = totals.get(l.creator_id) ?? {
      id: l.creator_id,
      name: l.name,
      email: l.email,
      rail: l.rail,
      ready: 0,
      held: 0,
    };
    if (l.status === "approved") r.ready += l.amount_cents;
    else r.held += l.amount_cents;
    totals.set(r.id, r);
  }
  return [...totals.values()];
}

function cell(value: string) {
  // Reject unsafe cells rather than changing recipient names or addresses.
  if (/^[\s\uFEFF]*[=+@-]|[\u0000-\u001f]/u.test(value))
    throw new Error("Unsafe recipient field");
  return /[",]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value;
}

export function payoutCsv(
  batch: string,
  rail: "wise" | "dots" | "combined",
  lines: Line[],
) {
  const rows = recipients(lines).filter(
    (r) =>
      (rail === "combined"
        ? ["wise", "dots"].includes(r.rail)
        : r.rail === rail) &&
      r.ready > 0 &&
      r.held === 0,
  );
  if (!rows.length) throw new Error("No eligible recipients");
  const header =
    rail === "wise"
      ? [
          "name",
          "recipientEmail",
          "paymentReference",
          "amountCurrency",
          "amount",
          "sourceCurrency",
          "targetCurrency",
        ]
      : rail === "dots"
        ? ["email", "amount", "currency", "idempotency_key"]
        : ["provider", "name", "email", "amount", "currency", "reference"];
  const body = rows.map((r) => {
    const cents = r.ready;
    const amount =
      Math.floor(cents / 100) + "." + String(cents % 100).padStart(2, "0");
    const ref = sha([batch, r.rail, r.id].join(":"));
    if (rail === "combined")
      return [
        r.rail,
        r.name,
        r.email,
        amount,
        "USD",
        r.rail === "wise" ? "CO" + ref.slice(0, 16) : ref,
      ];
    return rail === "wise"
      ? [
          r.name,
          r.email,
          "CO" + ref.slice(0, 16),
          "target",
          amount,
          "USD",
          "USD",
        ]
      : [r.email, amount, "USD", ref];
  });
  return (
    [header, ...body].map((row) => row.map(cell).join(",")).join("\r\n") +
    "\r\n"
  );
}
