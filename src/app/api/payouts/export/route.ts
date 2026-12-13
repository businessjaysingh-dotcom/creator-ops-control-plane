import { z } from "zod";
import { workspace } from "@/lib/session";
import { snapshot, payoutCsv } from "@/lib/payout-close";

export async function GET(request: Request) {
  const { db, orgId, user } = await workspace();
  const query = new URL(request.url).searchParams;
  const parsed = z
    .object({ batch: z.string().uuid(), rail: z.enum(["wise", "dots"]) })
    .safeParse(Object.fromEntries(query));
  if (!parsed.success) return new Response("Invalid export.", { status: 400 });
  const { batch, rail } = parsed.data;
  const { data } = await db
    .from("payout_batches")
    .select("posting_lines,ready_cents")
    .eq("org_id", orgId)
    .eq("owner_user_id", user.id)
    .eq("id", batch)
    .eq("status", "approved")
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
    .select("creator_id,amount_cents", { count: "exact" })
    .eq("org_id", orgId)
    .eq("batch_id", batch)
    .eq("status", "approved");
  const totals = new Map<string, number>();
  for (const row of ledger ?? [])
    totals.set(
      row.creator_id,
      (totals.get(row.creator_id) ?? 0) + row.amount_cents,
    );
  let ready = 0;
  for (const l of lines.data)
    if (l.status === "approved") {
      totals.set(
        l.creator_id,
        (totals.get(l.creator_id) ?? 0) - l.amount_cents,
      );
      ready += l.amount_cents;
    }
  if (
    error ||
    count !== ledger?.length ||
    ready !== data.ready_cents ||
    [...totals.values()].some((v) => v !== 0)
  )
    return new Response(
      "Ledger mismatch or incomplete query. Export blocked.",
      { status: 409 },
    );
  try {
    return new Response(payoutCsv(batch, rail, lines.data), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition":
          'attachment; filename="cadence-' + rail + "-" + batch + '.csv"',
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("No eligible recipients or invalid recipient fields.", {
      status: 409,
    });
  }
}
