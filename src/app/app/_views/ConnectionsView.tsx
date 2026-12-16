import AgencyName from "./AgencyName";
import IntegrationMark from "@/components/IntegrationMark";
import OperatorAction from "@/components/OperatorAction";
import ConnectionDisconnectButton from "@/components/ConnectionDisconnectButton";
import Link from "next/link";
import ClientsView from "./ClientsView";
import { AlertIcon, CheckIcon, RefreshIcon } from "@/components/Icons";
import { workspace } from "@/lib/session";
import { airtableHint } from "@/lib/delivery";
import { fetchLiveWebhookDeliveries } from "@/lib/submissions-store";
import { getIntegrationEnvStatus } from "@/lib/supabase-admin";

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
      return "Airtable could not find the base or table ID. Verify AIRTABLE_BASE_ID and AIRTABLE_TABLE_NAME.";
    }
  }
  if (provider === "discord") {
    if (httpStatus === 401 || httpStatus === 404) {
      return "Discord rejected this webhook URL. Recreate the webhook in #submissions and update DISCORD_WEBHOOK_URL.";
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

function cleanEventName(eventType: string): string {
  return eventType.replace(/(\.retry)+$/, "");
}

export default async function ConnectionsView() {
  const { agency, org } = await workspace();
  const { logs, error } = await fetchLiveWebhookDeliveries();
  const env = getIntegrationEnvStatus();

  const providers = [
    {
      key: "discord" as const,
      name: "Discord #submissions",
      role: "Posts human-approved QA decisions and revision notes directly back into your creator channel.",
      envVars: "DISCORD_WEBHOOK_URL",
      configured: agency && env.discordConfigured,
      scope: "Outbound webhook (write-only to channel)",
      consequence:
        "Disconnecting Discord stops QA approvals and revision requests from posting to #submissions. Draft reviews will still save in Cadence Ops.",
    },
    {
      key: "airtable" as const,
      name: `Airtable (${env.airtableTableName})`,
      role: "Creates and updates reviewed clip records in your agency base automatically after QA decisions.",
      envVars: "AIRTABLE_API_KEY, AIRTABLE_BASE_ID",
      configured: agency && env.airtableConfigured,
      scope: `Table: ${env.airtableTableName} (data.records:read + write)`,
      consequence:
        "Disconnecting Airtable stops approved and flagged clips from syncing to your Submissions table. Past delivery history stays logged here.",
    },
  ];

  return (
    <div className="space-y-6">
      <AgencyName name={org.name} />
      {/* Integration connection cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {providers.map((p) => (
          <div key={p.key} className="cr-card min-w-0 p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <IntegrationMark name={p.key} />
                  <h2 className="text-[14px] font-semibold text-[var(--text)]">{p.name}</h2>
                </div>
                <p className="mt-1 text-[12px] leading-[1.5] text-[var(--text-2)]">{p.role}</p>
              </div>
              {!p.configured ? (
                <span className="rounded-full bg-[var(--surface-2)] px-3 py-1 text-xs text-[var(--text-2)]">Not set up</span>
              ) : logs.find(log => log.provider === p.key)?.status === "failed" ? (
                <span className="cr-pill-danger">Failing</span>
              ) : (
                <span className="rounded-full bg-[var(--surface-2)] px-3 py-1 text-xs">Connected</span>
              )}
            </div>

            <div className="mt-3.5 border-t border-[var(--border)] pt-3 text-[11px] text-[var(--text-2)]">
              <div className="font-mono text-[var(--text)]">{p.scope}</div>
              {!p.configured && (
                <p className="mt-1">
                  {agency
                    ? `Add ${p.envVars} in Vercel Environment Variables to enable live deliveries.`
                    : "Shared agency credentials are restricted to the configured primary agency organization."}
                </p>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              {p.configured ? (
                <>
                  <OperatorAction
                    endpoint="webhooks/simulate"
                    payload={{ provider: p.key, action: "simulate" }}
                  >
                    <button
                      type="submit"
                      className="cr-btn-secondary text-sm"
                    >
                      <RefreshIcon className="h-3.5 w-3.5" />
                      <span>Send test event</span>
                    </button>
                  </OperatorAction>

                  <ConnectionDisconnectButton
                    providerName={p.name}
                    envVarNames={p.envVars}
                    consequence={p.consequence}
                  />
                </>
              ) : (
                <span className="text-[12px] text-[var(--text-2)]">Waiting for credentials</span>
              )}
            </div>
          </div>
        ))}
        <div className="cr-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold">viral.app</h2>
            <span className="rounded-full bg-[var(--surface-2)] px-3 py-1 text-xs text-[var(--text-2)]">No live connection</span>
          </div>
          <Link className="cr-btn-secondary mt-4 text-sm" href="/app?view=watch">View watchlist</Link>
        </div>
        <div className="cr-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold">Wise / Dots CSV</h2>
            <span className="rounded-full bg-[var(--surface-2)] px-3 py-1 text-xs text-[var(--text-2)]">File export</span>
          </div>
          <Link className="cr-btn-secondary mt-4 text-sm" href="/app?view=payouts">Open Friday close</Link>
        </div>
      </div>

      {/* Scannable Event Delivery Log */}
      <div className="cr-card overflow-hidden bg-[var(--surface)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-5 py-3.5">
          <div>
            <h2 className="text-[14px] font-semibold text-[var(--text)]">Event delivery log</h2>
            <p className="text-[12px] text-[var(--text-2)]">
              Every Discord message and Airtable sync records its HTTP status, timing, and safe
              manual retry link.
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
              Click &ldquo;Send test event&rdquo; above or review a draft in Daily QA &amp; Radar to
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
                agency &&
                ((l.provider === "discord" && env.discordConfigured) ||
                  (l.provider === "airtable" && env.airtableConfigured));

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
                        {l.provider} · {baseEvent}
                      </span>

                      <span className="rounded-md bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--text-2)]">
                        Attempt {l.attempt}
                      </span>
                    </div>

                    <p className="mt-1.5 text-[13px] leading-[1.45] text-[var(--text-2)]">{l.summary}</p>

                    {hint && (
                      <div className="mt-2 rounded-lg border border-[var(--border)] bg-[var(--danger-soft)] px-3 py-2 text-[12px] text-[var(--danger)]">
                        <strong className="font-semibold">How to fix: </strong>
                        {hint}
                      </div>
                    )}

                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-[var(--text-2)]">
                      <span>{l.timestampLabel}</span>
                      <span>{l.latencyMs} ms</span>
                      {l.nextRetryLabel && (
                        <span className="text-[var(--text-2)]">
                          Next suggested retry: {l.nextRetryLabel}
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
