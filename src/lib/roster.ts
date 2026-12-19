import type { Brief } from "./brief";
import { taxFormTypes } from "./tax-forms";
import { z } from "zod";

export const creatorFields = z.object({
  handle: z.string().trim().regex(/^@?[^@\s]{1,79}$/, "Enter a handle without spaces.")
    .transform(h => "@" + h.replace(/^@/, "").toLowerCase()),
  display_name: z.string().trim().min(1, "Enter a display name.").max(120),
  email: z.string().trim().email("Enter a valid email.").max(254).toLowerCase(),
  payout_rail: z.enum(["wise", "dots", "paypal", "trolley"]),
  tax_form_type: taxFormTypes.optional(),
  w9_status: z.enum(["missing", "pending", "verified"]),
});

export type Creator = z.infer<typeof creatorFields> & {
  id: string;
  weekly_clip_target?: number | null;
  default_campaign_id?: string | null;
};
export type Campaign = {
  id: string; client_name: string; monthly_retainer_cents: number;
  base_rate_cents: number; streak_bonus_cents: number;
  weekly_clip_target?: number;
  brief_rules_json?: Brief;
  agencyToken?: string;
};

// Postgres reports missing columns on reads, PostgREST can report a schema cache miss on writes.
export function missingTargetColumns(error: unknown) {
  return !!error && typeof error === "object" && "code" in error &&
    (error.code === "42703" || error.code === "PGRST204");
}
export const w9Change = z.object({
  id: z.string().uuid(),
  previousForm: taxFormTypes,
  nextForm: taxFormTypes,
  previous: creatorFields.shape.w9_status,
  next: creatorFields.shape.w9_status,
}).strict().refine(({ previous, next, previousForm, nextForm }) =>
  previousForm !== nextForm ? (next === "missing" || previous === "missing") :
    previous === "verified" ? next !== "verified" : next === "verified"
);

export function dollars(cents: number) {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export function weekStart(now: Date) {
  const monday = new Date(now);
  monday.setUTCHours(0, 0, 0, 0);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return monday;
}

export function livePostUrl(value: string | null | undefined) {
  if (!value || !/^https:\/\/[^/?#]/i.test(value) || /[\s\\\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

type WeeklyClip = {
  creator_id: string | null; qa_status: string; campaign_id: string | null;
  submitted_at: string; reviewed_at: string | null; live_post_url: string | null; analytics_proof_url?: string | null;
};

type Activity = Creator & {
  approved: number; posted: number; pending: number; unpaid: number; held: number; portal: boolean;
  weeklyCampaignId: string | null; livePost: string | null;
};

// Also runs after a local save, so a changed campaign updates every inheriting creator.
export function withPacing(rows: Activity[], campaigns: Campaign[]) {
  const targets = new Map(campaigns.map(c => [c.id, c.weekly_clip_target ?? 0]));
  const soleTarget = campaigns.length === 1 ? campaigns[0].weekly_clip_target : 0;
  return rows.map(row => {
    const weeklyTarget = row.weekly_clip_target ?? targets.get(row.default_campaign_id ?? "")
      ?? targets.get(row.weeklyCampaignId ?? "") ?? soleTarget ?? 0;
    return { ...row, weeklyTarget, behindPace: weeklyTarget > 0 && row.approved < weeklyTarget };
  });
}

export function rosterRows(
  creators: Creator[],
  clips: WeeklyClip[],
  ledger: { creator_id: string; status: string; amount_cents: number }[],
  campaigns: Campaign[] = [],
  now = new Date(),
) {
  const rows: Activity[] = creators.map(creator => ({
    weeklyCampaignId: null, livePost: null,
    ...creator, approved: 0, posted: 0, pending: 0, unpaid: 0, held: 0,
    portal: creatorFields.shape.email.safeParse(creator.email).success,
  }));
  const byId = new Map(rows.map(row => [row.id, row]));
  const start = weekStart(now).getTime();
  const campaignsById = new Set(campaigns.map(c => c.id));
  const weekly = clips.filter(clip => {
    const uploaded = Date.parse(clip.submitted_at);
    return uploaded >= start && uploaded <= now.getTime();
  }).sort((a, b) => Date.parse(b.submitted_at) - Date.parse(a.submitted_at));
  for (const clip of weekly) {
    const row = byId.get(clip.creator_id ?? "");
    if (!row) continue;
    if (!row.weeklyCampaignId && clip.campaign_id && campaignsById.has(clip.campaign_id)) {
      row.weeklyCampaignId = clip.campaign_id;
    }
    if (clip.qa_status === "approved" && clip.reviewed_at) {
      const reviewed = Date.parse(clip.reviewed_at);
      if (reviewed >= start && reviewed <= now.getTime()) {
        row.approved++;
        const link = livePostUrl(clip.live_post_url ?? clip.analytics_proof_url);
        if (link) {
          row.posted++;
          row.livePost ??= link;
        }
      }
    }
    if (clip.qa_status === "pending_qa") row.pending++;
  }
  for (const entry of ledger) {
    const row = byId.get(entry.creator_id);
    if (!row || entry.status === "paid") continue;
    row.unpaid += entry.amount_cents;
    if (entry.status === "missing_w9" || entry.status === "hold_for_audit") row.held += entry.amount_cents;
  }
  return withPacing(rows, campaigns);
}

export type RosterRow = ReturnType<typeof rosterRows>[number];

export const rosterFilters = ["All", "Ready to pay", "Held", "Portal active", "Behind pace"] as const;
export type RosterFilter = typeof rosterFilters[number];

export function filterRoster(rows: RosterRow[], filter: RosterFilter, query: string) {
  const search = query.trim().toLowerCase();
  return rows.filter(row => {
    const ready = row.w9_status === "verified";
    const matches = { All: true, "Ready to pay": ready, Held: !ready,
      "Portal active": row.portal, "Behind pace": row.behindPace };
    return matches[filter] && [row.handle, row.display_name, row.email].some(value =>
      (value ?? "").toLowerCase().includes(search));
  });
}

export type RosterQuery = { filter?: string | string[]; q?: string | string[] };

export function rosterState({ filter, q }: RosterQuery) {
  return { filter: rosterFilters.find(value => value === filter) ?? "All", q: typeof q === "string" ? q : "" };
}

export function rosterHref(input: RosterQuery, creatorId?: string) {
  const { filter, q } = rosterState(input);
  const params = new URLSearchParams();
  if (!creatorId) params.set("view", "roster");
  if (filter !== "All") params.set("filter", filter);
  if (q) params.set("q", q);
  const path = creatorId ? "/app/creators/" + encodeURIComponent(creatorId) : "/app";
  return params.size ? path + "?" + params : path;
}
