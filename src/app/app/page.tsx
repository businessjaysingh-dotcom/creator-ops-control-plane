import BatchClose from "@/components/BatchClose";
import { intakePath } from "@/lib/intake";
import Roster from "./Roster";
import Link from "next/link";
import { money } from "@/components/WorkspaceHeader";
import OperatorAction from "@/components/OperatorAction";
import ConnectionDisconnectButton from "@/components/ConnectionDisconnectButton";
import OnboardingChecklist from "@/components/OnboardingChecklist";
import {
  AlertIcon,
  ArrowRightIcon,
  ChartBarIcon,
  CheckIcon,
  LedgerIcon,
  PlayFrameIcon,
  PlugIcon,
  RefreshIcon,
} from "@/components/Icons";
import { workspace } from "@/lib/session";
import { weeklyAudit } from "@/lib/audit";
import { airtableHint } from "@/lib/delivery";
import {
  fetchLiveSubmissions,
  fetchLiveWebhookDeliveries,
} from "@/lib/submissions-store";
import { getIntegrationEnvStatus } from "@/lib/supabase-admin";
import {
  assignClip,
  loadSampleData,
  renewSpark,
  signOut,
  updateCampaign,
} from "./actions";

const viewMeta = {
  qa: {
    title: "Daily QA & Spark Radar",
    subtitle:
      "Review submitted creator drafts, assign creators and campaigns, and send feedback.",
    group: "qa" as const,
  },
  spark: {
    title: "Daily QA & Spark Radar",
    subtitle:
      "Track active TikTok Spark Ads codes before expiration silently pauses paid spend.",
    group: "qa" as const,
  },
  watch: {
    title: "Daily QA & Spark Radar",
    subtitle:
      "Monitor approved clips waiting to go live, held posts, and missing or privated links.",
    group: "qa" as const,
  },
  payouts: {
    title: "Friday Payout Close",
    subtitle:
      "Verify weekly creator earnings, resolve missing assignments or holds, and save draft batches.",
    group: "payouts" as const,
  },
  clients: {
    title: "Client Margin",
    subtitle:
      "Compare monthly client retainers against linked creator ledger costs recorded this month.",
    group: "clients" as const,
  },
  roster: {title:"Creators & campaigns",subtitle:"Manage creator profiles, portal access and campaign rates.", group:"roster" as const},
  connections: {
    title: "Connections & Rules",
    subtitle:
      "Check Discord and Airtable delivery health, retry failed events, and edit campaign payout rates.",
    group: "connections" as const,
  },
};

type ViewKey = keyof typeof viewMeta;

function formatQaStatus(status: string): { label: string; cls: string } {
  if (status === "approved") {
    return {
      label: "Approved",
      cls: "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]",
    };
  }
  if (status === "revision_requested") {
    return {
      label: "Fix requested",
      cls: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]",
    };
  }
  if (status === "rejected_duplicate") {
    return {
      label: "Rejected duplicate",
      cls: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]",
    };
  }
  return {
    label: "Pending QA",
    cls: "border-[#CBD5E1] bg-[#F8FAFC] text-[#334155]",
  };
}

function deliveryStatusPill(status: string): { label: string; cls: string } {
  if (status === "delivered") {
    return {
      label: "Delivered",
      cls: "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]",
    };
  }
  if (status === "replayed") {
    return {
      label: "Replayed",
      cls: "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]",
    };
  }
  if (status === "failed") {
    return {
      label: "Failed",
      cls: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]",
    };
  }
  return {
    label: "Pending",
    cls: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]",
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

function EmptyStateCard({
  title,
  description,
  primaryHref,
  primaryLabel,
  showSampleLoader,
}: {
  title: string;
  description: string;
  primaryHref?: string;
  primaryLabel?: string;
  showSampleLoader: boolean;
}) {
  return (
    <div className="editorial-panel bg-white px-6 py-10 text-center">
      <div className="mx-auto max-w-[460px]">
        <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-[#0F172A]">
          {title}
        </h2>
        <p className="mt-1.5 text-[13px] leading-[1.55] text-[#475569]">
          {description}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {primaryHref && primaryLabel && (
            <Link
              href={primaryHref}
              className="press-btn inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#1E40AF]"
            >
              <span>{primaryLabel}</span>
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </Link>
          )}

          {showSampleLoader && (
            <form action={loadSampleData}>
              <button
                type="submit"
                className="press-btn inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-[13px] font-semibold text-[#0F172A] hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
              >
                <span>Load sample data</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

async function Queue({ isWorkspaceEmpty }: { isWorkspaceEmpty: boolean }) {
  const { db, orgId, agency } = await workspace();
  const env = getIntegrationEnvStatus();
  const [queue, creators, clients] = await Promise.all([
    fetchLiveSubmissions(),
    db
      .from("creators")
      .select("id,handle")
      .eq("org_id", orgId)
      .order("handle")
      .throwOnError(),
    db
      .from("campaigns")
      .select("id,client_name")
      .eq("org_id", orgId)
      .order("client_name")
      .throwOnError(),
  ]);

  if (queue.error) {
    return (
      <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-5 text-[13px] font-medium text-[#B91C1C]">
        Unable to load submissions right now. Refresh or check your database connection.
      </div>
    );
  }

  if (!queue.clips.length) {
    return (
      <EmptyStateCard
        title="No creator drafts in the queue yet"
        description="Open Creators & campaigns to copy your agency submit link or add your roster, then review incoming clips right here."
        primaryHref={intakePath(orgId)}
        primaryLabel="Open /submit intake form"
        showSampleLoader={isWorkspaceEmpty}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-[12px] text-[#475569]">
        <span>
          Showing latest <strong className="text-[#0F172A]">{queue.clips.length}</strong> drafts.
          Decisions save to Supabase
          {agency && env.discordConfigured && ", post feedback to Discord"}
          {agency && env.airtableConfigured && ", and sync rows to Airtable"}.
        </span>
        <Link
          href={intakePath(orgId)}
          className="font-semibold text-[#1D4ED8] hover:underline"
        >
          + New submission
        </Link>
      </div>

      {queue.clips.map((c) => {
        const badge = formatQaStatus(c.qaStatus);
        const hasFlags = c.qaResult.checks.some((chk) => chk.status === "flag");
        const isAssigned = Boolean(c.creatorId && c.campaignId);
        const hasPrivateVideo = Boolean(c.videoUrl?.startsWith("r2://"));

        return (
          <article key={c.id} className="editorial-panel overflow-hidden bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] pb-3.5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-[#0F172A]">
                    {c.clipTitle}
                  </h2>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.cls}`}
                  >
                    {badge.label}
                  </span>
                  {hasPrivateVideo ? (
                    <span className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#1D4ED8]">
                      Private R2 Video
                    </span>
                  ) : (
                    <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#475569]">
                      External Link
                    </span>
                  )}
                  {c.isDuplicateHash && (
                    <span className="rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#B91C1C]">
                      Duplicate
                    </span>
                  )}
                </div>
                <p className="mt-1 font-mono text-[12px] text-[#475569]">
                  {c.creatorHandle} · {c.clientName} · {c.briefRef} · {c.durationLabel}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[12px] font-semibold">
                {c.videoUrl?.startsWith("https://") && (
                  <a
                    href={c.videoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-[#0F172A] hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
                  >
                    Open video ↗
                  </a>
                )}
                {c.proof?.startsWith("https://") && (
                  <a
                    href={c.proof}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-1.5 text-[#15803D] hover:border-[#15803D]"
                  >
                    Analytics proof ↗
                  </a>
                )}
              </div>
            </div>

            {c.isDuplicateHash && c.duplicateMatchRef && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12px] font-medium text-[#B91C1C]">
                <AlertIcon className="h-3.5 w-3.5 shrink-0" />
                <span>{c.duplicateMatchRef}</span>
              </div>
            )}

            <div
              className={
                hasPrivateVideo
                  ? "mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12"
                  : "mt-4 space-y-4"
              }
            >
              {/* Crisp Private Inline Video Player Stage (when uploaded to R2) */}
              {hasPrivateVideo && (
                <div className="flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] lg:col-span-5">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] px-3.5 py-2 font-mono text-[11px] text-[#475569]">
                    <span className="font-semibold text-[#0F172A]">Inline Review Player</span>
                    <span>SHA:{c.videoSha256.slice(0, 8)}</span>
                  </div>
                  <div className="flex flex-1 items-center justify-center bg-[#0F172A] p-3">
                    <video
                      className="max-h-[420px] w-full rounded-lg bg-black object-contain"
                      controls
                      playsInline
                      preload="metadata"
                      src={"/api/videos/" + c.id}
                      aria-label={c.clipTitle}
                    />
                  </div>
                  <div className="flex items-center justify-between border-t border-[#E2E8F0] bg-white px-3.5 py-2 text-[11px] text-[#475569]">
                    <span>Authenticated org-scoped playback</span>
                    <a
                      href={"/api/videos/" + c.id}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-[#1D4ED8] hover:underline"
                    >
                      Open full tab ↗
                    </a>
                  </div>
                </div>
              )}

              {/* QA Checks + Payout Assignment + Decision Controls */}
              <div
                className={
                  hasPrivateVideo
                    ? "flex flex-col justify-between space-y-3.5 lg:col-span-7"
                    : "space-y-4"
                }
              >
                <div
                  className={
                    hasPrivateVideo
                      ? "space-y-3"
                      : "grid grid-cols-1 gap-3 lg:grid-cols-2"
                  }
                >
                  {/* Transcript & QA checks */}
                  <details
                    open={hasFlags || hasPrivateVideo}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
                  >
                    <summary className="cursor-pointer text-[12px] font-semibold text-[#0F172A]">
                      Transcript &amp; QA checks ({c.qaResult.passedCount}/{c.qaResult.totalChecks}{" "}
                      pass)
                    </summary>
                    <p className="mt-2 text-[13px] leading-[1.5] text-[#334155]">
                      &ldquo;{c.transcriptSnippet}&rdquo;
                    </p>
                    {c.qaResult.checks.length > 0 && (
                      <div className="mt-2.5 space-y-1.5">
                        {c.qaResult.checks.map((check) => (
                          <div
                            key={check.title}
                            className={`flex items-start justify-between gap-2 rounded-lg border px-2.5 py-2 text-[12px] ${
                              check.status === "flag"
                                ? "border-[#FDE68A] bg-[#FFFBEB] text-[#78350F]"
                                : "border-[#E2E8F0] bg-white text-[#334155]"
                            }`}
                          >
                            <div>
                              <span className="font-mono text-[11px] font-semibold text-[#0F172A]">
                                {check.timestamp}
                              </span>{" "}
                              <span className="font-semibold text-[#0F172A]">{check.title}:</span>{" "}
                              <span>{check.detail}</span>
                            </div>
                            <span
                              className={`shrink-0 font-mono text-[10px] font-semibold uppercase ${
                                check.status === "flag" ? "text-[#B45309]" : "text-[#15803D]"
                              }`}
                            >
                              {check.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </details>

                  {/* Payout assignment */}
                  <details
                    open={!isAssigned}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
                  >
                    <summary className="cursor-pointer text-[12px] font-semibold text-[#0F172A]">
                      {isAssigned
                        ? "Payout assignment (linked)"
                        : "Assign creator and campaign for Friday payouts"}
                    </summary>
                    <div className="mt-2.5">
                      {creators.data.length && clients.data.length ? (
                        <form
                          action={assignClip}
                          className="flex flex-wrap items-center gap-2"
                        >
                          <input type="hidden" name="clip" value={c.id} />
                          <select
                            required
                            aria-label="Creator"
                            name="creator"
                            defaultValue={c.creatorId}
                            className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[12px] text-[#0F172A]"
                          >
                            <option value="">Select creator…</option>
                            {creators.data.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.handle}
                              </option>
                            ))}
                          </select>
                          <select
                            required
                            aria-label="Campaign"
                            name="campaign"
                            defaultValue={c.campaignId ?? ""}
                            className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[12px] text-[#0F172A]"
                          >
                            <option value="">Select campaign…</option>
                            {clients.data.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.client_name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="submit"
                            className="press-btn rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#0F172A] hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
                          >
                            Save link
                          </button>
                        </form>
                      ) : (
                        <p className="text-[12px] text-[#475569]">
                          <Link
                            className="font-semibold text-[#1D4ED8] underline"
                            href="/app?view=roster"
                          >
                            Add a creator and campaign
                          </Link>{" "}
                          to link this draft to weekly payouts.
                        </p>
                      )}
                    </div>
                  </details>
                </div>

                {/* Operator feedback & decision controls */}
                <div className="border-t border-[#E2E8F0] pt-3.5">
                  <OperatorAction
                    endpoint="qa/feedback"
                    payload={{
                      clipId: c.id,
                      creatorHandle: c.creatorHandle,
                      clipTitle: c.clipTitle,
                    }}
                  >
                    <textarea
                      required
                      minLength={4}
                      maxLength={1200}
                      rows={2}
                      name="message"
                      aria-label="Review feedback"
                      placeholder="Write plain feedback for the creator (sent to Discord and logged to Airtable)…"
                      defaultValue={c.reviewNote ?? c.qaResult.suggestedDiscordReply ?? ""}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-[13px] leading-[1.5] text-[#0F172A] focus:border-[#1D4ED8] focus:bg-white"
                    />
                    <div className="flex w-full flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        name="action"
                        value="approve"
                        className="press-btn rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-[12px] font-semibold text-white hover:bg-[#1E40AF]"
                      >
                        Approve
                      </button>
                      <button
                        type="submit"
                        name="action"
                        value="request_fix"
                        className="press-btn rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#0F172A] hover:border-[#B45309] hover:text-[#B45309]"
                      >
                        Request fix
                      </button>
                      <button
                        type="submit"
                        name="action"
                        value="reject_duplicate"
                        className="press-btn ml-auto rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[12px] font-medium text-[#475569] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                      >
                        Reject duplicate
                      </button>
                    </div>
                  </OperatorAction>
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

async function Payouts({ isWorkspaceEmpty }: { isWorkspaceEmpty: boolean }) {
  const { db, orgId } = await workspace();
  const { summary, conflictingRates, unlinked } = await weeklyAudit();
  const { data } = await db
    .from("payout_batches")
    .select("*")
    .eq("org_id", orgId)
    .order("created_at", { ascending: false })
    .throwOnError();

  const totalHeld = summary.taxHeldCents + summary.fraudHeldCents;
  const hasAnyPayoutData =
    summary.creatorCount > 0 || unlinked > 0 || data.length > 0;

  if (!hasAnyPayoutData) {
    return (
      <EmptyStateCard
        title="No approved clips ready for Friday payout"
        description="Once you approve and link creator drafts in Daily QA & Radar, their weekly payout totals and tax holds appear here automatically."
        primaryHref="/app?view=qa"
        primaryLabel="Open review queue"
        showSampleLoader={isWorkspaceEmpty}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* KPI summary strip */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="editorial-panel bg-white p-4">
          <div className="text-[12px] font-medium text-[#475569]">Weekly estimate</div>
          <div className="mt-1 font-mono text-[24px] font-semibold tabular-nums text-[#15803D]">
            {money(summary.verifiedReadyCents)}
          </div>
          <div className="mt-1 text-[12px] text-[#475569]">
            {summary.approvedVideoCount} linked approvals this week
          </div>
        </div>

        <div className="editorial-panel bg-white p-4">
          <div className="text-[12px] font-medium text-[#475569]">Held for review / tax</div>
          <div className="mt-1 font-mono text-[24px] font-semibold tabular-nums text-[#B45309]">
            {money(totalHeld)}
          </div>
          <div className="mt-1 text-[12px] text-[#475569]">
            {unlinked} approval{unlinked === 1 ? "" : "s"} awaiting creator/campaign link
          </div>
        </div>

        <div className="rounded-xl bg-[#0F172A] p-4 text-white">
          <div className="text-[12px] font-medium text-[#CBD5E1]">Active period (UTC)</div>
          <div className="mt-1 text-[16px] font-semibold">{summary.periodLabel}</div>
          <div className="mt-1.5 text-[12px] text-[#CBD5E1]">
            Live estimates can change. Approved batches below are final. No transfers are sent.
          </div>
        </div>
      </div>

      {/* Weekly creator breakdown */}
      <div className="editorial-panel overflow-hidden bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
          <div>
            <h2 className="text-[14px] font-semibold text-[#0F172A]">
              Creator payout pre-flight
            </h2>
            <p className="text-[12px] text-[#475569]">
              {summary.creatorCount} creator{summary.creatorCount === 1 ? "" : "s"} with approved
              clips in this window.
            </p>
          </div>

          {summary.creatorCount > 0 &&
            !conflictingRates &&
            !unlinked &&
            summary.totalBatchCents>0 && !data.some((b) => b.period_label === summary.periodLabel) && (
              <OperatorAction endpoint="payouts/audit" payload={{}}>
                <button
                  type="submit"
                  className="press-btn rounded-lg bg-[#1D4ED8] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#1E40AF]"
                >
                  Save draft batch
                </button>
              </OperatorAction>
            )}
        </div>

        {conflictingRates && (
          <div
            role="alert"
            className="mx-5 mt-4 flex items-center gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[12px] font-medium text-[#B91C1C]"
          >
            <AlertIcon className="h-4 w-4 shrink-0" />
            <span>
              A creator has conflicting campaign streak rates. Resolve the rates in Connections &amp;
              Rules before saving a draft batch.
            </span>
          </div>
        )}

        {unlinked > 0 && (
          <div className="mx-5 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-[12px] text-[#78350F]">
            <span>
              <strong>{unlinked}</strong> approved draft{unlinked === 1 ? "" : "s"} still need a
              linked creator and campaign before saving a draft batch.
            </span>
            <Link
              href="/app?view=qa"
              className="font-semibold text-[#B45309] hover:underline"
            >
              Link in Review queue →
            </Link>
          </div>
        )}

        <div className="divide-y divide-[#E2E8F0]">
          {!summary.creators.length ? (
            <div className="px-5 py-6 text-[13px] text-[#475569]">
              No linked creator approvals yet for {summary.periodLabel}.
            </div>
          ) : (
            summary.creators.map((c) => (
              <div key={c.creatorId} className="px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-mono text-[14px] font-semibold text-[#0F172A]">
                      {c.handle}
                    </div>
                    <p className="mt-0.5 text-[12px] text-[#475569]">{c.holdSummary}</p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-[16px] font-semibold text-[#0F172A]">
                      {money(c.readyToPayCents)}
                    </div>
                    <div className="text-[11px] text-[#475569]">ready</div>
                  </div>
                </div>

                {c.videos.length > 0 && (
                  <div className="mt-3 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]">
                    {c.videos.map((v) => (
                      <div
                        key={v.videoId}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[12px]"
                      >
                        <span className="font-medium text-[#0F172A]">{v.clipTitle}</span>
                        <span className="font-mono tabular-nums text-[#475569]">
                          {v.views.toLocaleString("en-US")} views · {money(v.baseCents)} base ·{" "}
                          {money(v.milestoneCents)} milestone
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Saved batches */}
      <div className="editorial-panel overflow-hidden bg-white">
        <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3 text-[13px] font-semibold text-[#0F172A]">
          Saved payout batches
        </div>
        <div className="divide-y divide-[#E2E8F0]">
          {!data.length ? (
            <div className="px-5 py-5 text-[13px] text-[#475569]">
              No draft batches saved yet.
            </div>
          ) : (
            data.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-[13px]"
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-semibold text-[#0F172A]">{b.period_label}</span>
                  <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 font-mono text-[11px] font-medium capitalize text-[#334155]">
                    {b.status}
                  </span>
                </div>
                <span className="font-mono font-semibold tabular-nums text-[#0F172A]">
                  {money(b.total_cents)}
                </span>
                <BatchClose batch={b} />
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

async function Campaigns({
  edit = false,
  isWorkspaceEmpty,
}: {
  edit?: boolean;
  isWorkspaceEmpty: boolean;
}) {
  const { db, orgId } = await workspace();
  const start = new Date();
  start.setUTCDate(1);
  start.setUTCHours(0, 0, 0, 0);

  const clients = await db
    .from("campaigns")
    .select("*")
    .eq("org_id", orgId)
    .throwOnError();

  if (!clients.data.length) {
    if (edit) {
      return (
        <div className="editorial-panel bg-white p-5 text-[13px] text-[#475569]">
          No client campaigns configured yet. Once a campaign is created, its monthly retainer, base
          rate, and streak bonus rules can be edited here.
        </div>
      );
    }
    return (
      <EmptyStateCard
        title="No client campaigns yet"
        description="Add a client campaign to track monthly retainer vs. creator ledger spend, or load a starter sample workspace to explore margins."
        primaryHref="/app?view=roster"
        primaryLabel="Add a campaign"
        showSampleLoader={isWorkspaceEmpty}
      />
    );
  }

  const costs = await db
    .from("ledger_entries")
    .select("amount_cents,video_submissions(campaign_id)", { count: "exact" })
    .eq("org_id", orgId)
    .gte("created_at", start.toISOString())
    .throwOnError();

  if (costs.count !== costs.data.length) {
    return (
      <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-5 text-[13px] text-[#78350F]">
        Incomplete ledger query returned. Client margins are temporarily unavailable.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {clients.data.map((c) => {
        const cost = costs.data.reduce(
          (sum, l) =>
            sum +
            ((Array.isArray(l.video_submissions)
              ? l.video_submissions[0]
              : l.video_submissions
            )?.campaign_id === c.id
              ? l.amount_cents
              : 0),
          0,
        );
        const remaining = c.monthly_retainer_cents - cost;
        const marginPct =
          c.monthly_retainer_cents > 0
            ? ((remaining / c.monthly_retainer_cents) * 100).toFixed(1)
            : "0.0";

        return (
          <article key={c.id} className="editorial-panel bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[15px] font-semibold text-[#0F172A]">{c.client_name}</h3>
              {!edit && (
                <span className="rounded-full border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#15803D]">
                  {marginPct}% margin
                </span>
              )}
            </div>

            {edit ? (
              <form
                action={updateCampaign}
                className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-4 sm:items-end"
              >
                <input type="hidden" name="id" value={c.id} />
                <label className="block">
                  <span className="block text-[11px] font-medium text-[#475569]">
                    Monthly retainer (cents)
                  </span>
                  <input
                    required
                    type="number"
                    min="0"
                    name="retainer"
                    defaultValue={c.monthly_retainer_cents}
                    className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 font-mono text-[13px] text-[#0F172A] focus:border-[#1D4ED8] focus:bg-white"
                  />
                </label>
                <label className="block">
                  <span className="block text-[11px] font-medium text-[#475569]">
                    Base clip rate (cents)
                  </span>
                  <input
                    required
                    type="number"
                    min="0"
                    name="base"
                    defaultValue={c.base_rate_cents}
                    className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 font-mono text-[13px] text-[#0F172A] focus:border-[#1D4ED8] focus:bg-white"
                  />
                </label>
                <label className="block">
                  <span className="block text-[11px] font-medium text-[#475569]">
                    Streak bonus (cents)
                  </span>
                  <input
                    required
                    type="number"
                    min="0"
                    name="bonus"
                    defaultValue={c.streak_bonus_cents}
                    className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 font-mono text-[13px] text-[#0F172A] focus:border-[#1D4ED8] focus:bg-white"
                  />
                </label>
                <button
                  type="submit"
                  className="press-btn rounded-lg bg-[#1D4ED8] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#1E40AF]"
                >
                  Save rates
                </button>
              </form>
            ) : (
              <div className="mt-3.5 grid grid-cols-1 gap-3 border-t border-[#E2E8F0] pt-3.5 sm:grid-cols-3">
                <div>
                  <div className="text-[11px] font-medium text-[#475569]">Monthly retainer</div>
                  <div className="mt-0.5 font-mono text-[16px] font-semibold tabular-nums text-[#0F172A]">
                    {money(c.monthly_retainer_cents)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-[#475569]">
                    Linked ledger costs (since {start.toISOString().slice(0, 10)} UTC)
                  </div>
                  <div className="mt-0.5 font-mono text-[16px] font-semibold tabular-nums text-[#334155]">
                    {money(cost)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-[#475569]">
                    Remaining this month
                  </div>
                  <div className="mt-0.5 font-mono text-[16px] font-semibold tabular-nums text-[#15803D]">
                    {money(remaining)}
                  </div>
                </div>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

async function Posts({
  spark,
  isWorkspaceEmpty,
}: {
  spark: boolean;
  isWorkspaceEmpty: boolean;
}) {
  const { db, orgId } = await workspace();
  const query = db
    .from("live_posts")
    .select("*,social_accounts(handle),campaigns(client_name)")
    .eq("org_id", orgId);

  const { data } = await (
    spark
      ? query.not("spark_code", "is", null).order("spark_expires_at")
      : query
          .in("status", [
            "missing_or_privated",
            "hold_for_audit",
            "approved_to_post",
          ])
          .order("created_at")
  ).throwOnError();

  if (!data.length) {
    return (
      <EmptyStateCard
        title={spark ? "No Spark Ads codes tracked yet" : "Watchlist is all clear"}
        description={
          spark
            ? "Active paid Spark Ads authorization codes and their expiration dates appear here once live posts are linked."
            : "Approved drafts waiting to be published, held posts, and missing or privated videos will show up here automatically."
        }
        primaryHref="/app?view=qa"
        primaryLabel="Back to review queue"
        showSampleLoader={isWorkspaceEmpty}
      />
    );
  }

  return (
    <div className="space-y-3.5">
      {data.map((post) => (
        <article key={post.id} className="editorial-panel bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-[#0F172A]">
                {post.social_accounts?.handle ?? "Unassigned handle"} ·{" "}
                {post.campaigns?.client_name ?? "Unassigned campaign"}
              </h2>
              <p className="mt-0.5 font-mono text-[12px] text-[#475569]">
                Status: {post.status.replaceAll("_", " ")} · Added {post.created_at.slice(0, 10)}
              </p>
            </div>
            {post.post_url?.startsWith("https://") && (
              <a
                href={post.post_url}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#0F172A] hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
              >
                Open post ↗
              </a>
            )}
          </div>

          {spark && (
            <form
              className="mt-4 flex flex-wrap items-end gap-3 border-t border-[#E2E8F0] pt-4"
              action={renewSpark}
            >
              <input type="hidden" name="id" value={post.id} />
              <label className="block">
                <span className="block text-[11px] font-medium text-[#475569]">Spark code</span>
                <input
                  name="code"
                  required
                  defaultValue={post.spark_code}
                  className="mt-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 font-mono text-[12px] text-[#0F172A] focus:border-[#1D4ED8] focus:bg-white"
                />
              </label>
              <label className="block">
                <span className="block text-[11px] font-medium text-[#475569]">
                  Expires (UTC)
                </span>
                <input
                  type="date"
                  name="expiry"
                  required
                  defaultValue={post.spark_expires_at?.slice(0, 10)}
                  className="mt-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 font-mono text-[12px] text-[#0F172A] focus:border-[#1D4ED8] focus:bg-white"
                />
              </label>
              <button
                type="submit"
                className="press-btn rounded-lg bg-[#1D4ED8] px-3.5 py-1.5 text-[12px] font-semibold text-white hover:bg-[#1E40AF]"
              >
                Update code
              </button>
            </form>
          )}
        </article>
      ))}
    </div>
  );
}

async function Connections({ isWorkspaceEmpty }: { isWorkspaceEmpty: boolean }) {
  const { agency } = await workspace();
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
      {/* Integration connection cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {providers.map((p) => (
          <div key={p.key} className="editorial-panel bg-white p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      p.configured ? "bg-[#15803D]" : "bg-[#B45309]"
                    }`}
                  />
                  <h2 className="text-[14px] font-semibold text-[#0F172A]">{p.name}</h2>
                </div>
                <p className="mt-1 text-[12px] leading-[1.5] text-[#475569]">{p.role}</p>
              </div>
              <span
                className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  p.configured
                    ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]"
                    : "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]"
                }`}
              >
                {p.configured ? "Connected" : "Not configured"}
              </span>
            </div>

            <div className="mt-3.5 border-t border-[#E2E8F0] pt-3 text-[11px] text-[#475569]">
              <div className="font-mono text-[#0F172A]">{p.scope}</div>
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
                      className="press-btn inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#0F172A] hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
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
                <span className="text-[12px] text-[#475569]">Waiting for credentials</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Scannable Event Delivery Log */}
      <div className="editorial-panel overflow-hidden bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
          <div>
            <h2 className="text-[14px] font-semibold text-[#0F172A]">Event delivery log</h2>
            <p className="text-[12px] text-[#475569]">
              Every Discord message and Airtable sync records its HTTP status, timing, and safe
              manual retry link.
            </p>
          </div>
          <span className="font-mono text-[11px] text-[#475569]">
            {logs.length} event{logs.length === 1 ? "" : "s"}
          </span>
        </div>

        {error ? (
          <div className="p-5 text-[13px] font-medium text-[#B91C1C]">
            Unable to load delivery logs right now.
          </div>
        ) : !logs.length ? (
          <div className="px-6 py-8 text-center">
            <h3 className="text-[14px] font-semibold text-[#0F172A]">No deliveries recorded yet</h3>
            <p className="mx-auto mt-1 max-w-[440px] text-[13px] text-[#475569]">
              Click &ldquo;Send test event&rdquo; above or review a draft in Daily QA &amp; Radar to
              see live HTTP responses logged here.
            </p>
            {isWorkspaceEmpty && (
              <div className="mt-4 flex justify-center">
                <form action={loadSampleData}>
                  <button
                    type="submit"
                    className="press-btn rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-[12px] font-semibold text-[#0F172A] hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
                  >
                    Load sample data
                  </button>
                </form>
              </div>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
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

                      <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0F172A]">
                        HTTP {l.httpStatus}
                      </span>

                      <span className="font-mono text-[12px] font-semibold text-[#0F172A]">
                        {l.provider} · {baseEvent}
                      </span>

                      <span className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#475569]">
                        Attempt {l.attempt}
                      </span>
                    </div>

                    <p className="mt-1.5 text-[13px] leading-[1.45] text-[#334155]">{l.summary}</p>

                    {hint && (
                      <div className="mt-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12px] text-[#991B1B]">
                        <strong className="font-semibold">How to fix: </strong>
                        {hint}
                      </div>
                    )}

                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-[#475569]">
                      <span>{l.timestampLabel}</span>
                      <span>{l.latencyMs} ms</span>
                      {l.nextRetryLabel && (
                        <span className="text-[#B45309]">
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
                          className="press-btn inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-1.5 text-[12px] font-semibold text-white hover:bg-[#1E40AF]"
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
          <h2 className="text-[15px] font-semibold text-[#0F172A]">Campaign payout rules</h2>
          <p className="text-[12px] text-[#475569]">
            Update monthly retainers, base clip rates, and streak bonuses per client campaign.
          </p>
        </div>
        <Campaigns edit isWorkspaceEmpty={isWorkspaceEmpty} />
      </div>
    </div>
  );
}

export default async function AppPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { db, org, orgId, user, agency } = await workspace();
  const { view } = await searchParams;
  const active: ViewKey =
    view && Object.hasOwn(viewMeta, view) ? (view as ViewKey) : "qa";
  const currentMeta = viewMeta[active];
  const env = getIntegrationEnvStatus();
  const sharePath = intakePath(orgId);
  const sevenDaysIso = new Date(Date.now() + 7 * 86400 * 1000).toISOString();

  // Lightweight live org counts for sidebar badges, onboarding checklist, and QA summary strip
  const [
    pendingSubs,
    approvedSubs,
    revisionSubs,
    expiringSparks,
    failedDeliveries,
    totalDeliveries,
    campaignsCount,
    totalSubsCount,
    creatorCount,
  ] = await Promise.all([
    db
      .from("video_submissions")
      .select("id", { count: "exact", head: true })
      .eq("org_id", orgId)
      .eq("qa_status", "pending_qa"),
    db
      .from("video_submissions")
      .select("id", { count: "exact", head: true })
      .eq("org_id", orgId)
      .eq("qa_status", "approved"),
    db
      .from("video_submissions")
      .select("id", { count: "exact", head: true })
      .eq("org_id", orgId)
      .eq("qa_status", "revision_requested"),
    db
      .from("live_posts")
      .select("id", { count: "exact", head: true })
      .eq("org_id", orgId)
      .not("spark_code", "is", null)
      .lte("spark_expires_at", sevenDaysIso),
    db
      .from("webhook_deliveries")
      .select("id", { count: "exact", head: true })
      .eq("org_id", orgId)
      .eq("status", "failed"),
    db
      .from("webhook_deliveries")
      .select("id", { count: "exact", head: true })
      .eq("org_id", orgId),
    db.from("campaigns").select("id", { count: "exact", head: true }).eq("org_id", orgId),
    db
      .from("video_submissions")
      .select("id", { count: "exact", head: true })
      .eq("org_id", orgId),
    db.from("creators").select("id", { count: "exact", head: true }).eq("org_id", orgId),
  ]);

  const pendingCount = pendingSubs.count ?? 0;
  const approvedCount = approvedSubs.count ?? 0;
  const revisionCount = revisionSubs.count ?? 0;
  const expiringSparkCount = expiringSparks.count ?? 0;
  const failedCount = failedDeliveries.count ?? 0;
  const hasCampaign = (campaignsCount.count ?? 0) > 0;
  const hasCreator = (creatorCount.count ?? 0) > 0;
  const hasSubmission = (totalSubsCount.count ?? 0) > 0;
  const hasConnection =
    (agency && (env.discordConfigured || env.airtableConfigured)) ||
    (totalDeliveries.count ?? 0) > 0;
  const isWorkspaceEmpty = !hasSubmission && !hasCreator && !hasCampaign;
  const rosterTotal = (creatorCount.count ?? 0) + (campaignsCount.count ?? 0);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A] lg:flex-row">
      {/* Linear-style Dimmed Left Sidebar */}
      <aside className="flex w-full shrink-0 flex-col justify-between border-b border-[#E2E8F0] bg-[#F1F5F9] lg:w-[252px] lg:border-r lg:border-b-0">
        <div>
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-4">
            <Link href="/" className="flex min-w-0 items-center gap-2.5" translate="no">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1D4ED8] font-mono text-[12px] font-bold tracking-tight text-white">
                CO
              </span>
              <div className="min-w-0">
                <div className="truncate text-[13px] font-semibold leading-tight text-[#0F172A]">
                  {org.name}
                </div>
                <div className="truncate font-mono text-[10px] text-[#475569]">
                  {user.email ?? "Agency workspace"}
                </div>
              </div>
            </Link>
            <span className="shrink-0 rounded-full border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#15803D]">
              RLS
            </span>
          </div>

          <nav
            className="flex flex-row gap-1 overflow-x-auto p-2.5 lg:flex-col"
            aria-label="Workspace navigation"
          >
            <Link
              href="/app?view=qa"
              aria-current={currentMeta.group === "qa" ? "page" : undefined}
              className={`press-btn flex shrink-0 items-center justify-between gap-2 rounded-lg px-3 py-2 text-[13px] font-medium ${
                currentMeta.group === "qa"
                  ? "bg-white text-[#0F172A] shadow-xs ring-1 ring-[#E2E8F0]"
                  : "text-[#475569] hover:bg-white/60 hover:text-[#0F172A]"
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <PlayFrameIcon
                  className={`h-4 w-4 ${
                    currentMeta.group === "qa" ? "text-[#1D4ED8]" : "text-[#64748B]"
                  }`}
                />
                <span>Daily QA &amp; Radar</span>
              </span>
              {pendingCount > 0 && (
                <span className="rounded-full bg-[#FFFBEB] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#B45309]">
                  {pendingCount}
                </span>
              )}
            </Link>

            <Link
              href="/app?view=payouts"
              aria-current={currentMeta.group === "payouts" ? "page" : undefined}
              className={`press-btn flex shrink-0 items-center justify-between gap-2 rounded-lg px-3 py-2 text-[13px] font-medium ${
                currentMeta.group === "payouts"
                  ? "bg-white text-[#0F172A] shadow-xs ring-1 ring-[#E2E8F0]"
                  : "text-[#475569] hover:bg-white/60 hover:text-[#0F172A]"
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <LedgerIcon
                  className={`h-4 w-4 ${
                    currentMeta.group === "payouts" ? "text-[#1D4ED8]" : "text-[#64748B]"
                  }`}
                />
                <span>Friday Payout Close</span>
              </span>
            </Link>

            <Link
              href="/app?view=clients"
              aria-current={currentMeta.group === "clients" ? "page" : undefined}
              className={`press-btn flex shrink-0 items-center justify-between gap-2 rounded-lg px-3 py-2 text-[13px] font-medium ${
                currentMeta.group === "clients"
                  ? "bg-white text-[#0F172A] shadow-xs ring-1 ring-[#E2E8F0]"
                  : "text-[#475569] hover:bg-white/60 hover:text-[#0F172A]"
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <ChartBarIcon
                  className={`h-4 w-4 ${
                    currentMeta.group === "clients" ? "text-[#1D4ED8]" : "text-[#64748B]"
                  }`}
                />
                <span>Client Margin</span>
              </span>
              {(campaignsCount.count ?? 0) > 0 && (
                <span className="font-mono text-[11px] text-[#64748B]">
                  {campaignsCount.count}
                </span>
              )}
            </Link>

            <Link
              href="/app?view=roster"
              aria-current={active === "roster" ? "page" : undefined}
              className={`press-btn flex shrink-0 items-center justify-between gap-2 rounded-lg px-3 py-2 text-[13px] font-medium ${
                active === "roster"
                  ? "bg-white text-[#0F172A] shadow-xs ring-1 ring-[#E2E8F0]"
                  : "text-[#475569] hover:bg-white/60 hover:text-[#0F172A]"
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <LedgerIcon
                  className={`h-4 w-4 ${
                    active === "roster" ? "text-[#1D4ED8]" : "text-[#64748B]"
                  }`}
                />
                <span>Creators &amp; campaigns</span>
              </span>
              {rosterTotal > 0 && (
                <span className="font-mono text-[11px] text-[#64748B]">{rosterTotal}</span>
              )}
            </Link>
            <Link
              href="/app?view=connections"
              aria-current={currentMeta.group === "connections" ? "page" : undefined}
              className={`press-btn flex shrink-0 items-center justify-between gap-2 rounded-lg px-3 py-2 text-[13px] font-medium ${
                currentMeta.group === "connections"
                  ? "bg-white text-[#0F172A] shadow-xs ring-1 ring-[#E2E8F0]"
                  : "text-[#475569] hover:bg-white/60 hover:text-[#0F172A]"
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <PlugIcon
                  className={`h-4 w-4 ${
                    currentMeta.group === "connections" ? "text-[#1D4ED8]" : "text-[#64748B]"
                  }`}
                />
                <span>Connections &amp; Rules</span>
              </span>
              {failedCount > 0 ? (
                <span className="rounded-full bg-[#FEF2F2] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#B91C1C]">
                  {failedCount} err
                </span>
              ) : (
                <span className="font-mono text-[10px] font-semibold text-[#15803D]">OK</span>
              )}
            </Link>
          </nav>
        </div>

        {/* Sidebar footer actions */}
        <div className="hidden space-y-2 border-t border-[#E2E8F0] p-3 text-[12px] lg:block">
          <Link
            href={intakePath(orgId)}
            className="press-btn flex items-center justify-between rounded-lg bg-[#1D4ED8] px-3 py-2 font-semibold text-white hover:bg-[#1E40AF]"
          >
            <span>+ Creator intake form</span>
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/portal"
            className="press-btn flex items-center justify-between rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-medium text-[#0F172A] hover:border-[#1D4ED8]"
          >
            <span>Creator portal</span>
            <ArrowRightIcon className="h-3.5 w-3.5 text-[#1D4ED8]" />
          </Link>
          <div className="flex items-center justify-between px-1 pt-1 text-[11px] text-[#475569]">
            <Link href="/" className="hover:text-[#0F172A] hover:underline">
              Overview
            </Link>
            <form action={signOut}>
              <button
                type="submit"
                className="font-medium text-[#475569] hover:text-[#0F172A] hover:underline"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* Main Work Area */}
      <main className="min-w-0 flex-1">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-6 py-4">
          <div>
            <h1 className="text-[19px] font-bold tracking-[-0.02em] text-[#0F172A]">
              {currentMeta.title}
            </h1>
            <p className="mt-0.5 text-[13px] text-[#475569]">{currentMeta.subtitle}</p>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <Link
              href={intakePath(orgId)}
              className="rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-[12px] font-semibold text-white"
            >
              + Submit
            </Link>
            <form action={signOut}>
              <button
                type="submit"
                className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-[12px] font-medium text-[#0F172A]"
              >
                Sign out
              </button>
            </form>
          </div>
        </header>

        <div className="mx-auto max-w-[1120px] p-5 sm:p-6">
          {/* Guided Agency Onboarding Checklist (live org progress; collapsible/dismissible once done) */}
          <OnboardingChecklist
            orgId={orgId}
            hasCampaign={hasCampaign}
            hasCreator={hasCreator}
            hasSubmission={hasSubmission}
            hasConnection={hasConnection}
            intakePath={sharePath}
          />

          {/* At-a-glance status summary strip + compact sub-tabs inside Daily QA & Radar */}
          {currentMeta.group === "qa" && (
            <div className="mb-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Link
                  href="/app?view=qa"
                  className="editorial-panel bg-white px-4 py-3 transition-colors hover:border-[#CBD5E1]"
                >
                  <div className="text-[11px] font-medium text-[#475569]">Needs review</div>
                  <div
                    className={`mt-1 font-mono text-[20px] font-semibold tabular-nums ${
                      pendingCount > 0 ? "text-[#B45309]" : "text-[#0F172A]"
                    }`}
                  >
                    {pendingCount}
                  </div>
                </Link>

                <Link
                  href="/app?view=qa"
                  className="editorial-panel bg-white px-4 py-3 transition-colors hover:border-[#CBD5E1]"
                >
                  <div className="text-[11px] font-medium text-[#475569]">Approved clips</div>
                  <div className="mt-1 font-mono text-[20px] font-semibold tabular-nums text-[#15803D]">
                    {approvedCount}
                  </div>
                </Link>

                <Link
                  href="/app?view=qa"
                  className="editorial-panel bg-white px-4 py-3 transition-colors hover:border-[#CBD5E1]"
                >
                  <div className="text-[11px] font-medium text-[#475569]">Fix requested</div>
                  <div className="mt-1 font-mono text-[20px] font-semibold tabular-nums text-[#334155]">
                    {revisionCount}
                  </div>
                </Link>

                <Link
                  href="/app?view=spark"
                  className={`editorial-panel px-4 py-3 transition-colors ${
                    expiringSparkCount > 0
                      ? "border-[#FECACA] bg-[#FEF2F2]/50 hover:border-[#B91C1C]"
                      : "bg-white hover:border-[#CBD5E1]"
                  }`}
                >
                  <div className="text-[11px] font-medium text-[#475569]">Spark codes ≤ 7d</div>
                  <div
                    className={`mt-1 font-mono text-[20px] font-semibold tabular-nums ${
                      expiringSparkCount > 0 ? "text-[#B91C1C]" : "text-[#0F172A]"
                    }`}
                  >
                    {expiringSparkCount}
                  </div>
                </Link>
              </div>

              <div className="inline-flex flex-wrap gap-1 rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] p-1">
                <Link
                  href="/app?view=qa"
                  aria-current={active === "qa" ? "page" : undefined}
                  className={`press-btn inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[12px] font-semibold ${
                    active === "qa"
                      ? "bg-white text-[#0F172A] shadow-xs ring-1 ring-[#E2E8F0]"
                      : "text-[#475569] hover:text-[#0F172A]"
                  }`}
                >
                  <span>Review Queue</span>
                  {pendingCount > 0 && (
                    <span className="rounded-full bg-[#FFFBEB] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#B45309]">
                      {pendingCount}
                    </span>
                  )}
                </Link>
                <Link
                  href="/app?view=spark"
                  aria-current={active === "spark" ? "page" : undefined}
                  className={`press-btn inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[12px] font-semibold ${
                    active === "spark"
                      ? "bg-white text-[#0F172A] shadow-xs ring-1 ring-[#E2E8F0]"
                      : "text-[#475569] hover:text-[#0F172A]"
                  }`}
                >
                  <span>Spark Expiry Radar</span>
                  {expiringSparkCount > 0 && (
                    <span className="rounded-full bg-[#FEF2F2] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#B91C1C]">
                      {expiringSparkCount}
                    </span>
                  )}
                </Link>
                <Link
                  href="/app?view=watch"
                  aria-current={active === "watch" ? "page" : undefined}
                  className={`press-btn rounded-lg px-3.5 py-1.5 text-[12px] font-semibold ${
                    active === "watch"
                      ? "bg-white text-[#0F172A] shadow-xs ring-1 ring-[#E2E8F0]"
                      : "text-[#475569] hover:text-[#0F172A]"
                  }`}
                >
                  Watchlist
                </Link>
              </div>
            </div>
          )}

          {active === "qa" && <Queue isWorkspaceEmpty={isWorkspaceEmpty} />}
          {active === "payouts" && <Payouts isWorkspaceEmpty={isWorkspaceEmpty} />}
          {active === "clients" && <Campaigns isWorkspaceEmpty={isWorkspaceEmpty} />}
          {(active === "spark" || active === "watch") && (
            <Posts spark={active === "spark"} isWorkspaceEmpty={isWorkspaceEmpty} />
          )}
          {active === "roster" && <Roster/>}
          {active === "connections" && <Connections isWorkspaceEmpty={isWorkspaceEmpty} />}
        </div>
      </main>
    </div>
  );
}
