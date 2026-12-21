import { timingSafeEqual } from "node:crypto";
import { runViewSync } from "@/lib/view-sync/run";

export const dynamic = "force-dynamic";

async function sync(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return new Response(null, { status: 503 });
  const expected = Buffer.from("Bearer " + secret);
  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
    return new Response(null, { status: 401 });
  }

  try {
    const { counts } = await runViewSync();
    return Response.json(counts, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return new Response(null, { status: 503 });
  }
}

export { sync as GET, sync as POST };
