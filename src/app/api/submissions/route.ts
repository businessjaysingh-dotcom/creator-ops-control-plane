import { intakeBody } from "@/lib/intake-body";
import { intakeLimit } from "@/lib/intake-limit";
import { InvalidUpload } from "@/lib/r2";
import { workspace } from "@/lib/session";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  fetchLiveSubmissions,
  insertLiveSubmission,
} from "@/lib/submissions-store";
import { getIntegrationEnvStatus } from "@/lib/supabase-admin";

export const maxDuration = 60;

const CreateSubmissionSchema = z
  .object({
    creatorHandle: z.string().trim().min(2).max(80),
    socialHandle: z.string().trim().max(80).default(""),
    clientName: z.string().trim().min(2).max(120),
    briefRef: z.string().trim().max(120).default("Intake Form"),
    clipTitle: z.string().trim().min(2).max(160),
    videoUrl: z
      .string()
      .trim()
      .max(2048)
      .url()
      .regex(/^https:\/\//i)
      .refine((value) => {
        try {
          const url = new URL(value);
          return !url.username && !url.password && !/[\s\x00-\x1f]/.test(value);
        } catch {
          return false;
        }
      })
      .optional(),
    posterKey: z.string().min(1).max(128).optional(),
    receipt: z.string().min(1).max(1024).optional(),
    agency: z.string().max(128).optional(),
    durationSeconds: z
      .union([
        z.number(),
        z
          .string()
          .regex(/^\d{1,3}$/)
          .transform(Number),
      ])
      .pipe(z.number().int().min(3).max(600))
      .optional(),
    transcriptSnippet: z.string().trim().min(4).max(2000),
  })
  .strict()
  .refine(
    (data) =>
      !Object.values(data).some(
        (v) => typeof v === "string" && v.includes("\0"),
      ),
  )
  .refine(data => !data.posterKey || !!data.receipt)
  .refine((data) => Boolean(data.receipt) !== Boolean(data.videoUrl));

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
  const limited = await intakeLimit(req, "submit");
  if (limited) return limited;
  try {
    const body = await intakeBody(req, 16 * 1024);
    if ("error" in body) return body.error;
    const parsed = CreateSubmissionSchema.safeParse(body.data);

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
    if (err instanceof InvalidUpload)
      return NextResponse.json(
        { error: "Invalid or expired upload. Choose the video again." },
        { status: 400 },
      );
    return NextResponse.json(
      { error: "Could not verify or save the video. Please try again." },
      { status: 503 },
    );
  }
}
