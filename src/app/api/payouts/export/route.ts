import { exportBatch } from "@/lib/payout-export";

// Existing saved links must enforce exactly the same eligibility checks.
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  return exportBatch(query.get("batch"), query.get("rail"));
}
