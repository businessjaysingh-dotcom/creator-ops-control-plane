import { z } from "zod";
import { workspace } from "./session";
import { snapshot, payoutCsv, recipients, type Line } from "./payout-close";

const ledgerSchema = z.array(
  z.object({
    creator_id: z.string().uuid(),
    submission_id: z.string().uuid().nullable(),
    entry_type: z.string(),
    amount_cents: z.number().int(),
    status: z.string(),
    creators: z
      .object({
        org_id: z.string(),
        w9_status: z.string(),
        email: z.string(),
        payout_rail: z.string(),
        display_name: z.string(),
      })
      .nullable(),
    video_submissions: z
      .object({
        org_id: z.string(),
        creator_id: z.string().nullable(),
        fraud_status: z.string(),
        qa_status: z.string(),
      })
      .nullable(),
  }),
);

// Match individual earnings, not just equal dollar totals. A hold disqualifies
// the whole payee for this close, including their otherwise payable base pay.
export function verifiedLines(orgId: string, lines: Line[], ledger: unknown, paid: boolean) {
  const parsed = ledgerSchema.safeParse(ledger);
  if (!parsed.success || lines.length !== parsed.data.length) return null;
  const key = (row: {
    creator_id: string;
    submission_id: string | null;
    entry_type: string;
  }) => [row.creator_id, row.submission_id, row.entry_type].join(":");
  const posted = new Map(parsed.data.map((row) => [key(row), row]));
  const blocked = new Set<string>();
  for (const line of lines) {
    const id = key(line);
    const row = posted.get(id);
    // A paid batch retains its approved snapshot. Only approved ledger rows transition.
    const expectedStatus = paid && line.status === "approved" ? "paid" : line.status;
    if (
      !row ||
      row.amount_cents !== line.amount_cents ||
      row.status !== expectedStatus
    )
      return null;
    posted.delete(id);
    const payee = row.creators;
    const video = row.video_submissions;
    if (
      line.status !== "approved" ||
      !payee ||
      payee.org_id !== orgId ||
      payee.w9_status !== "verified" ||
      payee.email !== line.email ||
      payee.display_name !== line.name ||
      payee.payout_rail !== line.rail ||
      (line.submission_id &&
        (!video ||
          video.org_id !== orgId ||
          video.creator_id !== line.creator_id ||
          video.qa_status !== "approved" ||
          !["clean", "cleared"].includes(video.fraud_status)))
    )
      blocked.add(line.creator_id);
  }
  return lines.filter(
    (l) => !blocked.has(l.creator_id) && ["wise", "dots"].includes(l.rail),
  );
}

export async function exportBatch(
  batchId: string | null,
  requestedRail: string | null,
) {
  const { db, orgId, user } = await workspace();
  const parsed = z
    .object({
      batch: z.string().uuid(),
      rail: z.enum(["wise", "dots"]).nullable(),
    })
    .safeParse({ batch: batchId, rail: requestedRail });
  if (!parsed.success) return new Response("Invalid export.", { status: 400 });
  const { batch, rail } = parsed.data;
  const { data } = await db
    .from("payout_batches")
    .select("status,posting_lines,ready_cents,held_cents,total_cents")
    .eq("org_id", orgId)
    .eq("owner_user_id", user.id)
    .eq("id", batch)
    .in("status", ["approved", "disbursed"])
    .single();
  if (!data)
    return new Response("Approved batch unavailable.", { status: 404 });
  const lines = snapshot.safeParse(data.posting_lines);
  if (!lines.success)
    return new Response("Missing approved snapshot.", { status: 409 });
  const {
    data: ledger,
    count,
    error,
  } = await db
    .from("ledger_entries")
    .select(
      "creator_id,submission_id,entry_type,amount_cents,status,creators(org_id,w9_status,email,payout_rail,display_name),video_submissions(org_id,creator_id,fraud_status,qa_status)",
      { count: "exact" },
    )
    .eq("org_id", orgId)
    .eq("owner_user_id", user.id)
    .eq("batch_id", batch);
  const ready = lines.data.reduce(
    (sum, l) => sum + (l.status === "approved" ? l.amount_cents : 0),
    0,
  );
  const total = lines.data.reduce((sum, l) => sum + l.amount_cents, 0);
  const eligible = verifiedLines(orgId, lines.data, ledger, data.status === "disbursed");
  if (
    error ||
    count !== ledger?.length ||
    !eligible ||
    ready !== data.ready_cents ||
    total !== data.total_cents ||
    total - ready !== data.held_cents
  )
    return new Response(
      "Ledger mismatch or incomplete query. Export blocked.",
      { status: 409 },
    );
  const rails = new Set(recipients(eligible).map((r) => r.rail));
  if (!rails.size || (rail && !rails.has(rail)))
    return new Response("No verified payees without holds for this export.", {
      status: 409,
    });
  const format =
    rail ??
    (rails.size === 2 ? "combined" : rails.has("wise") ? "wise" : "dots");
  try {
    return new Response(payoutCsv(batch, format, eligible), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition":
          'attachment; filename="cadence-' + format + "-" + batch + '.csv"',
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Invalid recipient fields.", { status: 409 });
  }
}
