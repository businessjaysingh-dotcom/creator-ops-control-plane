import { feedbackHint, validFeedback } from "@/lib/qa-queue";
import { deliverSlack, qaMessage } from "@/lib/slack-delivery";
import { workspace } from "@/lib/session";
import { orgConnections } from "@/lib/org-connections";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { AirtableSubmissionPayload } from "@/lib/integrations";
import { computeLedgerIdempotencyKey } from "@/lib/payout-engine";
import {
  getLiveSubmissionById,
  insertWebhookDeliveryLog,
  isUuid,
  updateLiveSubmissionDecision,
} from "@/lib/submissions-store";
import type { WebhookDeliveryLogItem } from "@/lib/submissions-store";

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

    const newWebhookLogs: WebhookDeliveryLogItem[] = [];

    // 1. Update Supabase video_submissions immediately if this is a persisted DB row
    let dbUpdated = false;
    let dbError: string | undefined;
    if (submissionUuid && qaStatus) {
      const res = await updateLiveSubmissionDecision({
        id: submissionUuid,
        expectedStatus: existingRow.qa_status, previousReviewTime: existingRow.reviewed_at, reviewedAt,
        qaStatus,
        reviewNote: input.message || null,
      });
      dbUpdated = res.updated;
      dbError = res.error;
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
    if (!connections) {
      return NextResponse.json({
        ...decision, ok: dbUpdated, dbUpdated, newWebhookLogs,
        deliveryWarning: dbUpdated ? "Review saved. Connections could not be loaded." : "Connections could not be loaded.",
      });
    }
    let deliveryWarning: string | undefined;
    if (connections.slack && (input.action === "approve" || input.action === "request_fix")) {
      try {
        newWebhookLogs.push(await deliverSlack(connections.slack, {
          eventType: "qa." + input.action, eventId: existingRow.id + ":" + reviewedAt,
          submissionId: existingRow.id,
          ...qaMessage(existingRow, input.action, summary),
        }));
      } catch {
        deliveryWarning = "Review saved. Check Slack before retrying because delivery could not be confirmed.";
      }
    }
    if (connections.discord) {
      const discordRes = await connections.discord(discordPayload);
      const discordKey = computeLedgerIdempotencyKey([
        "discord",
        input.clipId,
        input.action,
        reviewedAt,
      ]).slice(0, 16);

      const discordLog = await insertWebhookDeliveryLog({
        submissionId: submissionUuid,
        provider: "discord",
        eventType: `qa.${input.action}`,
        idempotencyKey: discordKey,
        httpStatus: discordRes.httpStatus,
        status: discordRes.ok ? "delivered" : "failed",
        latencyMs: discordRes.latencyMs,
        summary: discordRes.summary,
        requestPayload: discordPayload,
      });
      newWebhookLogs.push(discordLog);
    }

    // 3. Log/update row in Airtable for QA decisions (approve / request_fix / reject_duplicate)
    if (qaStatus && connections.airtable) {
      const airtablePayload: AirtableSubmissionPayload = {
        submissionId: input.clipId,
        creatorHandle: existingRow?.creator_handle || input.creatorHandle,
        socialHandle:
          existingRow?.social_handle ||
          input.socialHandle ||
          input.creatorHandle,
        clientName:
          existingRow?.client_name || input.clientName || "Client Campaign",
        clipTitle: existingRow?.clip_title || input.clipTitle,
        briefRef: existingRow?.brief_ref || input.briefRef || "Intake Form",
        videoUrl: existingRow.video_url.startsWith("r2://") ? new URL("/api/videos/"+existingRow.id,req.url).href : existingRow.video_url,
        qaStatus,
        reviewNote: summary,
        reviewedAt,
        airtableRecordId: existingRow?.airtable_record_id ?? null,
      };

      const airtableRes = await connections.airtable(airtablePayload);

      // Save returned Airtable record ID back to video_submissions so future updates PATCH cleanly
      if (submissionUuid && airtableRes.ok && airtableRes.externalRecordId) {
        const { error } = await db
          .from("video_submissions")
          .update({ airtable_record_id: airtableRes.externalRecordId })
          .eq("org_id", orgId)
          .eq("id", submissionUuid)
          .select("id")
          .single();
        if (error)
          dbError = "Airtable synced but the record link could not be saved.";
      }

      const airtableKey = computeLedgerIdempotencyKey([
        "airtable",
        input.clipId,
        qaStatus,
        reviewedAt,
      ]).slice(0, 16);

      const airtableLog = await insertWebhookDeliveryLog({
        submissionId: submissionUuid,
        provider: "airtable",
        eventType: existingRow?.airtable_record_id
          ? "record.updated"
          : "record.created",
        idempotencyKey: airtableKey,
        httpStatus: airtableRes.httpStatus,
        status: airtableRes.ok ? "delivered" : "failed",
        latencyMs: airtableRes.latencyMs,
        summary: airtableRes.summary,
        requestPayload: airtablePayload as unknown as Record<string, unknown>,
      });
      newWebhookLogs.push(airtableLog);
    }

    return NextResponse.json({
      ok: !dbError,
      error: dbError,
      ...decision,
      channelName: input.channelName,
      dbUpdated,
      dbError,
      newWebhookLogs,
      deliveryWarning,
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
