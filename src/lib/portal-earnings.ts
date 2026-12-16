export function portalEarnings(entries: { status: string; amount: number }[]) {
  let pendingTotal = 0, paidTotal = 0, heldTotal = 0;
  for (const entry of entries) {
    if (entry.status === "paid") paidTotal += entry.amount;
    else if (entry.status === "approved" || entry.status === "ready") pendingTotal += entry.amount;
    else heldTotal += entry.amount;
  }
  return { pendingTotal, paidTotal, heldTotal };
}
