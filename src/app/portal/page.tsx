import CampaignBrief from "@/components/CampaignBrief";
import { publicBriefs } from "@/lib/brief";
import { missingTargetColumns, weekStart } from "@/lib/roster";
import { ChevronDown, ExternalLink } from "lucide-react";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { taxFormName, taxFormTypes } from "@/lib/tax-forms";
import { portalEarnings } from "@/lib/portal-earnings";
import { session } from "@/lib/session";
import WorkspaceHeader, { Money, money } from "@/components/WorkspaceHeader";
import { AlertIcon, CheckIcon, LockIcon } from "@/components/Icons";
import EarningsRefresh from "./EarningsRefresh";

export const metadata = {
  title: "Creator portal",
  robots: { index: false },
};

interface Profile {
  id: string;
  handle: string;
  agency: string;
  days: number;
  target: number;
  tax: string;
  clips: { id: string; title: string; status: string; proof: string | null; note?: string | null }[];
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
  const { db } = await session("/portal");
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

// cadence_portal authenticates the confirmed email and supplies creator IDs,
// but only returns the verification status. Never accept lookup IDs from a URL.
async function portalDetails(profile: Profile, email?: string) {
  const empty = { form: taxFormName(), brief: undefined };
  if (!email) return empty;
  const admin = getSupabaseAdmin();
  if (!admin) return empty;
  const result = await admin.from("creators").select("org_id,default_campaign_id")
    .eq("id", profile.id).eq("handle", profile.handle).eq("email", email).maybeSingle();
  const creator = missingTargetColumns(result.error) ? (await admin.from("creators").select("org_id")
    .eq("id", profile.id).eq("handle", profile.handle).eq("email", email).maybeSingle()).data : result.data;
  if (!creator) return empty;
  const { data } = await admin.from("legal_payees").select("id,tax_form_type")
    .eq("org_id", creator.org_id).eq("primary_handle", profile.handle).limit(2);
  const payee = data?.find(p => p.id === profile.id) ?? (data?.length === 1 ? data[0] : null);
  const type = taxFormTypes.safeParse(payee?.tax_form_type);
  const form = taxFormName(type.success ? type.data : undefined);
  let campaignId = "default_campaign_id" in creator ? creator.default_campaign_id : undefined;
  if (campaignId === null) {
    const { data: latest } = await admin.from("video_submissions").select("campaign_id")
      .eq("org_id", creator.org_id).eq("creator_id", profile.id).not("campaign_id", "is", null)
      .gte("submitted_at", weekStart(new Date()).toISOString()).order("submitted_at", { ascending: false })
      .order("id").limit(1).maybeSingle();
    campaignId = latest?.campaign_id;
  }
  if (!campaignId) return { form, brief: undefined };
  const { data: campaign } = await admin.from("campaigns").select("client_name,brief_rules_json")
    .eq("org_id", creator.org_id).eq("id", campaignId).maybeSingle();
  return { form, brief: campaign ? publicBriefs([campaign])[0] : undefined };
}

function clipStatusPill(status: string): { label: string; cls: string; showNote?: boolean } {
  if (status === "approved") {
    return {
      label: "Approved",
      cls: "cr-pill-ok",
    };
  }
  if (status === "revision_requested" || status === "FIX_REQUESTED") {
    return {
      label: "Fix requested",
      showNote: true,
      cls: "rounded-full bg-[var(--surface-2)] px-3 py-1 text-xs text-[var(--text)]",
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
    cls: "rounded-full bg-[var(--surface-2)] px-3 py-1 text-xs text-[var(--text-2)]",
  };
}

function entryStatusPill(status: string, form: string): { label: string; cls: string } {
  if (status === "paid") {
    return {
      label: "Paid",
      cls: "cr-pill-ok",
    };
  }
  if (status === "approved" || status === "ready") {
    return {
      label: status === "ready" ? "Ready" : "Approved · payable",
      cls: "cr-pill-ok",
    };
  }
  return {
    label: status === "missing_w9" ? `Held · ${form} needed` : "Held · Under review",
    cls: "cr-pill-held",
  };
}

export default async function PortalPage() {
  const { db, user } = await session("/portal");
  // Signup creates an organization even for creators. Look for actual agency records under RLS.
  const owned = (table: "campaigns" | "creators") =>
    db.from(table).select("id").eq("owner_user_id", user.id).limit(1);
  const [{ data, error }, campaigns, creators] = await Promise.all([
    db.rpc("cadence_portal"), owned("campaigns"), owned("creators"),
  ]);
  const portalOnly = !campaigns.data?.length && !creators.data?.length;
  const profiles: Profile[] = data ?? [];
  const details = await Promise.all(profiles.map(profile => portalDetails(profile, user.email)));

  return (
    <div className="cr [&_header_button]:min-h-11">
      <a href="#earnings" className="sr-only focus-visible:not-sr-only">Skip to earnings</a>
      <EarningsRefresh userId={user.id} />
      <WorkspaceHeader name={user.email ?? ""} portalOnly={portalOnly} />

      <main id="earnings" className="cr-safe-x cr-safe-bottom mx-auto max-w-[960px] pt-5 [overflow-wrap:anywhere]">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
            Your earnings
            </h1>
            <p className="mt-1 text-[14px] text-[var(--text-2)]">
              Use your agency’s intake link to submit a new draft.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[11px] font-medium text-[var(--text-2)]">
            <LockIcon className="h-3.5 w-3.5 text-[var(--text)]" />
            <span>Email-verified portal</span>
          </span>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--danger-soft)] p-5 text-[13px] font-medium text-[var(--danger)]"
          >
            <AlertIcon className="h-4 w-4 shrink-0" />
            <span>Could not load your portal right now. Try refreshing in a moment.</span>
          </div>
        )}

        {!error && !profiles.length && (
          <div className="cr-card bg-[var(--surface)] px-6 py-10 text-center">
            <div className="mx-auto max-w-[480px]">
              <h2 className="text-[16px] font-semibold text-[var(--text)]">
                No creator profile linked to {user.email} yet
              </h2>
              <p className="mt-2 text-[13px] leading-[1.6] text-[var(--text-2)]">
                Make sure your email is confirmed and ask your agency to add this exact email
                address under <strong>Roster</strong>. Your drafts and earnings
                will appear here automatically once linked.
              </p>
            </div>
          </div>
        )}

        <div className="space-y-6">
          {profiles.map((profile, index) => {
            const { form, brief } = details[index];
            const { pendingTotal, paidTotal, heldTotal } = portalEarnings(profile.entries);
            const targetDays = Math.max(1, profile.target || 21);
            const streakBlocks = 21;
            const filledBlocks = Math.min(
              streakBlocks,
              Math.round((profile.days / targetDays) * streakBlocks),
            );
            const streakReached = profile.days >= targetDays;

            return (
              <section
                key={profile.id}
                className="min-w-0"
              >
                {/* Top Summary: Earnings + Streak */}
                <div className="grid grid-cols-1 items-start gap-4 border-b border-[var(--border)] pb-4 lg:grid-cols-12">
                  <div className={profile.days > 0 ? "lg:col-span-7" : "lg:col-span-12"}>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-[15px] font-bold text-[var(--text)]">
                        {profile.handle}
                      </span>
                      <span className="text-[13px] text-[var(--text-2)]">· {profile.agency}</span>
                      <span className="rounded-full bg-[var(--surface-2)] px-3 py-1 text-xs">
                        {form} {profile.tax === "verified" ? "verified" : "needed before payout"}
                      </span>
                    </div>

                    <dl className="mt-3 inline-grid max-w-full grid-cols-2 divide-x divide-[var(--border)]">
                      <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 first:pr-5 last:pl-5">
                        <dt className="text-sm text-[var(--text-2)]">Pending</dt>
                        <dd className="cr-money text-xl"><Money cents={pendingTotal} /></dd>
                      </div>
                      <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 first:pr-5 last:pl-5">
                        <dt className="text-sm text-[var(--text-2)]">Paid</dt>
                        <dd className="cr-money text-xl"><Money cents={paidTotal} /></dd>
                      </div>
                    </dl>

                    {heldTotal > 0 && (
                      <div className="mt-2 flex items-center gap-2 text-sm text-[var(--text-2)]">
                        <AlertIcon className="h-3.5 w-3.5" />
                        <span>{money(heldTotal)} held pending agency review or tax form</span>
                      </div>
                    )}
                  </div>

                  {profile.days > 0 && <div className="cr-card p-4 lg:col-span-5">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-semibold text-[var(--text)]">Posting streak</span>
                      <span className="font-semibold tabular-nums text-[var(--text)]">
                      Day {profile.days} of {targetDays}
                      </span>
                    </div>

                    <div
                      className="mt-4 grid grid-cols-[repeat(21,1fr)] gap-[2px] motion-safe:transition-opacity motion-safe:duration-200 motion-safe:starting:opacity-0"
                      role="progressbar"
                      aria-valuenow={Math.min(profile.days, targetDays)}
                      aria-valuemin={0}
                      aria-valuemax={targetDays}
                      aria-label="Posting streak progress"
                    >
                      {Array.from({ length: streakBlocks }).map((_, i) => (
                        <span
                          key={i}
                          className={`h-1.5 ${i < filledBlocks ? "bg-[var(--text)]" : "bg-[var(--surface-2)]"}`}
                        />
                      ))}
                    </div>

                    <p className="mt-2.5 text-[12px] text-[var(--text-2)]">
                      {streakReached ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[var(--text)]">
                          <CheckIcon className="h-3.5 w-3.5" />
                          <span>Streak target reached</span>
                        </span>
                      ) : (
                        <>
                          <strong className="text-[var(--text)]">
                            {targetDays - profile.days} days left
                          </strong>{" "}
                          to hit your {targetDays}-day streak target.
                        </>
                      )}
                    </p>
                  </div>}
                </div>

                {brief && <div className="mt-5"><CampaignBrief {...brief} /></div>}

                {/* Drafts & Analytics Proof */}
                <div className="mt-6">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-[14px] font-semibold text-[var(--text)]">
                      Submitted drafts
                    </h2>
                    <span className="text-[11px] text-[var(--text-2)]">
                      {profile.clips.length} draft{profile.clips.length === 1 ? "" : "s"}
                    </span>
                  </div>

                  {!profile.clips.length ? (
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-5 text-[13px] text-[var(--text-2)]">
                      No linked drafts yet. Once your agency assigns your submitted clips, they will
                      appear here.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {profile.clips.map((clip) => {
                        const pill = clipStatusPill(clip.status);
                        const note = pill.showNote ? clip.note?.trim() : null;
                        return (
                          <div key={clip.id} className="cr-card flex flex-wrap items-center gap-x-4 px-4 py-2 text-sm">
                            <div className="mr-auto flex min-w-0 flex-wrap items-center gap-2 py-1 max-sm:has-[+a]:w-full">
                              <h3 className="font-semibold">{clip.title}</h3>
                              <span className={pill.cls}>{pill.label}</span>
                            </div>
                            {clip.proof?.startsWith("https://") && (
                              <a href={clip.proof} target="_blank" rel="noreferrer noopener"
                                className="ml-auto inline-flex min-h-11 items-center gap-1 pointer-fine:hover:underline sm:ml-0">
                                Saved link <ExternalLink size={14} aria-hidden />
                              </a>
                            )}
                            <details key={clip.proof} className="group min-w-0 open:w-full">
                              <summary className="cr-press flex min-h-11 w-fit cursor-pointer list-none items-center gap-1 font-medium text-[var(--text-2)] pointer-fine:hover:text-white [&::-webkit-details-marker]:hidden">
                                {clip.proof ? "Edit link" : "Add live link"}
                                <span className="sr-only"> for {clip.title}</span>
                                <ChevronDown size={15} aria-hidden className="group-open:rotate-180" />
                              </summary>
                              <form
                                className="mt-1 flex flex-col gap-2 sm:flex-row sm:items-end"
                                action={saveProof}
                              >
                                <input type="hidden" name="clip" value={clip.id} />
                                <label className="min-w-0 grow text-sm text-[var(--text-2)]">
                                  Optional link to your live post or analytics clip (https://)
                                  <input
                                    type="url"
                                    inputMode="url"
                                    autoCapitalize="none"
                                    autoComplete="off"
                                    spellCheck={false}
                                    name="link"
                                    required
                                    pattern="https://.*"
                                    maxLength={2048}
                                    defaultValue={clip.proof ?? ""}
                                    placeholder="https://..."
                                    className="cr-input mt-1 block w-full"
                                  />
                                </label>
                                <button
                                  type="submit"
                                  className="cr-btn shrink-0 min-h-[46px] text-sm"
                                >
                                  {clip.proof ? "Update link" : "Save link"}
                                </button>
                              </form>
                            </details>
                            {note && (
                              <div className="w-full border-t border-[var(--border)] py-2">
                                <h4 className="text-[13px] font-semibold text-[var(--text)]">
                                  Fix requested note
                                </h4>
                                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-2)]">
                                  {note}
                                </p>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Posted Earnings Ledger */}
                <div className="mt-6">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-[14px] font-semibold text-[var(--text)]">Posted earnings</h2>
                    {profile.entries.length > 0 && (
                      <span className="text-[12px] text-[var(--text-2)]">
                        Approved earnings await payment. Held entries require agency review.
                      </span>
                    )}
                  </div>

                  {!profile.entries.length ? (
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-5 text-[13px] text-[var(--text-2)]">
                      No posted ledger entries yet. Approved weekly payout batches appear here once
                      your agency closes the week.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {profile.entries.map((entry) => {
                        const ePill = entryStatusPill(entry.status, form);
                        const clipTitle = profile.clips.find((v) => v.id === entry.clip)?.title;
                        return (
                          <div
                            key={entry.id}
                            className="cr-card grid grid-cols-[1fr_auto] items-center gap-2 p-4 text-sm"
                          >
                            <div className="contents">
                              <div className="font-medium text-[var(--text)]">
                                {clipTitle ?? entry.type.replaceAll("_", " ")}
                              </div>
                              <div className="col-span-2 row-start-2 text-xs text-[var(--text-muted)]">
                                {[entry.period, entry.type.replaceAll("_", " ")]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </div>
                            </div>
                            <div className="contents">
                              <span
                                className={`col-span-2 w-fit ${ePill.cls}`}
                              >
                                {ePill.label}
                              </span>
                              <span className="col-start-2 row-start-1 text-right tabular-nums">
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
