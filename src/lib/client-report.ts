import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { canSign, signIntake, validSignature } from "./intake";
import { readPages } from "./read-pages";
import { livePostUrl, weekStart } from "./roster";

const scopeSchema = z.object({
  orgId: z.string().uuid(),
  campaignId: z.string().uuid(),
  weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
    const monday = new Date(value + "T00:00:00Z");
    return monday.getUTCDay() === 1 && monday.toISOString().slice(0, 10) === value;
  }),
}).strict();
export type ReportScope = z.infer<typeof scopeSchema>;

export function approvalWeek(now = new Date()) {
  return weekStart(now).toISOString().slice(0, 10);
}

export function weekLabel(start: string) {
  return "Week of " + new Intl.DateTimeFormat("en-US", {
    month: "long", day: "numeric", year: "numeric", timeZone: "UTC",
  }).format(new Date(start + "T00:00:00Z"));
}

function bounds(start: string) {
  const monday = new Date(start + "T00:00:00Z");
  const next = new Date(monday);
  next.setUTCDate(next.getUTCDate() + 7);
  return { from: monday.toISOString(), until: next.toISOString() };
}

// Separate the report signature domain from intake links and upload receipts.
const prefix = "client-report:v1:";
export function reportPath(input: ReportScope) {
  const scope = scopeSchema.safeParse(input);
  if (!scope.success || !canSign()) return null;
  const payload = Buffer.from(JSON.stringify(scope.data)).toString("base64url");
  return "/report/" + payload + "." + signIntake(prefix + payload);
}

export function verifyReportToken(token: string): ReportScope | null {
  if (typeof token !== "string" || token.length > 320 || !/^[\w-]+\.[\w-]{43}$/.test(token)) return null;
  const [payload, signature] = token.split(".");
  if (!validSignature(prefix + payload, signature)) return null;
  try {
    const result = scopeSchema.safeParse(JSON.parse(Buffer.from(payload, "base64url").toString("utf8")));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

type Approval = {
  id: string; org_id: string; campaign_id: string | null; qa_status: string; reviewed_at: string | null;
  clip_title: string; creator_handle: string | null; live_post_url: string | null; analytics_proof_url: string | null;
  video_url: string; poster_url?: string | null;
};

function inScope(scope: ReportScope, row: Approval) {
  const { from, until } = bounds(scope.weekStart);
  const reviewed = Date.parse(row.reviewed_at ?? "");
  return row.org_id === scope.orgId && row.campaign_id === scope.campaignId &&
    row.qa_status === "approved" && reviewed >= Date.parse(from) && reviewed < Date.parse(until);
}

// Use an explicit projection even when a database adapter returns additional fields.
export function serializeReport(scope: ReportScope, rows: Approval[]) {
  return rows.filter(row => inScope(scope, row)).map(row => {
    const handle = row.creator_handle?.trim().replace(/^@/, "");
    return {
      id: row.id, title: row.clip_title,
      handle: handle && !/[@\s]/.test(handle) ? "@" + handle : null,
      post: livePostUrl(row.live_post_url ?? row.analytics_proof_url),
      playable: row.video_url.startsWith("r2://videos/" + scope.orgId + "/"),
      poster: !!row.poster_url?.startsWith("r2://" + scope.orgId + "/posters/"),
    };
  });
}

function approvals(db: SupabaseClient, orgId: string, start: string) {
  const { from, until } = bounds(start);
  return db.from("video_submissions")
    .select("id,org_id,campaign_id,qa_status,reviewed_at,clip_title,creator_handle,live_post_url,analytics_proof_url,video_url,poster_url", { count: "exact" })
    .eq("org_id", orgId).eq("qa_status", "approved")
    .gte("reviewed_at", from).lt("reviewed_at", until);
}

export function weeklyApprovals(db: SupabaseClient, orgId: string, start: string, campaignId?: string) {
  return readPages<Approval>((from, to) => {
    const query = approvals(db, orgId, start);
    if (campaignId) query.eq("campaign_id", campaignId);
    return query.order("reviewed_at", { ascending: false }).order("id").range(from, to);
  });
}

export async function reportMedia(db: SupabaseClient, scope: ReportScope, clipId: string, poster: boolean) {
  const { data, error } = await approvals(db, scope.orgId, scope.weekStart)
    .eq("campaign_id", scope.campaignId).eq("id", clipId).maybeSingle();
  if (error || !data || data.id !== clipId || !inScope(scope, data)) return null;
  return poster ? data.poster_url : data.video_url;
}

export async function loadReport(db: SupabaseClient, scope: ReportScope) {
  const [agency, client] = await Promise.all([
    db.from("organizations").select("name").eq("id", scope.orgId).maybeSingle(),
    db.from("campaigns").select("client_name").eq("org_id", scope.orgId).eq("id", scope.campaignId).maybeSingle(),
  ]);
  if (agency.error || client.error || !agency.data || !client.data) return null;
  const rows = await weeklyApprovals(db, scope.orgId, scope.weekStart, scope.campaignId);
  return { agency: agency.data.name, client: client.data.client_name, clips: serializeReport(scope, rows) };
}
