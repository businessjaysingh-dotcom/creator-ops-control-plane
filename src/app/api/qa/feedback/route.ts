import { feedbackHint, validFeedback } from "@/lib/qa-queue";
import { qaMessage } from "@/lib/slack-delivery";
import { workspace } from "@/lib/session";
import { orgConnections } from "@/lib/org-connections";
import { revalidatePath } from "next/cache";
import { deliverAfterUndo, type DeliveryJob } from "@/lib/qa-delivery";
import { after, NextResponse } from "next/server";
import { z } from "zod";
import type { AirtableSubmissionPayload } from "@/lib/integrations";
import { computeLedgerIdempotencyKey } from "@/lib/payout-engine";
import {
  getLiveSubmissionById,
  insertWebhookDeliveryLog,
  isUuid, pendingCount,
  updateLiveSubmissionDecision,
} from "@/lib/submissions-store";

export const maxDuration = 30;

const QaFeedbackRequestSchema = z.object({
  clipId: z.string().min(1),
  expectedStatus: z.enum(["pending_qa", "approved", "revision_requested", "rejected_duplicate"]).optional(),
  creatorHandle: z.string().min(1),
  socialHandle: z.string().optional(),
  clientName: z.string().optional(),
  briefRef: z.string().optional(),
  videoUrl: z.string().optional(),
  clipTitle: z.string().min(1),
  action: z.enum([
    "request_fix",
    "approve",
    "reject_duplicate",
    "request_analytics_proof",
    "spark_renewal_nudge",
    "sample_nudge",
  ]),
  message: z.string().trim().max(1200).default(""),
  channelName: z.string().default("#submissions"),
}).refine(({ action, message }) => validFeedback(action, message), {
  path: ["message"], message: feedbackHint,
});

function actionToQaStatus(
  action: z.infer<typeof QaFeedbackRequestSchema>["action"],
): "approved" | "revision_requested" | "rejected_duplicate" | null {
  if (action === "approve") return "approved";
  if (action === "request_fix") return "revision_requested";
  if (action === "reject_duplicate") return "rejected_duplicate";
  return null;
}

export async function POST(req: Request) {
  const { db, orgId } = await workspace();
  try {
    const json = await req.json();
    const parsed = QaFeedbackRequestSchema.safeParse(json);

    if (!parsed.success) {
      const details = parsed.error.flatten();
      return NextResponse.json(
        {
          error: details.fieldErrors.message?.[0] ?? "Invalid QA feedback payload",
          details,
        },
        { status: 400 },
      );
    }

    const input = parsed.data;
    const qaStatus = actionToQaStatus(input.action);
    const submissionUuid = isUuid(input.clipId) ? input.clipId : null;
    const existingRow = submissionUuid
      ? await getLiveSubmissionById(submissionUuid)
      : null;
    if (!existingRow)
      return NextResponse.json(
        { error: "Submission not found" },
        { status: 404 },
      );
    if (input.expectedStatus && input.expectedStatus !== existingRow.qa_status) {
      return NextResponse.json({ error: "This review changed. Refresh and check the clip." }, { status: 409 });
    }
    const reviewedAt = new Date().toISOString();
    const decision = {
      clipId: input.clipId, action: input.action, reviewedAt,
      previous: { qaStatus: existingRow.qa_status, reviewNote: existingRow.review_note },
    };

    // 1. Update Supabase video_submissions immediately if this is a persisted DB row
    let dbUpdated = false;
    if (submissionUuid && qaStatus) {
      const res = await updateLiveSubmissionDecision({
        id: submissionUuid,
        expectedStatus: existingRow.qa_status, previousReviewTime: existingRow.reviewed_at, reviewedAt,
        qaStatus,
        reviewNote: input.message || null,
      });
      dbUpdated = res.updated;
      if (!dbUpdated)
        return NextResponse.json(
          { error: res.error === "Included in a payout batch"
            ? "This clip is already in a payout batch and cannot be changed."
            : "Could not save this review. Refresh and check the clip." },
          { status: 409 },
        );
    }

    // Deliver only after a successful review. Never return provider credentials or raw errors.
    const actionLabel =
      input.action === "approve"
        ? "APPROVED"
        : input.action === "request_fix"
          ? "REVISION REQUESTED"
          : input.action === "reject_duplicate"
            ? "DUPLICATE REJECTED"
            : input.action.toUpperCase();

    const summary = input.message || "Clip approved.";
    const discordPayload = {
      channelName: input.channelName,
      creatorHandle: existingRow.creator_handle ?? input.creatorHandle,
      clipTitle: existingRow.clip_title,
      actionLabel,
      message: summary,
    };

    const connections = await orgConnections().catch(() => null);
    const eventType = "qa." + input.action;
    const { discord, airtable, slack } = connections ?? {};

    // Non-decision nudges have no Undo window.
    if (!qaStatus) {
      const newWebhookLogs = [];
      if (discord) {
        const result = await discord(discordPayload);
        newWebhookLogs.push(await insertWebhookDeliveryLog({
          submissionId: existingRow.id, provider: "discord", eventType,
          idempotencyKey: computeLedgerIdempotencyKey(["discord", existingRow.id, input.action, reviewedAt]).slice(0, 16),
          httpStatus: result.httpStatus, latencyMs: result.latencyMs, summary: result.summary,
          status: result.ok ? "delivered" : "failed", requestPayload: discordPayload,
        }));
      }
      return NextResponse.json({ ...decision, ok: !!connections, dbUpdated, newWebhookLogs, channelName: input.channelName });
    }

    const jobs: DeliveryJob[] = [];
    if (discord) jobs.push({ provider: "discord", eventType, payload: discordPayload, send: () => discord(discordPayload) });
    if (slack) {
      const message = input.action === "approve" || input.action === "request_fix"
        ? qaMessage(existingRow, input.action, summary)
        : { text: "Daily QA · Duplicate\n" + existingRow.clip_title.replace(/\s+/g, " ").replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;").replaceAll(">", "&gt;"), summary: "Duplicate · " + existingRow.clip_title };
      jobs.push({ provider: "slack", eventType, payload: { text: message.text },
        send: async () => ({ ...await slack(message.text), summary: message.summary }) });
    }
    if (airtable) {
      const payload: AirtableSubmissionPayload = {
        submissionId: existingRow.id, creatorHandle: discordPayload.creatorHandle,
        socialHandle: existingRow.social_handle || input.socialHandle || input.creatorHandle,
        clientName: existingRow.client_name || input.clientName || "Client Campaign",
        clipTitle: existingRow.clip_title, briefRef: existingRow.brief_ref || input.briefRef || "Intake Form",
        videoUrl: existingRow.video_url.startsWith("r2://") ? new URL("/api/videos/" + existingRow.id, req.url).href : existingRow.video_url,
        qaStatus, reviewNote: summary, reviewedAt, airtableRecordId: existingRow.airtable_record_id ?? null,
      };
      jobs.push({ provider: "airtable", eventType: existingRow.airtable_record_id ? "record.updated" : "record.created",
        payload: { ...payload }, send: () => airtable(payload) });
    }
    if (jobs.length) after(async () => {
      await deliverAfterUndo({ orgId, clipId: existingRow.id, status: qaStatus, reviewedAt }, jobs);
    });
    revalidatePath("/app", "layout");
    return NextResponse.json({
      ...decision, ok: true, dbUpdated, pendingCount: await pendingCount({ db, orgId }),
      syncPending: jobs.length > 0,
      deliveryWarning: connections ? undefined : "Review saved. Connections could not be loaded.",
    });
  } catch {
    return NextResponse.json(
      {
        error: "Failed to dispatch QA feedback",
      },
      { status: 500 },
    );
  }
}
