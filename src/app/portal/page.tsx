import { revalidatePath } from "next/cache";
import { z } from "zod";
import { session } from "@/lib/session";
import WorkspaceHeader, { money } from "@/components/WorkspaceHeader";
import { AlertIcon, CheckIcon, LockIcon } from "@/components/Icons";
import EarningsRefresh from "./EarningsRefresh";

interface Profile {
  id: string;
  handle: string;
  agency: string;
  days: number;
  target: number;
  tax: string;
  clips: { id: string; title: string; status: string; proof: string | null }[];
  entries: {
    id: string;
    clip: string | null;
    amount: number;
    type: string;
    status: string;
    period: string | null;
  }[];
}

async function saveProof(form: FormData) {
  "use server";
  const { db } = await session();
  const { data, error } = await db.rpc("cadence_proof", {
    clip: z.string().uuid().parse(form.get("clip")),
    link: z
      .string()
      .url()
      .startsWith("https://")
      .max(2048)
      .parse(form.get("link")),
  });
  if (error || !data) throw new Error("Could not save proof.");
  revalidatePath("/portal");
}

function taxPill(tax: string): { label: string; cls: string } {
  if (tax === "verified") {
    return {
      label: "Tax form verified",
      cls: "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]",
    };
  }
  if (tax === "pending") {
    return {
      label: "Tax form pending",
      cls: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]",
    };
  }
  return {
    label: "W-9 / tax form missing",
    cls: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]",
  };
}

function clipStatusPill(status: string): { label: string; cls: string } {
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

function entryStatusPill(status: string): { label: string; cls: string } {
  if (status === "paid") {
    return {
      label: "Paid",
      cls: "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]",
    };
  }
  if (status === "approved" || status === "ready") {
    return {
      label: "Approved · payable",
      cls: "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]",
    };
  }
  return {
    label: status.replaceAll("_", " "),
    cls: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]",
  };
}

export default async function PortalPage() {
  const { db, user } = await session();
  const { data, error } = await db.rpc("cadence_portal");
  const profiles: Profile[] = data ?? [];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <EarningsRefresh userId={user.id} />
      <WorkspaceHeader name={user.email ?? ""} />

      <main className="mx-auto max-w-[960px] px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[26px] font-bold tracking-[-0.03em] text-[#0F172A]">
              Creator portal
            </h1>
            <p className="mt-1 text-[14px] text-[#475569]">
              Track your submitted drafts, upload analytics proof links, and view posted weekly
              earnings. To submit a new draft, use the intake link your agency shared with you.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3 py-1 font-mono text-[11px] font-medium text-[#475569]">
            <LockIcon className="h-3.5 w-3.5 text-[#15803D]" />
            <span>Email-verified portal</span>
          </span>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-5 text-[13px] font-medium text-[#B91C1C]"
          >
            <AlertIcon className="h-4 w-4 shrink-0" />
            <span>Could not load your portal right now. Try refreshing in a moment.</span>
          </div>
        )}

        {!error && !profiles.length && (
          <div className="editorial-card bg-white px-6 py-10 text-center">
            <div className="mx-auto max-w-[480px]">
              <h2 className="text-[16px] font-semibold text-[#0F172A]">
                No creator profile linked to {user.email} yet
              </h2>
              <p className="mt-2 text-[13px] leading-[1.6] text-[#475569]">
                Make sure your email is confirmed and ask your agency to add this exact email
                address under <strong>Creators &amp; campaigns</strong>. Your drafts and earnings
                will appear here automatically once linked.
              </p>
            </div>
          </div>
        )}

        <div className="space-y-6">
          {profiles.map((profile) => {
            const tax = taxPill(profile.tax);
            const approvedTotal = profile.entries
              .filter((e) => e.status === "approved" || e.status === "paid" || e.status === "ready")
              .reduce((sum, e) => sum + e.amount, 0);
            const heldTotal = profile.entries
              .filter((e) => e.status !== "approved" && e.status !== "paid" && e.status !== "ready")
              .reduce((sum, e) => sum + e.amount, 0);
            const targetDays = Math.max(1, profile.target || 21);
            const streakBlocks = Math.min(targetDays, 21);
            const filledBlocks = Math.min(
              streakBlocks,
              Math.round((profile.days / targetDays) * streakBlocks),
            );
            const streakReached = profile.days >= targetDays;

            return (
              <section
                key={profile.id}
                className="editorial-card overflow-hidden bg-white p-6 sm:p-7"
              >
                {/* Top Summary: Earnings + Streak */}
                <div className="grid grid-cols-1 gap-6 border-b border-[#E2E8F0] pb-6 lg:grid-cols-12">
                  <div className="lg:col-span-7">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-[15px] font-bold text-[#0F172A]">
                        {profile.handle}
                      </span>
                      <span className="text-[13px] text-[#475569]">· {profile.agency}</span>
                      <span
                        className={`ml-auto rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${tax.cls}`}
                      >
                        {tax.label}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap items-baseline gap-3">
                      <span className="font-mono text-[38px] font-bold leading-none tabular-nums tracking-[-0.03em] text-[#0F172A]">
                        {money(approvedTotal)}
                      </span>
                      <span className="text-[12px] font-medium text-[#475569]">
                        posted &amp; payable earnings
                      </span>
                    </div>

                    {heldTotal > 0 && (
                      <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-[12px] font-medium text-[#B45309]">
                        <AlertIcon className="h-3.5 w-3.5" />
                        <span>{money(heldTotal)} held pending agency review or tax form</span>
                      </div>
                    )}
                  </div>

                  {/* Posting Streak Card */}
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 lg:col-span-5">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-semibold text-[#0F172A]">Posting streak</span>
                      <span className="font-mono font-semibold tabular-nums text-[#1D4ED8]">
                        {profile.days} / {targetDays} days
                      </span>
                    </div>

                    <div
                      className="mt-2.5 flex gap-1"
                      role="progressbar"
                      aria-valuenow={profile.days}
                      aria-valuemin={0}
                      aria-valuemax={targetDays}
                      aria-label="Posting streak progress"
                    >
                      {Array.from({ length: streakBlocks }).map((_, i) => (
                        <span
                          key={i}
                          className={`h-2.5 flex-1 rounded-[3px] ${
                            i < filledBlocks
                              ? streakReached
                                ? "bg-[#15803D]"
                                : "bg-[#1D4ED8]"
                              : "bg-[#E2E8F0]"
                          }`}
                        />
                      ))}
                    </div>

                    <p className="mt-2.5 text-[12px] text-[#475569]">
                      {streakReached ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#15803D]">
                          <CheckIcon className="h-3.5 w-3.5" />
                          <span>Streak target reached</span>
                        </span>
                      ) : (
                        <>
                          <strong className="text-[#0F172A]">
                            {targetDays - profile.days} days left
                          </strong>{" "}
                          to hit your {targetDays}-day streak target.
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {/* Drafts & Analytics Proof */}
                <div className="mt-6">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-[14px] font-semibold text-[#0F172A]">
                      Submitted drafts &amp; analytics proof
                    </h2>
                    <span className="font-mono text-[11px] text-[#475569]">
                      {profile.clips.length} draft{profile.clips.length === 1 ? "" : "s"}
                    </span>
                  </div>

                  {!profile.clips.length ? (
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-5 text-[13px] text-[#475569]">
                      No linked drafts yet. Once your agency assigns your submitted clips, they will
                      appear here.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E2E8F0] overflow-hidden rounded-xl border border-[#E2E8F0]">
                      {profile.clips.map((clip) => {
                        const pill = clipStatusPill(clip.status);
                        return (
                          <div key={clip.id} className="bg-white p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[14px] font-semibold text-[#0F172A]">
                                  {clip.title}
                                </span>
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${pill.cls}`}
                                >
                                  {pill.label}
                                </span>
                              </div>
                              {clip.proof?.startsWith("https://") && (
                                <a
                                  href={clip.proof}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[12px] font-semibold text-[#15803D] hover:underline"
                                >
                                  Saved proof ↗
                                </a>
                              )}
                            </div>

                            <form
                              className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center"
                              action={saveProof}
                            >
                              <input type="hidden" name="clip" value={clip.id} />
                              <input
                                type="url"
                                name="link"
                                required
                                pattern="https://.*"
                                maxLength={2048}
                                defaultValue={clip.proof ?? ""}
                                aria-label="Analytics proof link"
                                placeholder="https://drive.google.com/... (15s live TikTok Analytics recording)"
                                className="min-w-0 flex-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 font-mono text-[12px] text-[#0F172A] focus:border-[#1D4ED8] focus:bg-white"
                              />
                              <button
                                type="submit"
                                className="press-btn shrink-0 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-[12px] font-semibold text-white hover:bg-[#1E40AF]"
                              >
                                {clip.proof ? "Update proof" : "Save analytics proof"}
                              </button>
                            </form>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Posted Earnings Ledger */}
                <div className="mt-6">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-[14px] font-semibold text-[#0F172A]">Posted earnings</h2>
                    {profile.entries.length > 0 && (
                      <span className="text-[12px] text-[#475569]">
                        Approved earnings await payment. Held entries require agency review.
                      </span>
                    )}
                  </div>

                  {!profile.entries.length ? (
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-5 text-[13px] text-[#475569]">
                      No posted ledger entries yet. Approved weekly payout batches appear here once
                      your agency closes the week.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E2E8F0] overflow-hidden rounded-xl border border-[#E2E8F0]">
                      {profile.entries.map((entry) => {
                        const ePill = entryStatusPill(entry.status);
                        const clipTitle = profile.clips.find((v) => v.id === entry.clip)?.title;
                        return (
                          <div
                            key={entry.id}
                            className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3 text-[13px]"
                          >
                            <div className="min-w-0">
                              <div className="font-medium text-[#0F172A]">
                                {clipTitle ?? entry.type.replaceAll("_", " ")}
                              </div>
                              <div className="mt-0.5 font-mono text-[11px] text-[#475569]">
                                {[entry.period, entry.type.replaceAll("_", " ")]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              <span
                                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold capitalize ${ePill.cls}`}
                              >
                                {ePill.label}
                              </span>
                              <span className="font-mono text-[14px] font-semibold tabular-nums text-[#0F172A]">
                                {money(entry.amount)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </main>
    </div>
  );
}
