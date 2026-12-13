import { exportBatch } from "@/lib/payout-export";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ batchId: string }> },
) {
  const { batchId } = await params;
  return exportBatch(batchId, new URL(request.url).searchParams.get("rail"));
}
