import "server-only";

import { cache } from "react";
import { z } from "zod";
import { workspace } from "./session";
import { getSupabaseAdmin } from "./supabase-admin";
import {
  getAirtableConfig, getDiscordWebhookUrl, logSubmissionToAirtable, sendDiscordQaMessage,
  type AirtableSubmissionPayload,
} from "./integrations";

const providers = ["slack", "discord", "airtable"] as const;
export type Provider = typeof providers[number];
export type ConnectionSummary = {
  provider: Provider;
  connected: boolean;
  maskedHint: string | null;
  enabled: boolean;
  updatedAt: string | null;
};

// Match the entire input before URL normalization. No ports, userinfo, query,
// fragments, path traversal, encoded separators, or custom hosts.
const slack = z.string().max(512).regex(/^https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+$/);
const discord = z.string().max(512).regex(/^https:\/\/discord(?:app)?\.com\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+$/);
const airtable = z.object({
  apiKey: z.string().max(512).regex(/^pat[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/),
  baseId: z.string().regex(/^app[A-Za-z0-9]{14}$/),
  tableName: z.string().regex(/^tbl[A-Za-z0-9]{14}$/),
});

type Row = {
  provider: Provider;
  webhook_url: string | null;
  secret_token: string | null;
  config_json: Record<string, unknown>;
  enabled: boolean;
  updated_at: string | null;
};

function hint(value: string) {
  return value.length > 12 ? "•••• " + value.slice(-4) : "••••";
}

export async function saveConnection(form: FormData) {
  const { orgId } = await workspace();
  const admin = getSupabaseAdmin();
  const provider = z.enum(providers).safeParse(form.get("provider"));
  const intent = z.enum(["save", "disconnect"]).safeParse(form.get("intent"));
  if (!provider.success || !intent.success) return { error: "Invalid connection." };
  if (!admin) return { error: "Connection storage is unavailable." };

  // A cleared, disabled row also suppresses the legacy agency fallback.
  const row: Row = {
    provider: provider.data, enabled: intent.data === "save", updated_at: new Date().toISOString(),
    webhook_url: null, secret_token: null, config_json: {},
  };
  let masked_hint = null;
  if (row.enabled && row.provider === "airtable") {
    const config = airtable.safeParse({
      apiKey: form.get("token"), baseId: form.get("baseId"), tableName: form.get("tableId"),
    });
    if (!config.success) return { error: "Enter a valid personal access token, base ID and table ID." };
    row.secret_token = config.data.apiKey;
    row.config_json = { baseId: config.data.baseId, tableId: config.data.tableName };
    masked_hint = hint(config.data.apiKey);
  } else if (row.enabled) {
    const url = (row.provider === "slack" ? slack : discord).safeParse(form.get("webhook"));
    if (!url.success) return { error: "Enter the full HTTPS webhook URL from this provider." };
    row.webhook_url = url.data;
    masked_hint = hint(url.data);
  }
  const { error } = await admin.from("org_connections").upsert(
    { ...row, org_id: orgId, masked_hint }, { onConflict: "org_id,provider" },
  );
  if (error) return { error: "Connection could not be saved. Check workspace storage and try again." };
  const summary: ConnectionSummary = {
    provider: row.provider, enabled: row.enabled, connected: row.enabled,
    maskedHint: masked_hint, updatedAt: row.updated_at,
  };
  return { error: null, summary };
}

// Request-scoped only. workspace() resolves an owned organization before any privileged read.
// Keep credentials in closures, separate from both client props and replayable payloads.
export const orgConnections = cache(async () => {
  const { orgId, agency } = await workspace();
  const admin = getSupabaseAdmin();
  const result = admin && await admin.from("org_connections")
    .select("provider,enabled,updated_at,webhook_url,secret_token,config_json")
    .eq("org_id", orgId);
  const missingTable = ["42P01", "PGRST205"].includes(result?.error?.code ?? "");
  const legacy = agency && !!result && (!result.error || missingTable);
  const rows: Row[] = result?.data ?? [];
  const find = (provider: Provider) => rows.find(row => row.provider === provider);
  const hook = (provider: "slack" | "discord") => {
    const row = find(provider);
    const value = row ? row.enabled && row.webhook_url :
      legacy && provider === "discord" && getDiscordWebhookUrl();
    return (provider === "slack" ? slack : discord).safeParse(value).data;
  };
  const discordUrl = hook("discord");
  const slackUrl = hook("slack");
  const table = find("airtable");
  const config = table ? table.enabled && airtable.safeParse({
    apiKey: table.secret_token, baseId: table.config_json.baseId, tableName: table.config_json.tableId,
  }).data : legacy && getAirtableConfig();

  const summaries: ConnectionSummary[] = providers.map(provider => {
    const value = { slack: slackUrl, discord: discordUrl, airtable: config && config.apiKey }[provider];
    const row = find(provider);
    return {
      provider, connected: !!value, enabled: row?.enabled ?? !!value,
      maskedHint: value ? hint(value) : null, updatedAt: row?.updated_at ?? null,
    };
  });
  return {
    summaries,
    available: !!result && !result.error,
    discord: discordUrl ? (payload: Omit<Parameters<typeof sendDiscordQaMessage>[0], "webhookUrl" | "fetchImpl">) =>
      sendDiscordQaMessage({ ...payload, webhookUrl: discordUrl }) : null,
    airtable: config ? (payload: AirtableSubmissionPayload) => logSubmissionToAirtable(payload, { config }) : null,
    slack: slackUrl ? async (text: string) => {
      const start = Date.now();
      try {
        const res = await fetch(slackUrl, {
          method: "POST", redirect: "error", signal: AbortSignal.timeout(5000),
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, unfurl_links: false, unfurl_media: false }),
        });
        return { ok: res.ok, httpStatus: res.status, latencyMs: Date.now() - start };
      } catch {
        return { ok: false, httpStatus: 503, latencyMs: Date.now() - start };
      }
    } : null,
  };
});
