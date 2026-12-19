import { intakeBody } from "@/lib/intake-body";
import { intakeLimit } from "@/lib/intake-limit";
import { z } from "zod";
import { intakeContext } from "@/lib/intake";
import { issueUpload, uploadsEnabled } from "@/lib/r2";
import { posterSize, videoSpec } from "@/lib/video-upload";

const requestSchema = videoSpec
  .extend({ posterSize: posterSize.optional(), clientName: z.string().max(120).optional(), agency: z.string().max(128).optional() })
  .strict();

export async function POST(request: Request) {
  const limited = await intakeLimit(request, "presign");
  if (limited) return limited;
  const body = await intakeBody(request, 1024);
  if ("error" in body) return body.error;
  const parsed = requestSchema.safeParse(body.data);
  if (!parsed.success)
    return Response.json(
      { error: "Choose an MP4, MOV or WebM file up to 250 MiB." },
      { status: 400 },
    );
  if (!uploadsEnabled())
    return Response.json(
      { error: "Uploads unavailable. Submit a link instead." },
      { status: 503 },
    );
  const context = await intakeContext(parsed.data.agency, parsed.data.clientName);
  if (!context)
    return Response.json(
      { error: "This intake link is unavailable." },
      { status: 403 },
    );
  try {
    return Response.json(await issueUpload(context.org.id, parsed.data), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json(
      { error: "Could not prepare upload." },
      { status: 503 },
    );
  }
}
