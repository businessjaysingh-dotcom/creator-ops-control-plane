import type { CreatorAuditResult } from "./payout-engine";

export type FetchLike = typeof fetch;

export interface ExternalDeliveryResult {
  ok: boolean;
  mode: "live" | "sandbox";
  httpStatus: number;
  latencyMs: number;
  deliveredAt: string;
  summary: string;
  responseBody?: string;
  externalRecordId?: string;
}

export function getDiscordWebhookUrl(): string | null {
  const url = process.env.DISCORD_WEBHOOK_URL?.trim();
  if (
    !url ||
    (!url.startsWith("https://discord.com/api/webhooks/") &&
      !url.startsWith("https://discordapp.com/api/webhooks/"))
  ) {
    return null;
  }
  return url;
}

export function getAirtableConfig(): {
  apiKey: string;
  baseId: string;
  tableName: string;
} | null {
  const rawKey = (process.env.AIRTABLE_API_KEY ?? process.env.AIRTABLE_TOKEN ?? "")
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/^Bearer\s+/i, "")
    .trim();
  const rawBase = (process.env.AIRTABLE_BASE_ID ?? "")
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/^https?:\/\/airtable\.com\//i, "")
    .split("/")[0]
    .split("?")[0]
    .trim();
  const tableName =
    (process.env.AIRTABLE_TABLE_NAME ?? "Submissions")
      .trim()
      .replace(/^["']|["']$/g, "") || "Submissions";
  if (!rawKey || !rawBase) return null;
  return { apiKey: rawKey, baseId: rawBase, tableName };
}

/**
 * Posts a timestamped human-approved QA decision or revision note into Discord #submissions.
 * Never throws on non-2xx so callers can persist the exact HTTP failure code into webhook_deliveries for Retry.
 */
export async function sendDiscordQaMessage(params: {
  channelName: string;
  creatorHandle: string;
  clipTitle: string;
  actionLabel?: string;
  message: string;
  webhookUrl?: string | null;
  fetchImpl?: FetchLike;
}): Promise<ExternalDeliveryResult> {
  const webhookUrl = params.webhookUrl !== undefined ? params.webhookUrl : getDiscordWebhookUrl();
  const startedAt = Date.now();
  const deliveredAt = new Date().toISOString();

  if (!webhookUrl) {
    return {
      ok: true,
      mode: "sandbox",
      httpStatus: 200,
      latencyMs: 0,
      deliveredAt,
      summary: `Sandbox mode (DISCORD_WEBHOOK_URL unset): staged message for ${params.creatorHandle} in ${params.channelName}.`,
    };
  }

  const fetchImpl = params.fetchImpl ?? fetch;
  const prefix = params.actionLabel ? `[${params.actionLabel}] ` : "";
  const content = `${prefix}**${params.clipTitle}** (${params.creatorHandle})\n${params.message}`;

  try {
    const res = await fetchImpl(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "Cadence Ops QA",
        content,
        allowed_mentions: { parse: [] },
      }),
    });
    const latencyMs = Math.max(1, Date.now() - startedAt);
    const bodyText = await res.text().catch(() => "");

    if (!res.ok) {
      return {
        ok: false,
        mode: "live",
        httpStatus: res.status,
        latencyMs,
        deliveredAt,
        summary: `Discord rejected ${params.creatorHandle} (${params.clipTitle}) with HTTP ${res.status}.`,
        responseBody: bodyText.slice(0, 500),
      };
    }

    return {
      ok: true,
      mode: "live",
      httpStatus: res.status,
      latencyMs,
      deliveredAt,
      summary: `Posted QA update for ${params.creatorHandle} (${params.clipTitle}) to Discord ${params.channelName}.`,
      responseBody: bodyText.slice(0, 200),
    };
  } catch (err) {
    const latencyMs = Math.max(1, Date.now() - startedAt);
    const msg = err instanceof Error ? err.message : "Network error calling Discord";
    return {
      ok: false,
      mode: "live",
      httpStatus: 503,
      latencyMs,
      deliveredAt,
      summary: `Discord delivery failed for ${params.creatorHandle}: ${msg}`,
      responseBody: msg.slice(0, 500),
    };
  }
}

export interface AirtableSubmissionPayload {
  submissionId: string;
  creatorHandle: string;
  socialHandle: string;
  clientName: string;
  clipTitle: string;
  briefRef: string;
  videoUrl: string;
  qaStatus: string;
  reviewNote: string;
  reviewedAt: string;
  airtableRecordId?: string | null;
}

/**
 * Logs (creates or updates) a reviewed submission row in Airtable via the official REST API.
 * Uses typecast: true so single-select / text columns accept clean status values without schema friction.
 */
export async function logSubmissionToAirtable(
  payload: AirtableSubmissionPayload,
  opts?: {
    config?: { apiKey: string; baseId: string; tableName: string } | null;
    fetchImpl?: FetchLike;
  }
): Promise<ExternalDeliveryResult> {
  const config = opts?.config !== undefined ? opts.config : getAirtableConfig();
  const startedAt = Date.now();
  const deliveredAt = new Date().toISOString();

  if (!config) {
    return {
      ok: true,
      mode: "sandbox",
      httpStatus: 200,
      latencyMs: 0,
      deliveredAt,
      summary: `Sandbox mode (AIRTABLE_API_KEY / AIRTABLE_BASE_ID unset): staged row for ${payload.creatorHandle} (${payload.qaStatus}).`,
    };
  }

  const fetchImpl = opts?.fetchImpl ?? fetch;
  const encodedTable = encodeURIComponent(config.tableName);
  const isPatch = Boolean(payload.airtableRecordId);
  const endpoint = isPatch
    ? `https://api.airtable.com/v0/${config.baseId}/${encodedTable}/${encodeURIComponent(payload.airtableRecordId!)}`
    : `https://api.airtable.com/v0/${config.baseId}/${encodedTable}`;

  const fields: Record<string, string> = {
    "Submission ID": payload.submissionId,
    "Creator Handle": payload.creatorHandle,
    "Social Handle": payload.socialHandle,
    Client: payload.clientName,
    "Clip Title": payload.clipTitle,
    "Brief Ref": payload.briefRef,
    "Video URL": payload.videoUrl,
    "QA Status": payload.qaStatus,
    "Review Note": payload.reviewNote,
    "Reviewed At": payload.reviewedAt,
  };

  try {
    const res = await fetchImpl(endpoint, {
      method: isPatch ? "PATCH" : "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ fields, typecast: true }),
    });
    const latencyMs = Math.max(1, Date.now() - startedAt);
    const bodyText = await res.text().catch(() => "");

    if (!res.ok) {
      let detail = "";
      try {
        const errJson = JSON.parse(bodyText) as { error?: { type?: string; message?: string } | string };
        if (typeof errJson.error === "string") detail = ` (${errJson.error})`;
        else if (errJson.error?.type || errJson.error?.message) {
          detail = ` (${[errJson.error.type, errJson.error.message].filter(Boolean).join(": ")})`;
        }
      } catch {
        if (bodyText) detail = ` (${bodyText.slice(0, 120)})`;
      }

      return {
        ok: false,
        mode: "live",
        httpStatus: res.status,
        latencyMs,
        deliveredAt,
        summary: `Airtable ${isPatch ? "update" : "create"} failed for ${payload.clipTitle} [HTTP ${res.status}]${detail}`,
        responseBody: bodyText.slice(0, 500),
      };
    }

    let recordId = payload.airtableRecordId ?? undefined;
    try {
      const parsed = JSON.parse(bodyText) as { id?: string };
      if (parsed.id) recordId = parsed.id;
    } catch {
      // ignore non-JSON body
    }

    return {
      ok: true,
      mode: "live",
      httpStatus: res.status,
      latencyMs,
      deliveredAt,
      externalRecordId: recordId,
      summary: `${isPatch ? "Updated" : "Logged"} Airtable row${recordId ? ` (${recordId})` : ""} in ${config.tableName}: ${payload.clipTitle} -> ${payload.qaStatus}.`,
      responseBody: bodyText.slice(0, 200),
    };
  } catch (err) {
    const latencyMs = Math.max(1, Date.now() - startedAt);
    const msg = err instanceof Error ? err.message : "Network error calling Airtable";
    return {
      ok: false,
      mode: "live",
      httpStatus: 503,
      latencyMs,
      deliveredAt,
      summary: `Airtable delivery failed for ${payload.clipTitle}: ${msg}`,
      responseBody: msg.slice(0, 500),
    };
  }
}

export interface WiseTransferLine {
  creatorId: string;
  handle: string;
  rail: string;
  amountCents: number;
  idempotencyKey: string;
}

/**
 * Builds a strict disbursement payload for Wise Business / Dots.
 * Hard-refuses any creator whose payout is on HOLD_FOR_AUDIT or MISSING_W9.
 */
export function buildVerifiedDisbursementBatch(
  creators: CreatorAuditResult[]
): {
  disbursements: WiseTransferLine[];
  skippedHeldCreators: string[];
  totalDisbursementCents: number;
} {
  const disbursements: WiseTransferLine[] = [];
  const skippedHeldCreators: string[] = [];

  for (const c of creators) {
    if (c.status === "MISSING_W9" || c.readyToPayCents <= 0) {
      skippedHeldCreators.push(c.handle);
      continue;
    }
    disbursements.push({
      creatorId: c.creatorId,
      handle: c.handle,
      rail: c.payoutRail,
      amountCents: c.readyToPayCents,
      idempotencyKey: c.idempotencyKey,
    });
  }

  return {
    disbursements,
    skippedHeldCreators,
    totalDisbursementCents: disbursements.reduce((sum, d) => sum + d.amountCents, 0),
  };
}
