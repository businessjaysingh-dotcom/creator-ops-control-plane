import { workspace } from "@/lib/session";
import { previewUrl } from "@/lib/r2";
import { isUuid } from "@/lib/submissions-store";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { db, orgId } = await workspace();
  const { id } = await params;
  if (!isUuid(id)) return new Response(null, { status: 404 });
  const { data } = await db
    .from("video_submissions")
    .select("video_url")
    .eq("org_id", orgId)
    .eq("id", id)
    .single();
  if (!data) return new Response(null, { status: 404 });
  try {
    const url = await previewUrl(orgId, data.video_url);
    if (!url) return new Response(null, { status: 404 });
    return new Response(null, {
      status: 302,
      headers: {
        Location: url,
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch {
    return new Response("Video storage unavailable.", { status: 503 });
  }
}
