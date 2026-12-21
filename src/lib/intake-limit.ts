import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { getSupabaseAdmin } from "./supabase-admin";

const local = new Map<string, number>();
let minute = -1;
export async function intakeLimit(
  request: Pick<Request, "headers">,
  route: "presign" | "submit" | "onboard",
) {
  const now = Math.floor(Date.now() / 1000);
  const win = Math.floor(now / 60);
  if (win !== minute) {
    minute = win;
    local.clear();
  }
  // On Vercel this header is set by the trusted edge. Do not trust arbitrary forwarded chains.
  const raw =
    process.env.VERCEL === "1"
      ? request.headers.get("x-vercel-forwarded-for")?.trim()
      : undefined;
  const ip = raw && isIP(raw) ? raw : "unknown";
  const key = createHash("sha256")
    .update(route + ":" + ip)
    .digest("hex");
  const limit = { presign: 10, submit: 20, onboard: 8 }[route];
  const count = (local.get(key) ?? 0) + 1;
  if (local.size < 25000 || local.has(key)) local.set(key, count);
  const blocked = (seconds: number) =>
    Response.json(
      { error: "Too many attempts. Try again in " + seconds + " seconds." },
      {
        status: 429,
        headers: {
          "Retry-After": String(seconds),
          "Cache-Control": "no-store",
        },
      },
    );
  if (count > limit) return blocked(60 - (now % 60));
  try {
    const db = getSupabaseAdmin();
    if (db) {
      const { data, error } = await db.rpc("cadence_limit_intake", {
        p_bucket: key,
        p_limit: limit,
      });
      if (!error && typeof data === "number" && data > 0) return blocked(data);
    }
  } catch {
    // The per-instance guard remains active during a database outage or rollout.
  }
  return null;
}
