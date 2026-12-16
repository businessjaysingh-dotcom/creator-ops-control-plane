import "server-only";

import { retryMetadata } from "./delivery";
import type { orgConnections } from "./org-connections";
import { recipients, type Line } from "./payout-close";
import { computeLedgerIdempotencyKey } from "./payout-engine";
import {
  insertWebhookDeliveryLog, markWebhookDeliveryReplayed, type WebhookDeliveryDbRow,
} from "./submissions-store";

type Sender = NonNullable<Awaited<ReturnType<typeof orgConnections>>["slack"]>;
type Message = { text: string; summary: string };

function plain(value: string) {
  return value.trim().replace(/\s+/g, " ").replaceAll("\u2014", "-");
}

function slackText(value: string) {
  return value
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function qaMessage(clip: {
  clip_title: string;
  creator_handle: string | null;
  client_name: string | null;
}, action: "approve" | "request_fix", note?: string): Message {
  const decision = action === "approve" ? "Approved" : "Fix requested";
  const creator = plain(clip.creator_handle || "@creator");
  const campaign = plain(clip.client_name || "Unassigned campaign");
  const title = plain(clip.clip_title);
  const lines = [`Daily QA · ${decision}`, `${title} · ${creator} · ${campaign}`];
  if (action === "request_fix" && note?.trim()) lines.push("Requested change: " + plain(note));
  return { text: lines.map(slackText).join("\n"), summary: `${decision} · ${creator} · ${title}` };
}

export function payoutMessage(period: string, lines: Line[]): Message {
  const people = recipients(lines);
  const ready = people.filter(person => person.ready > 0 && person.held === 0);
  const held = people.filter(person => person.held > 0).length;
  const cents = ready.reduce((sum, person) => sum + person.ready, 0);
  const amount = (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
  const summary = `Friday payout approved · ${ready.length} ready · ${amount} USD · ${held} held`;
  return {
    summary,
    text: [
      "Friday Payout Close · Batch approved",
      slackText(plain(period)),
      `${ready.length} ${ready.length === 1 ? "creator" : "creators"} ready for ${amount} USD. ${held} with held earnings.`,
      "Open Friday Payout Close in Cadence Ops to export the CSV.",
    ].join("\n"),
  };
}

// The URL stays in the server-only sender. Replays use the current destination
// and the exact saved text, never destination fields supplied by the caller.
export async function deliverSlack(send: Sender, input: Message & {
  eventType: string;
  eventId: string;
  submissionId?: string | null;
  parent?: WebhookDeliveryDbRow;
}) {
  const { parent, text, summary, eventType, eventId, submissionId } = input;
  // Conditional update claims a failed parent once, even on simultaneous retries.
  if (parent) await markWebhookDeliveryReplayed(parent.id);
  const result = await send(text);
  return insertWebhookDeliveryLog({
    provider: "slack",
    ...(parent ? retryMetadata(parent) : { eventType }),
    idempotencyKey: computeLedgerIdempotencyKey(["slack", parent ? "retry" : eventType, eventId]),
    submissionId,
    httpStatus: result.httpStatus,
    latencyMs: result.latencyMs,
    status: result.ok ? (parent ? "replayed" : "delivered") : "failed",
    summary,
    requestPayload: { text },
  });
}
