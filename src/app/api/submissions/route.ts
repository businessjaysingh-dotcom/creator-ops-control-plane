import { workspace } from "@/lib/session";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  fetchLiveSubmissions,
  insertLiveSubmission,
} from "@/lib/submissions-store";
import { getIntegrationEnvStatus } from "@/lib/supabase-admin";

const CreateSubmissionSchema = z.object({
  creatorHandle: z.string().trim().min(2).max(80),
  socialHandle: z.string().trim().max(80).default(""),
  clientName: z.string().trim().min(2).max(120),
  briefRef: z.string().trim().max(120).default("Intake Form"),
  clipTitle: z.string().trim().min(2).max(160),
  videoUrl: z
    .string()
    .trim()
    .url()
    .regex(/^https:\/\//i),
  durationSeconds: z.coerce.number().int().min(3).max(600).default(30),
  transcriptSnippet: z.string().trim().min(4).max(2000),
});

export async function GET() {
  await workspace();
  const env = getIntegrationEnvStatus();
  const { connected, clips, error } = await fetchLiveSubmissions();
  return NextResponse.json({
    ok: !error,
    supabaseConfigured: env.supabaseConfigured,

    connected,
    count: clips.length,
    submissions: clips,
    error,
  });
}

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = CreateSubmissionSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please check the submission fields.",
          details: parsed.error.flatten(),
        },
        { status: 400 },
      );
    }

    const result = await insertLiveSubmission(parsed.data);
    if (!result.ok || !result.submission) {
      const env = getIntegrationEnvStatus();
      return NextResponse.json(
        {
          error: result.error || "Failed to save submission.",
          supabaseConfigured: env.supabaseConfigured,
        },
        {
          status:
            result.error === "This clip was already submitted."
              ? 409
              : env.supabaseConfigured
                ? 500
                : 503,
        },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        duplicateDetected: Boolean(result.duplicateDetected),
        submission: {
          id: result.submission.id,
          clipTitle: result.submission.clipTitle,
          qaResult: result.submission.qaResult,
        },
      },
      { status: 201 },
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unexpected error creating submission",
      },
      { status: 500 },
    );
  }
}
