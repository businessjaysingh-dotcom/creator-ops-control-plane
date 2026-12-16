import { z } from "zod";

export const creatorFields = z.object({
  handle: z.string().trim().regex(/^@?[^@\s]{1,79}$/, "Enter a handle without spaces.")
    .transform(h => "@" + h.replace(/^@/, "").toLowerCase()),
  display_name: z.string().trim().min(1, "Enter a display name.").max(120),
  email: z.string().trim().email("Enter a valid email.").max(254).toLowerCase(),
  payout_rail: z.enum(["wise", "dots", "paypal", "trolley"]),
  w9_status: z.enum(["missing", "pending", "verified"]),
});

export type Creator = z.infer<typeof creatorFields> & {
  id: string;
  weekly_clip_target?: number | null;
  default_campaign_id?: string | null;
};
export type Campaign = {
  id: string; client_name: string; monthly_retainer_cents: number;
  base_rate_cents: number; streak_bonus_cents: number;
  weekly_clip_target?: number;
};

// Postgres reports missing columns on reads, PostgREST can report a schema cache miss on writes.
export function missingTargetColumns(error: unknown) {
  return !!error && typeof error === "object" && "code" in error &&
    (error.code === "42703" || error.code === "PGRST204");
}
export const w9Change = z.object({
  id: z.string().uuid(),
  previous: creatorFields.shape.w9_status,
  next: creatorFields.shape.w9_status,
}).strict().refine(({ previous, next }) =>
  // A verified W-9 can return to pending when the operator undoes verification.
  previous === "verified" ? next !== "verified" : next === "verified"
);

export function dollars(cents: number) {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export function rosterRows(
  creators: Creator[],
  clips: { creator_id: string | null; qa_status: string }[],
  ledger: { creator_id: string; status: string; amount_cents: number }[],
) {
  const rows = creators.map(creator => ({
    ...creator, approved: 0, pending: 0, unpaid: 0, held: 0,
    portal: creatorFields.shape.email.safeParse(creator.email).success,
  }));
  const byId = new Map(rows.map(row => [row.id, row]));
  for (const clip of clips) {
    const row = byId.get(clip.creator_id ?? "");
    if (!row) continue;
    if (clip.qa_status === "approved") row.approved++;
    if (clip.qa_status === "pending_qa") row.pending++;
  }
  for (const entry of ledger) {
    const row = byId.get(entry.creator_id);
    if (!row || entry.status === "paid") continue;
    row.unpaid += entry.amount_cents;
    if (entry.status === "missing_w9" || entry.status === "hold_for_audit") row.held += entry.amount_cents;
  }
  return rows;
}

export type RosterRow = ReturnType<typeof rosterRows>[number];
