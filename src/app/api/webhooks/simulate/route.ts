import { deliverSlack } from "@/lib/slack-delivery";
import { workspace } from "@/lib/session";
import { orgConnections } from "@/lib/org-connections";
import { retryMetadata } from "@/lib/delivery";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { AirtableSubmissionPayload } from "@/lib/integrations";
import { computeLedgerIdempotencyKey } from "@/lib/payout-engine";
import {
  getWebhookDeliveryById,
  insertWebhookDeliveryLog,
  isUuid,
  markWebhookDeliveryReplayed,
  getLiveSubmissionById,
} from "@/lib/submissions-store";

const SimulateWebhookSchema = z.object({
  provider: z.enum(["slack", "discord", "airtable"]),
  action: z.enum(["simulate", "replay"]).default("simulate"),
  originalId: z.string().optional(),
});

export async function POST(req: Request) {
  const { db, orgId } = await workspace();
  try {
    const json = await req.json().catch(() => ({}));
    const parsed = SimulateWebhookSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid webhook request", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const { provider, action, originalId } = parsed.data;
    const connections = await orgConnections();
    if (!connections[provider])
      return NextResponse.json(
        { error: "Provider not configured" },
        { status: 409 },
      );
    const nowIso = new Date().toISOString();

    // Real Retry path: if originalId is a persisted Supabase webhook_deliveries row, re-execute its exact stored payload!
    if (action === "replay" && isUuid(originalId)) {
      const existing = await getWebhookDeliveryById(originalId!);
      if (
        existing &&
        existing.provider === provider &&
        existing.status === "failed"
      ) {
        const storedPayload = (existing.request_payload ?? {}) as Record<
          string,
          unknown
        >;
        if (existing.provider === "slack" && connections.slack) {
          const message = z.string().trim().min(1).max(40000).safeParse(storedPayload.text);
          if (!message.success) {
            return NextResponse.json({ error: "This Slack message cannot be replayed." }, { status: 409 });
          }
          const delivery = await deliverSlack(connections.slack, {
            parent: existing, eventId: existing.id, eventType: existing.event_type,
            text: message.data, summary: existing.payload_summary, submissionId: existing.submission_id,
          });
          return NextResponse.json({ ok: delivery.status === "replayed", delivery, retriedOriginalId: existing.id });
        }

        const retryKey = computeLedgerIdempotencyKey([
          existing.provider,
          "retry",
          existing.id,
          nowIso,
        ]).slice(0, 16);

        if (existing.provider === "discord" && connections.discord) {
          const discordPayload = {
            channelName: String(storedPayload.channelName || "#submissions"),
            creatorHandle: String(storedPayload.creatorHandle || "@creator"),
            clipTitle: String(storedPayload.clipTitle || "QA Clip"),
            actionLabel: storedPayload.actionLabel
              ? String(storedPayload.actionLabel)
              : "RETRY",
            message: String(storedPayload.message || existing.payload_summary),
          };
          await markWebhookDeliveryReplayed(existing.id);
          const res = await connections.discord(discordPayload);
          const delivery = await insertWebhookDeliveryLog({
            submissionId: existing.submission_id,
            provider: "discord",
            ...retryMetadata(existing),
            idempotencyKey: retryKey,
            httpStatus: res.httpStatus,
            status: res.ok ? "replayed" : "failed",
            latencyMs: res.latencyMs,
            summary: `[Retry] ${res.summary}`,
            requestPayload: discordPayload,
          });

          return NextResponse.json({
            ok: res.ok,
            delivery,
            retriedOriginalId: existing.id,
          });
        }

        if (existing.provider === "airtable" && connections.airtable) {
          const clip = existing.submission_id
            ? await getLiveSubmissionById(existing.submission_id)
            : null;
          if (existing.submission_id && !clip)
            return NextResponse.json(
              { error: "Submission not found" },
              { status: 404 },
            );
          const airtablePayload: AirtableSubmissionPayload = {
            submissionId: String(
              storedPayload.submissionId ||
                existing.submission_id ||
                existing.id,
            ),
            creatorHandle: String(storedPayload.creatorHandle || "@creator"),
            socialHandle: String(storedPayload.socialHandle || "@creator"),
            clientName: String(storedPayload.clientName || "Client Campaign"),
            clipTitle: String(storedPayload.clipTitle || "QA Clip"),
            briefRef: String(storedPayload.briefRef || "Intake Form"),
            videoUrl: String(storedPayload.videoUrl || ""),
            qaStatus: String(storedPayload.qaStatus || "approved"),
            reviewNote: String(
              storedPayload.reviewNote || existing.payload_summary,
            ),
            reviewedAt: nowIso,
            airtableRecordId: clip?.airtable_record_id ?? null,
          };
          await markWebhookDeliveryReplayed(existing.id);
          const res = await connections.airtable(airtablePayload);
          if (clip && res.ok && res.externalRecordId) {
            await db
              .from("video_submissions")
              .update({ airtable_record_id: res.externalRecordId })
              .eq("org_id", orgId)
              .eq("id", clip.id)
              .throwOnError();
          }
          const delivery = await insertWebhookDeliveryLog({
            submissionId: existing.submission_id,
            provider: "airtable",
            ...retryMetadata(existing),
            idempotencyKey: retryKey,
            httpStatus: res.httpStatus,
            status: res.ok ? "replayed" : "failed",
            latencyMs: res.latencyMs,
            summary: `[Retry] ${res.summary}`,
            requestPayload: airtablePayload as unknown as Record<
              string,
              unknown
            >,
          });

          return NextResponse.json({
            ok: res.ok,
            delivery,
            retriedOriginalId: existing.id,
          });
        }
      }
    }

    if (action === "replay")
      return NextResponse.json(
        { error: "No failed delivery to retry" },
        { status: 404 },
      );

    // Tests use the same workspace-scoped destinations as reviews.
    const idempotencyKey = computeLedgerIdempotencyKey([
      provider,
      action,
      originalId ?? nowIso,
    ]).slice(0, 16);

    if (provider === "slack" && connections.slack) {
      const delivery = await deliverSlack(connections.slack, {
        eventType: "connection.test", eventId: nowIso,
        text: "Test message from Cadence Ops. Slack is connected.",
        summary: "Slack connection test",
      });
      return NextResponse.json({ ok: delivery.status === "delivered", delivery });
    }

    if (provider === "discord" && connections.discord) {
      const testPayload = {
        channelName: "#submissions",
        creatorHandle: "@cadence.test",
        clipTitle: "Connection Health Check",
        actionLabel: "TEST",
        message:
          "Live Discord webhook test from Cadence Ops Connections & Rules.",
      };
      const res = await connections.discord(testPayload);
      const delivery = await insertWebhookDeliveryLog({
        provider: "discord",
        eventType: "connection.test",
        idempotencyKey,
        httpStatus: res.httpStatus,
        status: res.ok ? "delivered" : "failed",
        latencyMs: res.latencyMs,
        summary: res.summary,
        requestPayload: testPayload,
      });
      return NextResponse.json({ ok: res.ok, delivery });
    }

    if (provider === "airtable" && connections.airtable) {
      const testPayload: AirtableSubmissionPayload = {
        submissionId: `test-${Date.now()}`,
        creatorHandle: "@cadence.test",
        socialHandle: "@cadence.test",
        clientName: "Connection Test",
        clipTitle: "Airtable Connection Health Check",
        briefRef: "HEALTH-CHECK",
        videoUrl: "https://creator-ops-control-plane.vercel.app/app",
        qaStatus: "approved",
        reviewNote:
          "Live Airtable logging check from Cadence Ops Connections & Rules.",
        reviewedAt: nowIso,
      };
      const res = await connections.airtable(testPayload);
      const delivery = await insertWebhookDeliveryLog({
        provider: "airtable",
        eventType: "connection.test",
        idempotencyKey,
        httpStatus: res.httpStatus,
        status: res.ok ? "delivered" : "failed",
        latencyMs: res.latencyMs,
        summary: res.summary,
        requestPayload: testPayload as unknown as Record<string, unknown>,
      });
      return NextResponse.json({ ok: res.ok, delivery });
    }

    return NextResponse.json(
      { error: "Unsupported provider" },
      { status: 400 },
    );
  } catch {
    return NextResponse.json({ error: "Could not confirm delivery. Check the log before retrying." }, { status: 500 });
  }
}
