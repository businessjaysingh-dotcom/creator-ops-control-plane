import "server-only";

import { getSupabaseAdmin } from "./supabase-admin";
import { insertWebhookDeliveryLog } from "./submissions-store";
import { computeLedgerIdempotencyKey } from "./payout-engine";

type Result = {
  ok: boolean;
  httpStatus: number;
  latencyMs: number;
  summary: string;
  externalRecordId?: string;
};

export type DeliveryJob = {
  provider: "slack" | "airtable" | "discord";
  eventType: string;
  payload: Record<string, unknown>;
  send: () => Promise<Result>;
};

type Decision = { orgId: string; clipId: string; status: string; reviewedAt: string };

export async function deliverAfterUndo(decision: Decision, jobs: DeliveryJob[], delayMs = 8500) {
  if (delayMs > 0) await new Promise(resolve => setTimeout(resolve, delayMs));
  const db = getSupabaseAdmin();
  if (!db) return;
  const { orgId, clipId, status, reviewedAt } = decision;
  const { data, error } = await db.from("video_submissions").select("qa_status,reviewed_at")
    .eq("id", clipId).eq("org_id", orgId).maybeSingle();
  // Postgres may serialize the same instant with +00:00 instead of Z.
  if (error || !data || data.qa_status !== status || Date.parse(data.reviewed_at) !== Date.parse(reviewedAt)) return;

  // Dispatch independently. One provider or log failure must not suppress the others.
  const results = await Promise.allSettled(jobs.map(async job => {
    const result = await job.send();
    await insertWebhookDeliveryLog({
      submissionId: clipId, provider: job.provider, eventType: job.eventType,
      idempotencyKey: computeLedgerIdempotencyKey([job.provider, clipId, job.eventType, reviewedAt]),
      httpStatus: result.httpStatus, latencyMs: result.latencyMs, summary: result.summary,
      status: result.ok ? "delivered" : "failed", requestPayload: job.payload,
    }, { db, orgId });
    if (job.provider === "airtable" && result.ok && result.externalRecordId) {
      const saved = await db.from("video_submissions").update({ airtable_record_id: result.externalRecordId })
        .eq("id", clipId).eq("org_id", orgId).select("id").single();
      if (saved.error) throw new Error("Could not save the Airtable record link.");
    }
  }));
  if (results.some(result => result.status === "rejected")) {
    console.error("A QA delivery or its receipt could not be confirmed.");
  }
}
