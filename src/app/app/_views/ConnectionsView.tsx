import AgencyName from "./AgencyName";
import ConnectionCard from "./ConnectionCard";
import DeliveryLog from "./DeliveryLog";
import { workspace } from "@/lib/session";
import { fetchLiveWebhookDeliveries } from "@/lib/submissions-store";
import { orgConnections } from "@/lib/org-connections";

import { SampleLoader } from "./EmptyStateCard";

export default async function ConnectionsView() {
  const [{ org }, { logs, error }, { summaries, available }] = await Promise.all([
    workspace(), fetchLiveWebhookDeliveries(), orgConnections(),
  ]);

  return (
    <>
      <div className="agency-inline"><AgencyName name={org.name} /></div>
      <div className="space-y-4 lg:space-y-6">
        {!available && (
          <p role="status" className="cr-card p-4 text-sm">
            Connections are temporarily unavailable. Try again later.
          </p>
        )}
        <div className="grid gap-4 lg:gap-x-8 lg:gap-y-6 has-[form]:items-start min-[1152px]:grid-cols-3">
          {summaries.map(summary => (
            <ConnectionCard key={summary.provider} summary={summary} available={available} />
          ))}
        </div>

        <div className="cr-card overflow-hidden bg-[var(--surface)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-5 py-4">
            <h2 className="text-sm font-semibold">Event delivery log</h2>
            <span className="text-xs tabular-nums text-[var(--text-2)]">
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
                Test a connection or review a clip in Daily QA to see delivery results here.
              </p>
              <SampleLoader />
            </div>
          ) : (
            <ul className="delivery-log divide-y divide-[var(--border)]">
              {logs.map(({ id, provider, status, eventType, timestampLabel, nextRetryLabel, httpStatus, latencyMs, attempt, summary }) => (
                <DeliveryLog key={id}
                  log={{ id, provider, status, eventType, timestampLabel, nextRetryLabel, httpStatus, latencyMs, attempt, summary }}
                  connected={summaries.some(item => item.provider === provider && item.connected)} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
