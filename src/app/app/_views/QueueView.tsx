import OperatorAction from "@/components/OperatorAction";
import Link from "next/link";
import EmptyStateCard from "./EmptyStateCard";
import { AlertIcon } from "@/components/Icons";
import { intakePath } from "@/lib/intake";
import { workspace } from "@/lib/session";
import { fetchLiveSubmissions } from "@/lib/submissions-store";
import { getIntegrationEnvStatus } from "@/lib/supabase-admin";
import { assignClip } from "../actions";

function formatQaStatus(status: string): { label: string; cls: string } {
  if (status === "approved") {
    return {
      label: "Approved",
      cls: "cr-pill-ok",
    };
  }
  if (status === "revision_requested") {
    return {
      label: "Fix requested",
      cls: "rounded-full bg-[var(--surface-2)] px-2 py-1 text-xs",
    };
  }
  if (status === "rejected_duplicate") {
    return {
      label: "Rejected duplicate",
      cls: "cr-pill-danger",
    };
  }
  return {
    label: "Pending QA",
      cls: "rounded-full bg-[var(--surface-2)] px-2 py-1 text-xs text-[var(--text-2)]",
  };
}

export default async function QueueView() {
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
      <div className="rounded-xl border border-[var(--border)] bg-[var(--danger-soft)] p-5 text-[13px] font-medium text-[var(--danger)]">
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
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="hidden flex-wrap items-center justify-between gap-2 rounded-xl sm:flex border border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 text-[12px] text-[var(--text-2)]">
        <span>
          Showing latest <strong className="text-[var(--text)]">{queue.clips.length}</strong> drafts.
          Decisions save to Supabase
          {agency && env.discordConfigured && ", post feedback to Discord"}
          {agency && env.airtableConfigured && ", and sync rows to Airtable"}.
        </span>
        <Link
          href={intakePath(orgId)}
          className="font-semibold text-[var(--text)] hover:underline"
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
          <article key={c.id} className="cr-card min-w-0 p-4 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] pb-3.5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold">
                    {c.clipTitle}
                  </h2>
                  <span
                    className={badge.cls}
                  >
                    {badge.label}
                  </span>
                  {hasPrivateVideo ? (
                    <span className="text-xs text-[var(--text-2)]">
                      Private R2 Video
                    </span>
                  ) : (
                    <span className="text-xs text-[var(--text-2)]">
                      External Link
                    </span>
                  )}
                  {c.isDuplicateHash && (
                    <span className="cr-pill-danger">
                      Duplicate
                    </span>
                  )}
                </div>
                <p className="mt-1 font-mono text-[12px] text-[var(--text-2)]">
                  {c.creatorHandle} · {c.clientName} · {c.briefRef} · {c.durationLabel}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[12px] font-semibold empty:hidden">
                {c.videoUrl?.startsWith("https://") && (
                  <a
                    href={c.videoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="cr-btn-secondary"
                  >
                    Open video ↗
                  </a>
                )}
                {c.proof?.startsWith("https://") && (
                  <a
                    href={c.proof}
                    target="_blank"
                    rel="noreferrer"
                    className="cr-btn-secondary"
                  >
                    Analytics proof ↗
                  </a>
                )}
              </div>
            </div>

            {c.isDuplicateHash && c.duplicateMatchRef && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--danger-soft)] px-3 py-2 text-[12px] font-medium text-[var(--danger)]">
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
                <div className="flex flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-2)] lg:col-span-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 font-mono text-xs">
                    <span className="font-semibold text-[var(--text)]">Inline Review Player</span>
                    <span>SHA:{c.videoSha256.slice(0, 8)}</span>
                  </div>
                  <div className="grid place-items-center bg-[var(--bg)]">
                    <video
                      className="aspect-[9/16] w-full max-w-[39.375dvh] bg-[var(--bg)] object-contain"
                      controls
                      playsInline
                      preload="metadata"
                      src={"/api/videos/" + c.id}
                      aria-label={c.clipTitle}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between px-3 text-xs text-[var(--text-2)]">
                    <span>Authenticated org-scoped playback</span>
                    <a
                      href={"/api/videos/" + c.id}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-[var(--text)] hover:underline"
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
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5"
                  >
                    <summary className="cursor-pointer text-[12px] font-semibold text-[var(--text)]">
                      Transcript &amp; QA checks ({c.qaResult.passedCount}/{c.qaResult.totalChecks}{" "}
                      pass)
                    </summary>
                    <p className="mt-2 text-[13px] leading-[1.5] text-[var(--text-2)]">
                      &ldquo;{c.transcriptSnippet}&rdquo;
                    </p>
                    {c.qaResult.checks.length > 0 && (
                      <div className="mt-2.5 space-y-1.5">
                        {c.qaResult.checks.map((check) => (
                          <div
                            key={check.title}
                            className={`flex items-start justify-between gap-2 rounded-lg border px-2.5 py-2 text-[12px] ${
                              check.status === "flag"
                                ? "border-[var(--border)] bg-[var(--danger-soft)] text-[var(--text)]"
                                : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-2)]"
                            }`}
                          >
                            <div>
                              <span className="font-mono text-[11px] font-semibold text-[var(--text)]">
                                {check.timestamp}
                              </span>{" "}
                              <span className="font-semibold text-[var(--text)]">{check.title}:</span>{" "}
                              <span>{check.detail}</span>
                            </div>
                            <span
                              className={`shrink-0 font-mono text-[10px] font-semibold uppercase ${
                                  check.status === "flag" ? "text-[var(--danger)]" : "text-[var(--text-2)]"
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
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5"
                  >
                    <summary className="cursor-pointer text-[12px] font-semibold text-[var(--text)]">
                      {isAssigned
                        ? "Payout assignment (linked)"
                        : "Assign creator and campaign for Friday payouts"}
                    </summary>
                    <div className="mt-2.5">
                      {creators.data.length && clients.data.length ? (
                        <form
                          action={assignClip}
                          className="flex flex-wrap items-end gap-2"
                        >
                          <input type="hidden" name="clip" value={c.id} />
                          <label className="block min-w-0 grow text-xs text-[var(--text-2)]">
                            Creator
                            <select
                              required
                              aria-label="Creator"
                              name="creator"
                              defaultValue={c.creatorId}
                              className="cr-input block w-full"
                            >
                              <option value="">Select creator…</option>
                              {creators.data.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.handle}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="block min-w-0 grow text-xs text-[var(--text-2)]">
                            Campaign
                            <select
                              required
                              aria-label="Campaign"
                              name="campaign"
                              defaultValue={c.campaignId ?? ""}
                              className="cr-input block w-full"
                            >
                              <option value="">Select campaign…</option>
                              {clients.data.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.client_name}
                                </option>
                              ))}
                            </select>
                          </label>
                          <button
                            type="submit"
                            className="cr-btn-secondary text-xs"
                          >
                            Save link
                          </button>
                        </form>
                      ) : (
                        <p className="text-[12px] text-[var(--text-2)]">
                          <Link
                            className="font-semibold text-[var(--text)] underline"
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
                <div className="border-t border-[var(--border)] pt-3.5">
                  <OperatorAction
                    endpoint="qa/feedback"
                    payload={{
                      clipId: c.id,
                      creatorHandle: c.creatorHandle,
                      clipTitle: c.clipTitle,
                    }}
                  >
                    <label className="block w-full min-w-0 text-xs text-[var(--text-2)]">
                      Review feedback
                      <textarea
                        required
                        minLength={4}
                        maxLength={1200}
                        rows={2}
                        name="message"
                        aria-label="Review feedback"
                        placeholder="Write plain feedback for the creator (sent to Discord and logged to Airtable)…"
                        defaultValue={c.reviewNote ?? c.qaResult.suggestedDiscordReply ?? ""}
                        className="cr-input block w-full"
                      />
                    </label>
                    <div className="flex w-full flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        name="action"
                        value="approve"
                        className="cr-btn text-sm"
                      >
                        Approve
                      </button>
                      <button
                        type="submit"
                        name="action"
                        value="request_fix"
                        className="cr-btn-secondary text-sm"
                      >
                        Request fix
                      </button>
                      <button
                        type="submit"
                        name="action"
                        value="reject_duplicate"
                        className="cr-btn-secondary text-xs"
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
