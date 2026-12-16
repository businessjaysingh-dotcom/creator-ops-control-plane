import AgencyName from "./AgencyName";
import ConnectionCard from "./ConnectionCard";
import OperatorAction from "@/components/OperatorAction";
import Link from "next/link";
import ClientsView from "./ClientsView";
import { AlertIcon, CheckIcon, RefreshIcon } from "@/components/Icons";
import { workspace } from "@/lib/session";
import { airtableHint } from "@/lib/delivery";
import { fetchLiveWebhookDeliveries } from "@/lib/submissions-store";
import { orgConnections } from "@/lib/org-connections";

import { SampleLoader } from "./EmptyStateCard";
function deliveryStatusPill(status: string): { label: string; cls: string } {
  if (status === "delivered") {
    return {
      label: "Delivered",
      cls: "bg-[var(--surface-2)] text-[var(--text-2)]",
    };
  }
  if (status === "replayed") {
    return {
      label: "Replayed",
      cls: "bg-[var(--surface-2)] text-[var(--text-2)]",
    };
  }
  if (status === "failed") {
    return {
      label: "Failed",
      cls: "cr-pill-danger",
    };
  }
  return {
    label: "Pending",
    cls: "bg-[var(--surface-2)] text-[var(--text-2)]",
  };
}

function deliveryErrorHint(provider: string, httpStatus: number): string {
  if (provider === "airtable") {
    const baseHint = airtableHint(httpStatus);
    if (baseHint) return baseHint;
    if (httpStatus === 422) {
      return "Airtable rejected a column name or value. Confirm the Submissions table columns match your field mapping.";
    }
    if (httpStatus === 404) {
      return "Airtable could not find the base or table ID. Check the base and table IDs above.";
    }
  }
  if (provider === "slack") {
    if (httpStatus === 429) return "Slack is rate limiting messages. Wait a minute before retrying.";
    if (httpStatus >= 400 && httpStatus < 500) {
      return "Check the Slack channel and incoming webhook. Update the connection before retrying.";
    }
  }
  if (provider === "discord") {
    if (httpStatus === 401 || httpStatus === 404) {
      return "Discord rejected this webhook URL. Update your Discord connection with a new webhook.";
    }
    if (httpStatus === 429) {
      return "Discord rate-limited requests briefly. Wait a minute, then click Retry.";
    }
  }
  if (httpStatus >= 500) {
    return "Temporary upstream server error. Wait a moment, then click Retry.";
  }
  return "";
}

function logTime(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.valueOf()) ? iso : date.toISOString().slice(0, 19).replace("T", " ") + " UTC";
}

function cleanEventName(eventType: string): string {
  return eventType.replace(/(\.retry)+$/, "");
}

export default async function ConnectionsView() {
  const [{ org }, { logs, error }, { summaries, available }] = await Promise.all([
    workspace(), fetchLiveWebhookDeliveries(), orgConnections(),
  ]);

  return (
    <div className="space-y-4">
      <AgencyName name={org.name} />
      {!available && (
        <p role="status" className="cr-card p-4 text-sm">
          Connection storage is unavailable. Ask your administrator to check migration 007 and server configuration.
        </p>
      )}
      <div className="grid gap-3 md:grid-cols-3">
        {summaries.map(summary => (
          <ConnectionCard key={summary.provider} summary={summary} available={available} />
        ))}
      </div>

      {/* Scannable Event Delivery Log */}
      <div className="cr-card overflow-hidden bg-[var(--surface)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-5 py-3.5">
          <div>
            <h2 className="text-[14px] font-semibold text-[var(--text)]">Event delivery log</h2>
            <p className="text-[12px] text-[var(--text-2)]">
              Review delivery times and HTTP status, then retry failed events.
            </p>
          </div>
          <span className="font-mono text-[11px] text-[var(--text-2)]">
            {logs.length} event{logs.length === 1 ? "" : "s"}
          </span>
        </div>

        {error ? (
          <div className="p-5 text-[13px] font-medium text-[var(--danger)]">
            Unable to load delivery logs right now.
          </div>
        ) : !logs.length ? (
          <div className="px-6 py-8 text-center">
            <h3 className="text-[14px] font-semibold text-[var(--text)]">No deliveries recorded yet</h3>
            <p className="mx-auto mt-1 max-w-[440px] text-[13px] text-[var(--text-2)]">
              Test a connection above or review a draft in Daily QA &amp; Radar to
              see live HTTP responses logged here.
            </p>
            <SampleLoader />
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {logs.map((l) => {
              const pill = deliveryStatusPill(l.status);
              const baseEvent = cleanEventName(l.eventType);
              const hint = l.status === "failed" ? deliveryErrorHint(l.provider, l.httpStatus) : "";
              const canRetry =
                l.status === "failed" &&
                summaries.some(item => item.provider === l.provider && item.connected);

              return (
                <div
                  key={l.id}
                  className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-start lg:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${pill.cls}`}
                      >
                        {l.status === "delivered" && <CheckIcon className="h-3 w-3" />}
                        {l.status === "failed" && <AlertIcon className="h-3 w-3" />}
                        <span>{pill.label}</span>
                      </span>

                      <span className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--text)]">
                        HTTP {l.httpStatus}
                      </span>

                      <span className="font-mono text-[12px] font-semibold text-[var(--text)]">
                        {l.provider.charAt(0).toUpperCase() + l.provider.slice(1)} · {baseEvent}
                      </span>

                      <span className="rounded-md bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--text-2)]">
                        Attempt {l.attempt}
                      </span>
                    </div>

                    <p className="mt-1.5 text-[13px] leading-[1.45] text-[var(--text-2)]">{l.summary}</p>

                    {hint && (
                      <div className="mt-2 rounded-lg border border-[var(--border)] bg-[var(--danger-soft)] px-3 py-2 text-[12px] text-[var(--danger)]">
                        {hint}
                      </div>
                    )}

                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-[var(--text-2)]">
                      <span>{logTime(l.timestampLabel)}</span>
                      <span>{l.latencyMs} ms</span>
                      {l.nextRetryLabel && (
                        <span className="text-[var(--text-2)]">
                          Suggested retry at {logTime(l.nextRetryLabel)}
                        </span>
                      )}
                    </div>
                  </div>

                  {canRetry && (
                    <div className="shrink-0">
                      <OperatorAction
                        endpoint="webhooks/simulate"
                        payload={{
                          provider: l.provider,
                          action: "replay",
                          originalId: l.id,
                        }}
                      >
                        <button
                          type="submit"
                          className="cr-btn text-sm"
                        >
                          <RefreshIcon className="h-3.5 w-3.5" />
                          <span>Retry</span>
                        </button>
                      </OperatorAction>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <Link className="cr-btn-secondary" href="/app?view=watch">View watchlist</Link>
        <Link className="cr-btn-secondary" href="/app?view=payouts">Wise / Dots CSV export</Link>
      </div>

      {/* Campaign payout rules */}
      <div className="space-y-3">
        <div>
          <h2 className="text-[15px] font-semibold text-[var(--text)]">Campaign payout rules</h2>
          <p className="text-[12px] text-[var(--text-2)]">
            Update monthly retainers, base clip rates, and streak bonuses per client campaign.
          </p>
        </div>
        <ClientsView edit />
      </div>
    </div>
  );
}
