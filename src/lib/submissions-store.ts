import { airtableHint } from "./delivery";
import { readPages } from "./read-pages";
import { workspace } from "./session";
import { createHash } from "crypto";

import { intakeContext } from "./intake";
import { archiveVideo } from "./r2";
import {
  evaluateVideoBriefCompliance,
  normalizeStoredQa,
  VideoQaResultSchema,
  type VideoQaResult,
} from "./video-qa";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string | null | undefined): boolean {
  return Boolean(value && UUID_RE.test(value));
}

export const submissionFields = "id, creator_id, campaign_id, analytics_proof_url, creator_handle, social_handle, client_name, brief_ref, clip_title, video_url, duration_seconds, qa_status, qa_flags_json, transcript_snippet, video_sha256, airtable_record_id, review_note, reviewed_at, submitted_at";

export function missingPosterColumn(error: unknown) {
  return !!error && typeof error === "object" && "code" in error &&
    (error.code === "42703" || error.code === "PGRST204");
}

export interface VideoSubmissionDbRow {
  id: string;
  creator_id: string | null;
  campaign_id: string | null;
  analytics_proof_url: string | null;
  creator_handle: string | null;
  social_handle: string | null;
  client_name: string | null;
  brief_ref: string | null;
  clip_title: string;
  video_url: string;
  poster_url?: string | null;
  duration_seconds: number;
  qa_status:
    | "pending_qa"
    | "approved"
    | "revision_requested"
    | "rejected_duplicate";
  qa_flags_json: unknown;
  transcript_snippet: string | null;
  video_sha256: string | null;
  airtable_record_id: string | null;
  review_note: string | null;
  reviewed_at: string | null;
  submitted_at: string;
}

export interface WebhookDeliveryDbRow {
  id: string;
  submission_id: string | null;
  provider:
    | "slack"
    | "discord"
    | "airtable"
    | "viral_app"
    | "shortimize"
    | "dots"
    | "wise";
  event_type: string;
  idempotency_key: string;
  http_status: number;
  status: "delivered" | "failed" | "replayed";
  latency_ms: number;
  payload_summary: string;
  request_payload: Record<string, unknown> | null;
  response_body: string | null;
  next_retry_at: string | null;
  attempt_count: number;
  retried_from_id: string | null;
  created_at: string;
}

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec < 1) return "";
  const safe = Math.floor(sec);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export type SubmissionClip = ReturnType<typeof mapDbSubmissionToClip>;
export type WebhookDeliveryLogItem = ReturnType<typeof mapDbWebhookToLogItem>;

export function mapDbSubmissionToClip(row: VideoSubmissionDbRow) {
  const creatorHandle = row.creator_handle || "@creator";
  const socialHandle = row.social_handle || creatorHandle;
  const clientName = row.client_name || "Client Campaign";
  const transcript =
    row.transcript_snippet ||
    "No creator notes provided.";

  // Older schemas require a duration and default to 30 even if the creator left it blank.
  const flags = row.qa_flags_json;
  const duration = flags && typeof flags === "object" && "durationKnown" in flags && flags.durationKnown === false
    ? null : row.duration_seconds;
  const parsedQa = VideoQaResultSchema.safeParse(flags);
  const qaResult: VideoQaResult = parsedQa.success
    ? normalizeStoredQa(parsedQa.data)
    : {
        checks: [],
        totalChecks: 0,
        passedCount: 0,
        hasBlockingFlag: false,
        suggestedDiscordReply: "",
      };

  const firstFlag = qaResult.checks.find((c) => c.status === "flag");
  const flaggedSeconds = firstFlag?.seconds ?? null;
  const flaggedTimestamp = flaggedSeconds === null ? "" : firstFlag?.timestamp ?? "";

  return {
    id: row.id,
    source: "supabase",
    creatorId: row.creator_id ?? "",
    campaignId: row.campaign_id,
    proof: row.analytics_proof_url,
    creatorHandle,
    socialHandle,
    clientName,
    briefRef: row.brief_ref || "Intake Form",
    clipTitle: row.clip_title,
    videoUrl: row.video_url,
    poster: row.poster_url ? "/api/videos/" + row.id + "/poster" : null,
    airtableRecordId: row.airtable_record_id,
    reviewNote: row.review_note,
    durationLabel: duration === null ? "" : formatDuration(duration),
    durationSeconds: duration,

    videoSha256:
      row.video_sha256 ||
      createHash("sha256").update(row.video_url).digest("hex").slice(0, 16),
    isDuplicateHash: false,
    duplicateMatchRef: undefined as string | undefined,
    flaggedTimestamp,
    flaggedSeconds,
    transcriptSnippet: transcript,
    qaStatus: row.qa_status,
    qaResult,
  };
}

export function mapDbWebhookToLogItem(row: WebhookDeliveryDbRow) {
  const provider = row.provider;
  const hint = provider === "airtable" ? airtableHint(row.http_status) : "";
  return {
    id: row.id,
    source: "supabase",
    submissionId: row.submission_id,
    provider,
    eventType: row.event_type,
    attempt: row.attempt_count,
    idempotencyKey: row.idempotency_key,
    httpStatus: row.http_status,
    status: row.status,
    latencyMs: row.latency_ms,
    summary: [row.payload_summary, hint].filter(Boolean).join(" "),
    timestampLabel: row.created_at,
    nextRetryLabel:
      row.status === "failed" ? (row.next_retry_at ?? undefined) : undefined,
  };
}

export interface CreateSubmissionInput {
  creatorHandle: string;
  socialHandle: string;
  clientName: string;
  briefRef: string;
  clipTitle: string;
  videoUrl?: string;
  receipt?: string;
  posterKey?: string;
  agency?: string;
  durationSeconds?: number;
  transcriptSnippet: string;
}

type ScopedDb = Pick<Awaited<ReturnType<typeof workspace>>, "db" | "orgId">;

export async function pendingCount({ db, orgId }: ScopedDb) {
  const { count, error } = await db.from("video_submissions").select("id", { count: "exact", head: true })
    .eq("org_id", orgId).eq("qa_status", "pending_qa");
  return error ? null : count;
}

async function intakeLinks({ db, orgId }: ScopedDb, handle: string, client: string, scoped: boolean) {
  // Compare literal names. Handles and client names may contain wildcard characters.
  const [creators, campaigns] = await Promise.all([
    readPages((a, b) => db.from("creators").select("id,handle,default_campaign_id", { count: "exact" })
      .eq("org_id", orgId).order("id").range(a, b)),
    readPages((a, b) => db.from("campaigns").select("id,client_name", { count: "exact" })
      .eq("org_id", orgId).order("id").range(a, b)),
  ]);
  const normalize = (value: string) => value.trim().replace(/^@/, "").toLowerCase();
  const matches = creators.filter(c => normalize(c.handle) === normalize(handle));
  const creator = matches.length === 1 ? matches[0] : null;
  const named = campaigns.filter(c => c.client_name.trim().toLowerCase() === client.trim().toLowerCase());
  const campaign = named.length || scoped ? (named.length === 1 ? named[0] : null)
    : campaigns.find(c => c.id === creator?.default_campaign_id);
  return { creator_id: creator?.id ?? null, campaign_id: campaign?.id ?? null };
}

export async function insertLiveSubmission(
  input: CreateSubmissionInput,
): Promise<{
  ok: boolean;
  error?: string;
  submission?: SubmissionClip;
  duplicateDetected?: boolean;
}> {
  const context = await intakeContext(input.agency, input.clientName);
  if (!context) return { ok: false, error: "This intake link is unavailable." };
  const { supabase, org } = context;
  const upload = input.receipt
    ? await archiveVideo(org.id, input.receipt, input.posterKey)
    : null;
  const videoUrl = upload?.url ?? input.videoUrl?.trim();
  if (!videoUrl) return { ok: false, error: "Choose a video or enter a link." };

  const normalizedHandle = input.creatorHandle.trim().startsWith("@")
    ? input.creatorHandle.trim()
    : `@${input.creatorHandle.trim()}`;
  const normalizedSocial = input.socialHandle.trim()
    ? input.socialHandle.trim().startsWith("@")
      ? input.socialHandle.trim()
      : `@${input.socialHandle.trim()}`
    : normalizedHandle;

  const qaResult = evaluateVideoBriefCompliance({
    transcriptOnly: true,
    creatorHandle: normalizedHandle,
    clientName: input.clientName.trim(),
    transcriptSnippet: input.transcriptSnippet.trim(),
    flaggedTimestamp: "",
    flaggedSeconds: null,
    hookLandedSeconds: null,
    appScreenVisibleSeconds: null,
    audioClear: true,
  });

  const videoSha256 =
    upload?.sha256 ??
    createHash("sha256")
      .update(videoUrl.toLowerCase())
      .digest("hex")
      .slice(0, 16);

  // Preserve legacy URL matching separately from full file digests.
  const { data: existingDup } = await supabase
    .from("video_submissions")
    .select("id")
    .eq("org_id", org.id)
    .eq("video_sha256", videoSha256)
    .limit(1);

  const duplicateDetected = Boolean(existingDup && existingDup.length > 0);
  // The existing (org_id, idempotency_key) unique index also handles racing uploads.
  const idempotencyKey = upload
    ? "sha256:" + videoSha256
    : createHash("sha256")
        .update(`${normalizedHandle}|${input.clipTitle.trim()}|${videoUrl}`)
        .digest("hex")
        .slice(0, 24);

  const scoped = input.agency?.split(".")[1] === "c";
  const links = await intakeLinks({ db: supabase, orgId: org.id }, normalizedHandle, input.clientName, scoped)
    .catch(() => ({ creator_id: null, campaign_id: null }));
  if (scoped && !links.campaign_id) return { ok: false, error: "Ask your agency for a current campaign link." };
  const record = {
    ...links,
    org_id: org.id,
    owner_user_id: org.owner_user_id,
    creator_handle: normalizedHandle,
    social_handle: normalizedSocial,
    client_name: input.clientName.trim(),
    brief_ref: input.briefRef.trim() || "Intake Form",
    clip_title: input.clipTitle.trim(),
    video_url: videoUrl,
    ...(input.durationSeconds === undefined ? {} : { duration_seconds: input.durationSeconds }),
    qa_status: "pending_qa",
    qa_flags_json: input.durationSeconds === undefined ? { ...qaResult, durationKnown: false } : qaResult,
    transcript_snippet: input.transcriptSnippet.trim(),
    video_sha256: videoSha256,
    idempotency_key: idempotencyKey,
  };
  const insert = (poster?: string) => supabase.from("video_submissions")
    .insert({ ...record, ...(poster ? { poster_url: "r2://" + poster } : {}) })
    .select(submissionFields).single();
  let result = await insert(upload ? input.posterKey : undefined);
  if (input.posterKey && missingPosterColumn(result.error)) result = await insert();
  const { data, error } = result;

  if (error || !data) {
    return {
      ok: false,
      error:
        error?.code === "23505"
          ? "This clip was already submitted."
          : "Could not save your submission.",
    };
  }

  const clip = mapDbSubmissionToClip(data as VideoSubmissionDbRow);
  if (duplicateDetected && existingDup?.[0]) {
    clip.isDuplicateHash = true;
    clip.duplicateMatchRef = "Possible duplicate";
  }

  return { ok: true, submission: clip, duplicateDetected };
}

export async function fetchLiveSubmissions(): Promise<{
  connected: boolean;
  clips: SubmissionClip[];
  error?: string;
}> {
  const { db: supabase, orgId } = await workspace();

  const { data, error } = await supabase
    .from("video_submissions")
    .select(submissionFields)
    .eq("org_id", orgId)
    .order("submitted_at", { ascending: false })
    .limit(50);

  if (error) {
    return { connected: true, clips: [], error: error.message };
  }

  const rows = (data ?? []) as VideoSubmissionDbRow[];
  const seenHashes = new Map<string, string>();
  const clips = rows
    .slice()
    .reverse()
    .map((r) => {
      const mapped = mapDbSubmissionToClip(r);
      if (r.video_sha256 && seenHashes.has(r.video_sha256)) {
        mapped.isDuplicateHash = true;
        mapped.duplicateMatchRef = `Matches earlier clip "${seenHashes.get(r.video_sha256)}"`;
      } else if (r.video_sha256) {
        seenHashes.set(r.video_sha256, r.clip_title);
      }
      return mapped;
    })
    .reverse();

  return { connected: true, clips };
}

export async function getLiveSubmissionById(
  id: string,
): Promise<VideoSubmissionDbRow | null> {
  if (!isUuid(id)) return null;
  const { db: supabase, orgId } = await workspace();

  const { data, error } = await supabase
    .from("video_submissions")
    .select(submissionFields)
    .eq("org_id", orgId)
    .eq("id", id)
    .single();

  if (error || !data) return null;
  return data as VideoSubmissionDbRow;
}

// Drafts store posting lines before the close RPC creates ledger entries. Read drafts
// first so a concurrent close cannot make a submission disappear between the two reads.
export async function batchedSubmissionIds(
  db: Awaited<ReturnType<typeof workspace>>["db"], orgId: string, clipId?: string,
) {
  const locked = new Set<string>();
  const drafts = await readPages((a, b) => {
    const query = db.from("payout_batches").select("posting_lines", { count: "exact" })
      .eq("org_id", orgId).eq("status", "draft");
    if (clipId) query.contains("posting_lines", JSON.stringify([{ submission_id: clipId }]));
    return query.order("id").range(a, b);
  });
  for (const { posting_lines } of drafts) {
    if (!Array.isArray(posting_lines)) continue;
    for (const line of posting_lines) {
      if (typeof line?.submission_id === "string") locked.add(line.submission_id);
    }
  }
  const entries = await readPages((a, b) => {
    const query = db.from("ledger_entries").select("submission_id", { count: "exact" }).eq("org_id", orgId);
    if (clipId) query.eq("submission_id", clipId);
    return query.order("id").range(a, b);
  });
  for (const { submission_id } of entries) if (submission_id) locked.add(submission_id);
  return locked;
}

export async function updateLiveSubmissionDecision(params: {
  id: string;
  qaStatus: "approved" | "revision_requested" | "rejected_duplicate";
  reviewNote: string | null;
  expectedStatus: VideoSubmissionDbRow["qa_status"];
  previousReviewTime: string | null;
  reviewedAt: string;
  airtableRecordId?: string;
}): Promise<{ updated: boolean; error?: string }> {
  if (!isUuid(params.id)) return { updated: false };
  const { db: supabase, orgId } = await workspace();

  if ((await batchedSubmissionIds(supabase, orgId, params.id)).has(params.id)) {
    return { updated: false, error: "Included in a payout batch" };
  }
  const patch: Record<string, unknown> = {
    qa_status: params.qaStatus,
    review_note: params.reviewNote,
    reviewed_at: params.reviewedAt,
  };
  if (params.airtableRecordId) {
    patch.airtable_record_id = params.airtableRecordId;
  }

  const update = supabase
    .from("video_submissions")
    .update(patch)
    .eq("org_id", orgId)
    .eq("id", params.id)
    .eq("qa_status", params.expectedStatus);
  if (params.previousReviewTime) update.eq("reviewed_at", params.previousReviewTime);
  const { error } = await update.select("id").single();

  if (error) {
    return { updated: false, error: error.message };
  }
  return { updated: true };
}

export async function insertWebhookDeliveryLog(params: {
  submissionId?: string | null;
  provider: "slack" | "discord" | "airtable" | "viral_app" | "dots";
  eventType: string;
  idempotencyKey: string;
  httpStatus: number;
  status: "delivered" | "failed" | "replayed";
  latencyMs: number;
  summary: string;
  requestPayload: Record<string, unknown>;
  responseBody?: string;
  attempt?: number;
  retriedFromId?: string | null;
}, context?: ScopedDb): Promise<WebhookDeliveryLogItem> {
  const { db: supabase, orgId } = context ?? await workspace();
  const { data, error } = await supabase
    .from("webhook_deliveries")
    .insert({
      org_id: orgId,
      attempt_count: params.attempt ?? 1,
      next_retry_at:
        params.status === "failed"
          ? new Date(Date.now() + 300000).toISOString()
          : null,
      submission_id: isUuid(params.submissionId) ? params.submissionId : null,
      provider: params.provider,
      event_type: params.eventType,
      idempotency_key: params.idempotencyKey,
      http_status: params.httpStatus,
      status: params.status,
      latency_ms: params.latencyMs,
      payload_summary: params.summary,
      request_payload: params.requestPayload,
      response_body: params.responseBody ?? null,
      retried_from_id: isUuid(params.retriedFromId)
        ? params.retriedFromId
        : null,
    })
    .select(
      "id, submission_id, provider, event_type, idempotency_key, http_status, status, latency_ms, payload_summary, request_payload, response_body, next_retry_at, attempt_count, retried_from_id, created_at",
    )
    .single();

  if (error || !data) {
    throw new Error(
      "Could not save delivery log. Verify the destination before retrying.",
    );
  }

  return mapDbWebhookToLogItem(data as WebhookDeliveryDbRow);
}

export async function fetchLiveWebhookDeliveries(): Promise<{
  connected: boolean;
  logs: WebhookDeliveryLogItem[];
  error?: string;
}> {
  const { db: supabase, orgId } = await workspace();

  const { data, error } = await supabase
    .from("webhook_deliveries")
    .select(
      "id, submission_id, provider, event_type, idempotency_key, http_status, status, latency_ms, payload_summary, request_payload, response_body, next_retry_at, attempt_count, retried_from_id, created_at",
    )
    .eq("org_id", orgId)
    .order("created_at", { ascending: false })
    .limit(40);

  if (error) {
    return { connected: true, logs: [], error: error.message };
  }

  const rows = (data ?? []) as WebhookDeliveryDbRow[];
  return {
    connected: true,
    logs: rows.map(mapDbWebhookToLogItem),
  };
}

export async function getWebhookDeliveryById(
  id: string,
): Promise<WebhookDeliveryDbRow | null> {
  if (!isUuid(id)) return null;
  const { db: supabase, orgId } = await workspace();

  const { data, error } = await supabase
    .from("webhook_deliveries")
    .select(
      "id, submission_id, provider, event_type, idempotency_key, http_status, status, latency_ms, payload_summary, request_payload, response_body, next_retry_at, attempt_count, retried_from_id, created_at",
    )
    .eq("org_id", orgId)
    .eq("id", id)
    .single();

  if (error || !data) return null;
  return data as WebhookDeliveryDbRow;
}

export async function markWebhookDeliveryReplayed(id: string): Promise<void> {
  if (!isUuid(id)) return;
  const { db: supabase, orgId } = await workspace();

  const { error } = await supabase
    .from("webhook_deliveries")
    .update({ status: "replayed", next_retry_at: null })
    .eq("status", "failed")
    .eq("org_id", orgId)
    .eq("id", id)
    .select("id")
    .single();
  if (error) throw new Error("Could not mark previous attempt as replayed.");
}
