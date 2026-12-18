"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import LocalTime from "@/components/LocalTime";
import OperatorAction from "@/components/OperatorAction";
import type { WebhookDeliveryLogItem } from "@/lib/submissions-store";

type Delivery = Pick<WebhookDeliveryLogItem, "id" | "provider" | "status" | "eventType" | "timestampLabel" |
  "nextRetryLabel" | "httpStatus" | "latencyMs" | "attempt" | "summary">;

const outcomes = new Map([
  ["qa.approve", "Clip approved"], ["qa.approved", "Clip approved"],
  ["qa.request_fix", "Fix requested"], ["qa.reject_duplicate", "Clip marked as a duplicate"],
  ["qa.request_analytics_proof", "Analytics proof requested"],
  ["qa.spark_renewal_nudge", "Spark renewal reminder"], ["qa.sample_nudge", "Sample reminder"],
  ["record.created", "Record created"], ["record.updated", "Record updated"],
  ["payout.approved", "Batch approved"],
]);

function outcome({ provider, eventType }: Delivery) {
  const event = eventType.replace(/(\.retry)+$/, "");
  if (event === "connection.test") return provider === "airtable" ? "Test record" : "Test message";
  return outcomes.get(event) ?? "Delivery update";
}

function fixHint({ provider, httpStatus }: Delivery) {
  if (httpStatus === 429) return "Too many requests. Wait a minute, then retry.";
  if (httpStatus >= 500) return "The service is temporarily unavailable. Wait a moment, then retry.";
  if (provider === "airtable") {
    if (httpStatus === 401) return "Update the Airtable connection with a valid personal access token.";
    if (httpStatus === 403) return "Check that your Airtable token can edit records in this base and table.";
    if (httpStatus === 404) return "Check the Airtable base and table IDs.";
    if (httpStatus === 422) return "Check that the column names and values match your Airtable table.";
  }
  if (provider === "slack") return "Check the Slack channel and update its webhook URL before retrying.";
  if (provider === "discord") return "Check the Discord channel and update its webhook URL before retrying.";
  return "Check the connection, then retry.";
}

export default function DeliveryLog({ log, connected }: { log: Delivery; connected: boolean }) {
  const [open, setOpen] = useState(false);
  const failed = log.status === "failed";
  const badge = failed ? "cr-pill-danger" : log.status === "delivered" ? "cr-pill-ok" : "text-xs text-[var(--text-2)]";
  const provider = log.provider.charAt(0).toUpperCase() + log.provider.slice(1).replaceAll("_", " ");
  const panel = "delivery-" + log.id;
  return (
    <li className="px-4 py-3 text-sm sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="min-w-0 grow basis-64">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-medium">{provider} · {outcome(log)}</h3>
            <span className={"ml-auto " + badge}>
              {failed ? "Failed" : log.status === "replayed" ? "Retried" : log.status === "delivered" ? "Delivered" : "Pending"}
            </span>
          </div>
          <p className="mt-1 min-h-4 text-xs text-[var(--text-muted)]"><LocalTime iso={log.timestampLabel} /></p>
          {failed && <p className="mt-2 max-w-[65ch] text-[13px] text-[var(--text-2)]">
            {connected ? fixHint(log) : `Reconnect ${provider} before retrying.`}
          </p>}
        </div>
        <div className="flex flex-wrap items-center gap-x-5 sm:min-w-44 sm:justify-end">
          {failed && (
            <OperatorAction endpoint="webhooks/simulate" payload={{ provider: log.provider, action: "replay", originalId: log.id }}>
              <button type="submit" disabled={!connected} className="cr-btn text-sm">Retry</button>
            </OperatorAction>
          )}
          <button type="button" aria-expanded={open} aria-controls={panel} onClick={() => setOpen(!open)}
            className="group inline-flex min-h-11 items-center gap-1.5 font-medium text-[var(--text-2)] pointer-fine:hover:text-[var(--text)]">
            Details
            <ChevronDown size={15} aria-hidden className="group-aria-expanded:rotate-180 motion-safe:transition-transform motion-safe:duration-[180ms] motion-safe:ease-out" />
          </button>
        </div>
      </div>
      <div id={panel} hidden={!open}>
        {open && (
          <div className="mt-2 space-y-1 text-[13px] text-[var(--text-2)] motion-safe:transition-opacity motion-safe:duration-[180ms] motion-safe:ease-out motion-safe:starting:opacity-0">
            <div className="flex flex-wrap gap-x-4 tabular-nums">
              <span>{log.httpStatus > 0 ? "HTTP " + log.httpStatus : "No response"}</span>
              <span>Attempt {log.attempt}</span>
              <span>{log.latencyMs} ms</span>
            </div>
            {log.summary && <p>{log.summary}</p>}
            {log.nextRetryLabel && <p>Suggested retry at <LocalTime iso={log.nextRetryLabel} /></p>}
          </div>
        )}
      </div>
    </li>
  );
}
