import { z } from "zod";
import { reportMedia, verifyReportToken } from "@/lib/client-report";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { posterPreviewUrl, previewUrl } from "@/lib/r2";

const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const missing = () => new Response(null, { status: 404, headers });

export async function GET(request: Request, { params }: {
  params: Promise<{ token: string; clipId: string }>;
}) {
  const { token, clipId } = await params;
  const scope = verifyReportToken(token);
  if (!scope || !z.string().uuid().safeParse(clipId).success) return missing();
  try {
    const db = getSupabaseAdmin();
    if (!db) return missing();
    const poster = new URL(request.url).searchParams.get("poster") === "1";
    const uri = await reportMedia(db, scope, clipId, poster);
    if (!uri) return missing();
    const url = poster ? await posterPreviewUrl(scope.orgId, uri) : await previewUrl(scope.orgId, uri, 120);
    if (!url) return missing();
    return new Response(null, { status: 302, headers: { ...headers, Location: url } });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
